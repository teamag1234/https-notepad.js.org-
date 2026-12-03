import { NextResponse } from 'next/server';
import axios from 'axios';

// RUTA TEMPORAL de comprobación (solo lectura, se elimina después).
const CLAVE = 'f4deeebbcdf1cede9055bb5b';

export async function GET(request) {
  if (new URL(request.url).searchParams.get('clave') !== CLAVE) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const k = process.env.STRIPE_SECRET_KEY || '';
  if (!k) return NextResponse.json({ configurada: false });
  try {
    const { data } = await axios.get('https://api.stripe.com/v1/charges', {
      headers: { Authorization: `Bearer ${k}` },
      params: { limit: 100, 'created[gte]': Math.floor(Date.parse('2026-11-01') / 1000) },
    });
    const ok = (data.data || []).filter((c) => c.status === 'succeeded' && c.paid);
    return NextResponse.json({
      configurada: true, tipo: k.slice(0, 8), cobrosNoviembre: ok.length, hayMas: data.has_more,
      total: ok.reduce((s, c) => s + (c.amount - (c.amount_refunded || 0)), 0) / 100,
      muestra: ok.slice(0, 5).map((c) => ({ f: new Date(c.created * 1000).toISOString().slice(0, 10), i: c.amount / 100, d: c.description })),
    });
  } catch (e) {
    return NextResponse.json({ configurada: true, tipo: k.slice(0, 8), error: e.response?.data?.error?.message || e.message });
  }
}
