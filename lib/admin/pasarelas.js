import axios from 'axios';
import { dbConfigurada, q } from './db.js';
import { crearMovimiento, categorizarIngreso } from './finanzas.js';

// Cobros de las pasarelas propias de la academia (Stripe y PayPal fuera de
// Kajabi). Se registran como INGRESOS del panel con referencia única por
// cobro, igual que los de Kajabi. Los abonos que luego llegan al banco desde
// Stripe/PayPal ya se marcan como "Traspaso Kajabi" y no cuentan dos veces.
//
// Variables en Vercel:
//   STRIPE_SECRET_KEY                → clave restringida de solo lectura (rk_live_…)
//   PAYPAL_CLIENT_ID / PAYPAL_CLIENT_SECRET → app REST "Live" con Transaction Search

export function stripeConfigurado() {
  return !!process.env.STRIPE_SECRET_KEY;
}

export function paypalConfigurado() {
  return !!(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET);
}

// Kajabi también cobra a través de Stripe y PayPal: esos cobros ya entran en
// el panel desde Kajabi. Aquí solo se registran los cobros que NO coinciden con
// una venta de Kajabi (mismo importe, ±3 días, mismo email o nombre).
const normalizar = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9@. ]/g, ' ').replace(/\s+/g, ' ').trim();

async function ventasKajabi(desde) {
  const filas = await q(`
    SELECT fecha, importe, email, contacto FROM movimientos
    WHERE fuente = 'KAJABI' AND tipo = 'INGRESO' AND fecha >= ($1::date - 5)
  `, [desde]);
  return filas.map((f) => ({
    dia: Date.parse(String(f.fecha instanceof Date ? f.fecha.toISOString() : f.fecha).slice(0, 10)),
    importe: Number(f.importe),
    email: normalizar(f.email),
    nombre: normalizar(f.contacto).split(' ').slice(0, 2).join(' '),
  }));
}

export function esVentaKajabi(kajabi, { fecha, importe, nombre, email }) {
  const dia = Date.parse(fecha);
  const em = normalizar(email);
  const nom = normalizar(nombre).split(' ').slice(0, 2).join(' ');
  return kajabi.some((k) => Math.abs(k.importe - importe) < 0.01
    && Math.abs(k.dia - dia) <= 3 * 86400000
    && ((em && k.email === em) || (nom && k.nombre === nom)
      // mismo nombre de pila el mismo día (p. ej. "Anais María De Pablo" ↔ "Anais De Pablo")
      || (nom && k.nombre && k.nombre.split(' ')[0] === nom.split(' ')[0] && Math.abs(k.dia - dia) <= 86400000)));
}

let kajabiCache = null;

async function registrar({ fuente, id, fecha, importe, concepto, nombre, email }) {
  if (!importe || importe <= 0) return false;
  if (kajabiCache && esVentaKajabi(kajabiCache, { fecha, importe, nombre, email })) return false;
  const creado = await crearMovimiento({
    tipo: 'INGRESO',
    fecha,
    importe: Math.round(importe * 100) / 100,
    concepto: concepto || `Pago ${fuente}`,
    categoria: categorizarIngreso(concepto),
    contacto: nombre || null,
    email: email || null,
    fuente,
    referencia: `${fuente.toLowerCase()}-${id}`,
  });
  return !!creado;
}

// Stripe: cobros correctos desde la fecha; se registra el neto de devoluciones
// (un cobro devuelto entero no se registra).
async function sincronizarStripe(desde) {
  const resumen = { leidos: 0, nuevos: 0 };
  const auth = { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}` };
  let startingAfter = null;
  for (let pagina = 0; pagina < 30; pagina += 1) {
    const { data } = await axios.get('https://api.stripe.com/v1/charges', {
      headers: auth,
      params: {
        limit: 100,
        'created[gte]': Math.floor(Date.parse(desde) / 1000),
        ...(startingAfter ? { starting_after: startingAfter } : {}),
      },
    });
    for (const c of data.data || []) {
      resumen.leidos += 1;
      if (c.status !== 'succeeded' || !c.paid) continue;
      // Suscripciones de Kajabi (facturas recurrentes): ya vienen de Kajabi
      if (c.invoice || /^Subscription (update|creation)/i.test(c.description || '')) continue;
      // Pagos con PayPal procesados por Stripe: ya se registran desde PayPal
      if (c.payment_method_details?.type === 'paypal') continue;
      const neto = (c.amount - (c.amount_refunded || 0)) / 100;
      const nuevo = await registrar({
        fuente: 'STRIPE',
        id: c.id,
        fecha: new Date(c.created * 1000).toISOString().slice(0, 10),
        importe: neto,
        concepto: c.description || c.statement_descriptor || 'Pago Stripe',
        nombre: c.billing_details?.name,
        email: c.billing_details?.email || c.receipt_email,
      });
      if (nuevo) resumen.nuevos += 1;
    }
    if (!data.has_more || !data.data?.length) break;
    startingAfter = data.data[data.data.length - 1].id;
  }
  return resumen;
}

// PayPal: búsqueda de transacciones (máximo 31 días por consulta); solo cobros
// recibidos completados.
async function sincronizarPaypal(desde) {
  const resumen = { leidos: 0, nuevos: 0 };
  const base = process.env.PAYPAL_API || 'https://api-m.paypal.com';
  const { data: tok } = await axios.post(
    `${base}/v1/oauth2/token`,
    'grant_type=client_credentials',
    {
      auth: { username: process.env.PAYPAL_CLIENT_ID, password: process.env.PAYPAL_CLIENT_SECRET },
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    },
  );
  const auth = { Authorization: `Bearer ${tok.access_token}` };
  let inicio = new Date(desde);
  const fin = new Date();
  while (inicio < fin) {
    const tramoFin = new Date(Math.min(inicio.getTime() + 30 * 86400000, fin.getTime()));
    for (let pagina = 1; pagina <= 50; pagina += 1) {
      const { data } = await axios.get(`${base}/v1/reporting/transactions`, {
        headers: auth,
        params: {
          start_date: inicio.toISOString().replace(/\.\d{3}Z$/, 'Z'),
          end_date: tramoFin.toISOString().replace(/\.\d{3}Z$/, 'Z'),
          fields: 'transaction_info,payer_info,cart_info',
          page_size: 100,
          page: pagina,
        },
      });
      for (const d of data.transaction_details || []) {
        resumen.leidos += 1;
        const t = d.transaction_info || {};
        const importe = parseFloat(t.transaction_amount?.value || '0');
        // Solo cobros recibidos (T00xx); fuera traspasos, retenciones, etc.
        if (t.transaction_status !== 'S' || importe <= 0 || !String(t.transaction_event_code || '').startsWith('T00')) continue;
        const nuevo = await registrar({
          fuente: 'PAYPAL',
          id: t.transaction_id,
          fecha: String(t.transaction_initiation_date || '').slice(0, 10),
          importe,
          concepto: d.cart_info?.item_details?.[0]?.item_name || t.transaction_subject || t.transaction_note || 'Pago PayPal',
          nombre: d.payer_info?.payer_name?.alternate_full_name
            || [d.payer_info?.payer_name?.given_name, d.payer_info?.payer_name?.surname].filter(Boolean).join(' '),
          email: d.payer_info?.email_address,
        });
        if (nuevo) resumen.nuevos += 1;
      }
      if (pagina >= (data.total_pages || 1)) break;
    }
    inicio = tramoFin;
  }
  return resumen;
}

export async function sincronizarPasarelas({ desde } = {}) {
  const resultado = {};
  if (!dbConfigurada()) return resultado;
  const fecha = desde || new Date(Date.now() - 60 * 86400000).toISOString().slice(0, 10);
  kajabiCache = await ventasKajabi(fecha);
  for (const [nombre, activa, fn] of [
    ['stripe', stripeConfigurado(), sincronizarStripe],
    ['paypal', paypalConfigurado(), sincronizarPaypal],
  ]) {
    if (!activa) continue;
    try {
      resultado[nombre] = await fn(fecha);
      await q(`
        INSERT INTO banco_config (clave, valor, actualizado_el) VALUES ($1, 'ok', now())
        ON CONFLICT (clave) DO UPDATE SET valor = 'ok', actualizado_el = now()
      `, [`${nombre}_sync`]);
    } catch (error) {
      const detalle = error.response?.data ? JSON.stringify(error.response.data).substring(0, 200) : error.message;
      console.error(`Error sincronizando ${nombre}:`, detalle);
      resultado[nombre] = { error: detalle };
      await q(`
        INSERT INTO banco_config (clave, valor, actualizado_el) VALUES ($1, $2, now())
        ON CONFLICT (clave) DO UPDATE SET valor = $2, actualizado_el = now()
      `, [`${nombre}_sync`, `error: ${detalle}`]).catch(() => {});
    }
  }
  return resultado;
}
