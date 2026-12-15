import { NextResponse } from 'next/server';
import axios from 'axios';

// RUTA TEMPORAL: accesos sin fecha de fin por oferta (solo lectura, sin datos personales; se elimina después).
const CLAVE = '6c9a8311227793a5aea93c77';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

export async function GET(request) {
  if (new URL(request.url).searchParams.get('clave') !== CLAVE) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const base = String(process.env.AULA_URL || 'https://aula.agacademy.es').replace(/\/$/, '');
  const H = { Authorization: `Bearer ${String(process.env.AULA_API_TOKEN).trim()}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' };
  const { data } = await axios.post(`${base}/api/mcp`, { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'kajabi_vista_previa', arguments: { solo: 'todo' } } }, { headers: H, timeout: 100000 });
  const t = data?.result?.content?.[0]?.text; let v; try { v = JSON.parse(t); } catch { return NextResponse.json({ texto: t }); }
  const d = v.data || v;
  const por = {};
  for (const g of d.cambios || []) {
    if (g.accion === 'end') continue;
    const k = g.oferta_kajabi;
    const o = (por[k] ||= { activos: 0, sin_fin: 0, con_fin: 0, compra_min: null, compra_max: null, fin_kajabi_null: 0 });
    o.activos++;
    if (g.fin_despues === null) o.sin_fin++; else o.con_fin++;
    if (g.fin_kajabi === null) o.fin_kajabi_null++;
    if (g.compra) { if (!o.compra_min || g.compra < o.compra_min) o.compra_min = g.compra; if (!o.compra_max || g.compra > o.compra_max) o.compra_max = g.compra; }
  }
  return NextResponse.json({ pasada: d.pasada, cifras: d.cifras, total_cambios: d.total_cambios, por });
}
