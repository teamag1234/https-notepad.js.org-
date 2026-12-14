import { NextResponse } from 'next/server';
import axios from 'axios';

// RUTA TEMPORAL: accesos en el aula de una alumna (solo lectura; se elimina después).
const CLAVE = '4d06855c8cbb236617b270cc';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

export async function GET(request) {
  if (new URL(request.url).searchParams.get('clave') !== CLAVE) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const base = String(process.env.AULA_URL || 'https://aula.agacademy.es').replace(/\/$/, '');
  const h = { Authorization: `Bearer ${String(process.env.AULA_API_TOKEN).trim()}` };
  const H = { ...h, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' };
  const call = async (name, args) => {
    try {
      const { data } = await axios.post(`${base}/api/mcp`, { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }, { headers: H, timeout: 90000 });
      const t = data?.result?.content?.[0]?.text; try { return JSON.parse(t); } catch { return { texto: t }; }
    } catch (e) { return { error: e.response?.status + ' ' + JSON.stringify(e.response?.data || e.message).slice(0, 300) }; }
  };
  const out = {};
  const { data } = await axios.get(`${base}/api/v1/contacts`, { headers: h, params: { email: 'sumear1978@gmail.com' }, timeout: 20000 });
  const list = data.data || data.contacts || data.items || data;
  const ct = Array.isArray(list) ? list[0] : null;
  out.contacto = ct ? { id: ct.id, tiene_cuenta: !!ct.user_id } : null;
  if (ct) out.accesos = await call('alumno_accesos', { contacto_id: ct.id });
  const v = await call('kajabi_vista_previa', { solo: 'todo' });
  const vd = v.data || v;
  out.vista = { pasada: vd.pasada?.id, filas: (vd.cambios || []).filter((g) => String(g.email).toLowerCase().includes('sumear1978')), sin_mapear: (vd.sin_mapear || []).filter((u) => ['2147965228', '2149235064', '2149827924'].includes(String(u.key))) };
  return NextResponse.json(out);
}
