import axios from 'axios';

// Aula propia (aula.agacademy.es): lectura de pedidos por su API v1 con un
// token de solo lectura (Ajustes → Integraciones y API → Tokens).
//
// Variables en Vercel:
//   AULA_API_TOKEN → token agt_… de solo lectura (ventas, alumnos, contactos)
//   AULA_URL       → opcional, por defecto https://aula.agacademy.es
//
// Qué hace: los alumnos que COMPRAN en el aula (pago con Stripe, PayPal o
// venta manual registrada) y todavía no tienen ficha en Airtable se crean en
// "CURSOS KAJABI". Los pedidos importados de Kajabi ya tienen su ficha por la
// vía de Kajabi, y las concesiones de acceso sin cobro no son ventas.
// El DINERO de esos cobros no se registra aquí: entra en el panel por
// Stripe/PayPal (pasarelas.js) o por el banco, y así no se cuenta dos veces.

const BASE_ALUMNOS = process.env.AIRTABLE_CURSOS_BASE_ID || 'appN0vx5OPGi81zB5';
const TABLA_ALUMNOS = 'CURSOS KAJABI';
const ORIGENES_VENTA = new Set(['stripe', 'paypal', 'manual']);
// Cuentas del equipo que hacen compras de prueba en el aula
const CUENTAS_EQUIPO = new Set(['jesusmiguelcaravaca@icloud.com']);
const MESES = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'];

export function aulaConfigurada() {
  return !!String(process.env.AULA_API_TOKEN || '').trim();
}

function aulaApi() {
  return axios.create({
    baseURL: `${String(process.env.AULA_URL || 'https://aula.agacademy.es').replace(/\/$/, '')}/api/v1`,
    headers: { Authorization: `Bearer ${String(process.env.AULA_API_TOKEN).trim()}` },
    timeout: 30000,
  });
}

const airtable = () => axios.create({
  baseURL: `https://api.airtable.com/v0/${BASE_ALUMNOS}`,
  headers: { Authorization: `Bearer ${process.env.AIRTABLE_TOKEN}` },
});

export async function pedidosAula({ desde }) {
  const api = aulaApi();
  const pedidos = [];
  for (let page = 1; page <= 50; page += 1) {
    const { data } = await api.get('/orders', { params: { from: desde, limit: 200, page } });
    pedidos.push(...(data.data || []));
    if (!data.next_page) break;
  }
  return pedidos;
}

// Tipo de curso de Airtable a partir del nombre de la oferta del aula
export function tipoDeCurso(oferta) {
  const t = String(oferta || '');
  if (/aptis\s*50/i.test(t)) return 'APTIS 50';
  if (/7 cimientos/i.test(t)) return 'DOWN SELL';
  if (/tutorizado/i.test(t)) return 'Directo al Aptis Tutorizado';
  if (/directo al aptis/i.test(t)) return 'Directo al Aptis';
  if (/accelerator/i.test(t)) return 'Aptis Accelerator';
  if (/expert express/i.test(t)) return 'Aptis Expert Express';
  if (/expert/i.test(t)) return 'Aptis Expert';
  if (/level express/i.test(t)) return 'Aptis Level Express';
  if (/level/i.test(t)) return 'APTIS LEVEL ';
  if (/ten tu aptis/i.test(t)) return 'TEN TU APTIS';
  return null;
}

// Pedidos que son ventas reales del aula (no pruebas internas ni concesiones)
export function esVentaAula(p) {
  return ORIGENES_VENTA.has(p.source)
    && ['paid', 'active'].includes(p.status)
    && (p.paid_cents || 0) > 0
    && p.contact?.email && p.contact.email.includes('@')
    && !CUENTAS_EQUIPO.has(p.contact.email.toLowerCase().trim())
    && !/@agacademy\.es$/i.test(p.contact.email.trim())
    && !/prueba|solo equipo|interna|test/i.test(p.offer || '');
}

async function fichaPorEmail(email) {
  const e = email.toLowerCase().trim().replace(/'/g, "\\'");
  const { data } = await airtable().get(`/${encodeURIComponent(TABLA_ALUMNOS)}`, {
    params: { filterByFormula: `LOWER(TRIM({Email}))='${e}'`, maxRecords: 1 },
  });
  return data.records?.[0] || null;
}

function camposFicha(pedidos, telefono) {
  const ordenados = [...pedidos].sort((a, b) => String(a.paid_at || a.created_at).localeCompare(String(b.paid_at || b.created_at)));
  const primero = ordenados[0];
  const fields = {
    Name: String(primero.contact.name || '').trim() || primero.contact.email,
    Email: primero.contact.email.toLowerCase().trim(),
    'FECHA INSCRIPCIÓN ': String(primero.paid_at || primero.created_at).slice(0, 10),
    Offer: ordenados.map((p) => p.offer).join(' + '),
    'TIEMPO SUSCRIPCIÓN': '11 MESES',
  };
  const tipo = tipoDeCurso(ordenados.map((p) => p.offer).find((o) => tipoDeCurso(o)));
  if (tipo) fields['TIPO DE CURSO'] = tipo;
  if (telefono) fields['Teléfono'] = telefono;
  let total = 0;
  let pagado = 0;
  const pendientes = [];
  for (const p of ordenados) {
    total += (p.total_cents || 0) / 100;
    pagado += (p.paid_cents || 0) / 100;
    const f = new Date(p.paid_at || p.created_at);
    const mes = `${MESES[f.getUTCMonth()]} ${String(f.getUTCFullYear()).slice(2)}`;
    fields[mes] = Math.round(((fields[mes] || 0) + (p.paid_cents || 0) / 100) * 100) / 100;
    fields[`ESTADO ${mes}`] = 'CERRADO ';
    if (p.installments_total && p.installments_paid < p.installments_total) {
      pendientes.push(`${p.offer}: ${p.installments_paid} de ${p.installments_total} cuotas pagadas`);
    }
  }
  const cuotas = Math.max(...ordenados.map((p) => p.installments_total || 1));
  fields.PAGOS = cuotas > 1 ? `${cuotas} PAGOS` : '1 PAGO';
  fields['VENTAS TOTALES'] = Math.round(total * 100) / 100;
  fields['CASH FLOW'] = Math.round(pagado * 100) / 100;
  fields.Notas = [
    `Alta automática desde el aula (pedido nº ${ordenados.map((p) => p.number).join(', ')}, ${ordenados.map((p) => p.source).join('/')}).`,
    ...pendientes,
  ].join(' ');
  return fields;
}

// Crea en Airtable las fichas que faltan. Con simular=true solo devuelve la lista.
export async function sincronizarAulaAirtable({ desde, simular = false } = {}) {
  const resumen = { pedidos: 0, ventas: 0, yaTenianFicha: 0, creadas: 0, fichas: [] };
  if (!aulaConfigurada()) return { ...resumen, omitido: 'Falta AULA_API_TOKEN' };
  const fecha = desde || new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  const pedidos = await pedidosAula({ desde: fecha });
  resumen.pedidos = pedidos.length;
  const porEmail = new Map();
  for (const p of pedidos.filter(esVentaAula)) {
    resumen.ventas += 1;
    const e = p.contact.email.toLowerCase().trim();
    porEmail.set(e, [...(porEmail.get(e) || []), p]);
  }
  const api = aulaApi();
  for (const [email, suyos] of porEmail) {
    if (await fichaPorEmail(email)) { resumen.yaTenianFicha += 1; continue; }
    let telefono = null;
    try {
      const { data } = await api.get(`/contacts/${suyos[0].contact.id}`);
      telefono = data.data?.phone || null;
    } catch { /* sin teléfono */ }
    const fields = camposFicha(suyos, telefono);
    if (!simular) {
      await airtable().post(`/${encodeURIComponent(TABLA_ALUMNOS)}`, { typecast: true, records: [{ fields }] });
      resumen.creadas += 1;
    }
    resumen.fichas.push({ nombre: fields.Name, email, curso: fields['TIPO DE CURSO'] || fields.Offer, pagado: fields['CASH FLOW'], total: fields['VENTAS TOTALES'] });
  }
  return resumen;
}
