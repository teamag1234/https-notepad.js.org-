import { NextResponse } from 'next/server';
import axios from 'axios';
import { sincronizarPasarelas } from '../../../../lib/admin/pasarelas.js';
import { q } from '../../../../lib/admin/db.js';

// RUTA TEMPORAL de comprobación (solo lectura, se elimina después).
const CLAVE = '9bcbcccd675827cc6ff7b078';

export async function GET(request) {
  if (new URL(request.url).searchParams.get('clave') !== CLAVE) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const out = { stripeTipo: (process.env.STRIPE_SECRET_KEY || '').slice(0, 8) || null };
  if (process.env.STRIPE_SECRET_KEY) {
    try {
      const { data } = await axios.get('https://api.stripe.com/v1/charges', {
        headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}` },
        params: { limit: 100, 'created[gte]': Math.floor(Date.parse('2026-11-01') / 1000) },
      });
      const ok = (data.data || []).filter((c) => c.status === 'succeeded' && c.paid);
      out.stripeCobros = ok.length;
      out.stripeHayMas = data.has_more;
      out.stripeTotal = ok.reduce((t, c) => t + (c.amount - (c.amount_refunded || 0)), 0) / 100;
      out.stripeMuestra = ok.slice(0, 5).map((c) => ({ f: new Date(c.created * 1000).toISOString().slice(0, 10), i: c.amount / 100, d: c.description, n: c.billing_details?.name }));
    } catch (e) {
      out.stripeError = e.response?.data?.error?.message || e.message;
    }
  }
  const id = process.env.PAYPAL_CLIENT_ID, sec = process.env.PAYPAL_CLIENT_SECRET;
  out.paypalConfigurado = !!(id && sec);
  out.paypalId = id ? `presente (${id.length} caracteres)` : 'NO existe';
  out.paypalSecret = sec ? `presente (${sec.length} caracteres)` : 'NO existe';
  out.variablesParecidas = Object.keys(process.env).filter((k) => /PAY.?PAL/i.test(k));
  if (id && sec) {
    try {
      const base = process.env.PAYPAL_API || 'https://api-m.paypal.com';
      const { data: tok } = await axios.post(`${base}/v1/oauth2/token`, 'grant_type=client_credentials',
        { auth: { username: id, password: sec }, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
      out.paypalToken = 'ok';
      const { data } = await axios.get(`${base}/v1/reporting/transactions`, {
        headers: { Authorization: `Bearer ${tok.access_token}` },
        params: { start_date: '2026-11-03T00:00:00Z', end_date: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'), fields: 'transaction_info', page_size: 100 },
      });
      const ok = (data.transaction_details || []).map((d) => d.transaction_info).filter((t) => t.transaction_status === 'S' && parseFloat(t.transaction_amount?.value) > 0);
      out.paypalCobros = ok.length;
      out.paypalTotal = ok.reduce((s, t) => s + parseFloat(t.transaction_amount.value), 0);
    } catch (e) {
      out.paypalError = e.response?.data || e.message;
    }
  }
  if (new URL(request.url).searchParams.get('ver') === '1') {
    out.movs = await q(`SELECT p.id, p.fecha, p.importe, p.concepto, p.contacto, p.referencia,
      (SELECT k.fecha::text || ' ' || k.concepto FROM movimientos k WHERE k.fuente = 'KAJABI' AND k.tipo = 'INGRESO' AND k.importe = p.importe
         AND (lower(k.email) = lower(p.email) OR lower(k.contacto) = lower(p.contacto)) AND abs(k.fecha - p.fecha) <= 3 LIMIT 1) AS kajabi
      FROM movimientos p WHERE p.fuente = 'PAYPAL' ORDER BY p.fecha`);
    out.stripe = await q(`SELECT p.fecha, p.importe, p.concepto, p.contacto,
      (SELECT k.fecha::text FROM movimientos k WHERE k.fuente = 'KAJABI' AND k.tipo = 'INGRESO' AND k.importe = p.importe
         AND (lower(k.email) = lower(p.email) OR lower(k.contacto) = lower(p.contacto)) AND abs(k.fecha - p.fecha) <= 3 LIMIT 1) AS kajabi
      FROM movimientos p WHERE p.fuente = 'STRIPE' ORDER BY p.fecha`);
    const base = process.env.PAYPAL_API || 'https://api-m.paypal.com';
    const { data: tok } = await axios.post(`${base}/v1/oauth2/token`, 'grant_type=client_credentials',
      { auth: { username: id, password: sec }, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
    out.codigos = {};
    for (const [a, b] of [['2026-10-01', '2026-10-31'], ['2026-10-31', '2026-11-30'], ['2026-11-30', new Date().toISOString().slice(0, 10)]]) {
      const { data } = await axios.get(`${base}/v1/reporting/transactions`, {
        headers: { Authorization: `Bearer ${tok.access_token}` },
        params: { start_date: `${a}T00:00:00Z`, end_date: b === new Date().toISOString().slice(0, 10) ? new Date().toISOString().replace(/\.\d{3}Z$/, 'Z') : `${b}T00:00:00Z`, fields: 'transaction_info', page_size: 100 },
      });
      for (const d of data.transaction_details || []) {
        const t = d.transaction_info;
        out.codigos[`paypal-${t.transaction_id}`] = `${t.transaction_event_code} ${t.transaction_status} ${t.transaction_amount?.value}`;
      }
    }
  }
  if (new URL(request.url).searchParams.get('rehacer') === '1') {
    out.borrados = (await q(`DELETE FROM movimientos WHERE fuente IN ('STRIPE','PAYPAL') RETURNING id`)).length;
    out.importacion = await sincronizarPasarelas({ desde: '2026-10-01' });
    out.quedan = await q(`SELECT fuente, fecha, importe, concepto, contacto FROM movimientos WHERE fuente IN ('STRIPE','PAYPAL') ORDER BY fuente, fecha`);
  }
  if (new URL(request.url).searchParams.get('importar') === '1') out.importacion = await sincronizarPasarelas({ desde: '2026-10-01' });
  if (id && sec && out.paypalError) {
    try {
      await axios.post('https://api-m.sandbox.paypal.com/v1/oauth2/token', 'grant_type=client_credentials',
        { auth: { username: id, password: sec }, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
      out.paypalSandbox = 'las claves son de SANDBOX (pruebas)';
    } catch (e) { out.paypalSandbox = 'tampoco valen en sandbox'; }
    out.paypalIdInicio = id.slice(0, 6);
    out.paypalEspacios = /\s/.test(id) || /\s/.test(sec);
  }
  return NextResponse.json(out);
}
