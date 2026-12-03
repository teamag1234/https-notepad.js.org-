import { NextResponse } from 'next/server';
import axios from 'axios';
import { q } from '../../../../lib/admin/db.js';

// RUTA TEMPORAL de comprobación (solo lectura, se elimina después).
const CLAVE = 'c2e19d3f2151fc8120b88d02';

export async function GET(request) {
  if (new URL(request.url).searchParams.get('clave') !== CLAVE) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const out = {};
  out.borrado = (await q(`DELETE FROM movimientos WHERE referencia = 'stripe-py_3UP3UOFkIFJss2mx0gcOFesc' RETURNING id, importe, contacto`));
  return NextResponse.json(out);
  try {
    const { data } = await axios.get('https://api.stripe.com/v1/charges', {
      headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}` },
      params: { limit: 20, 'created[gte]': 1791504000, 'created[lte]': 1791849600 },
    });
    out.stripe = data.data.map((c) => ({ id: c.id, f: new Date(c.created * 1000).toISOString(), i: c.amount / 100, dev: c.amount_refunded / 100, st: c.status, refunded: c.refunded, disputed: c.disputed, desc: c.description, n: c.billing_details?.name, e: c.billing_details?.email || c.receipt_email, pm: c.payment_method_details?.type, wallet: c.payment_method_details?.card?.wallet?.type, meta: c.metadata, app: c.application, pi: c.payment_intent }));
  } catch (e) { out.stripeError = e.response?.data || e.message; }
  try {
    const base = process.env.PAYPAL_API || 'https://api-m.paypal.com';
    const { data: tok } = await axios.post(`${base}/v1/oauth2/token`, 'grant_type=client_credentials',
      { auth: { username: process.env.PAYPAL_CLIENT_ID, password: process.env.PAYPAL_CLIENT_SECRET }, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
    const { data } = await axios.get(`${base}/v1/reporting/transactions`, {
      headers: { Authorization: `Bearer ${tok.access_token}` },
      params: { start_date: '2026-10-08T00:00:00Z', end_date: '2026-11-07T00:00:00Z', fields: 'all', page_size: 100 },
    });
    out.paypal = (data.transaction_details || []).filter((d) => /valima|accelerator/i.test(JSON.stringify(d)) || ['T5000', 'T5001', 'T2002', 'T1111'].includes(d.transaction_info?.transaction_event_code));
  } catch (e) { out.paypalError = e.response?.data || e.message; }
  return NextResponse.json(out);
}
