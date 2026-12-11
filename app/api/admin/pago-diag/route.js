import { NextResponse } from 'next/server';
import axios from 'axios';

// RUTA TEMPORAL: lista de ofertas del aula (solo lectura; se elimina después).
const CLAVE = '51413d178ea22620bcb33935';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  if (new URL(request.url).searchParams.get('clave') !== CLAVE) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const base = String(process.env.AULA_URL || 'https://aula.agacademy.es').replace(/\/$/, '') + '/api/v1';
  const h = { Authorization: `Bearer ${String(process.env.AULA_API_TOKEN).trim()}` };
  const out = {};
  for (const p of ['/whoami', '/offers?limit=500', '/courses']) {
    try { out[p] = (await axios.get(base + p, { headers: h, timeout: 30000 })).data; } catch (e) { out[p] = { error: e.response?.status + ' ' + JSON.stringify(e.response?.data || e.message).slice(0, 300) }; }
  }
  return NextResponse.json(out);
}
