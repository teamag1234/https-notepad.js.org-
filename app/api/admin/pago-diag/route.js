import { NextResponse } from 'next/server';
import axios from 'axios';

// RUTA TEMPORAL de comprobación (solo lectura, se elimina después).
const CLAVE = '9bcbcccd675827cc6ff7b078';

export async function GET(request) {
  if (new URL(request.url).searchParams.get('clave') !== CLAVE) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const out = { stripeTipo: (process.env.STRIPE_SECRET_KEY || '').slice(0, 8) || null };
  const id = process.env.PAYPAL_CLIENT_ID, sec = process.env.PAYPAL_CLIENT_SECRET;
  out.paypalConfigurado = !!(id && sec);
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
  return NextResponse.json(out);
}
