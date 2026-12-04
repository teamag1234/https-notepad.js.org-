import { NextResponse } from 'next/server';
import axios from 'axios';

// RUTA TEMPORAL de comprobación del aula (solo lectura, se elimina después).
const CLAVE = '202e6ad08b25615f9cdbdd0d';

export async function GET(request) {
  if (new URL(request.url).searchParams.get('clave') !== CLAVE) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const tok = (process.env.AULA_API_TOKEN || '').trim();
  const base = (process.env.AULA_URL || 'https://aula.agacademy.es').replace(/\/$/, '') + '/api/v1';
  const out = { token: tok ? `presente (${tok.length} caracteres, empieza por ${tok.slice(0, 4)})` : 'NO existe' };
  if (!tok) return NextResponse.json(out);
  const get = async (p, params) => {
    try { return (await axios.get(base + p, { headers: { Authorization: `Bearer ${tok}` }, params, timeout: 30000 })).data; }
    catch (e) { return { error: e.response?.status, detalle: e.response?.data || e.message }; }
  };
  out.whoami = await get('/whoami');
  const orders = [];
  for (let page = 1; page <= 20; page += 1) {
    const d = await get('/orders', { from: '2026-10-01', limit: 200, page });
    if (d.error) { out.ordersError = d; break; }
    orders.push(...(d.data || []));
    if (!d.next_page) break;
  }
  out.orders = orders;
  out.payments = await get('/payments', { from: '2026-11-01', limit: 5 });
  out.nuevos = await get('/students/new', { period: '30d' });
  return NextResponse.json(out);
}
