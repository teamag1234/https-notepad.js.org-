import { NextResponse } from 'next/server';
import axios from 'axios';
import { kajabiCompras } from './kajabi-compras';

// RUTA TEMPORAL: estado de la sincronización Kajabi → aula y accesos de una muestra (solo lectura; se elimina después).
const CLAVE = '379faf1c2b465cc8679895d2';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function POST(request) {
  if (new URL(request.url).searchParams.get('clave') !== CLAVE) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const body = await request.json();
  const base = String(process.env.AULA_URL || 'https://aula.agacademy.es').replace(/\/$/, '');
  const h = { Authorization: `Bearer ${String(process.env.AULA_API_TOKEN).trim()}` };
  const H = { ...h, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' };
  let n = 0;
  const rpc = async (method, params) => {
    try {
      const { data } = await axios.post(`${base}/api/mcp`, { jsonrpc: '2.0', id: ++n, method, params }, { headers: H, timeout: 120000 });
      if (method !== 'tools/call') return data?.result ?? data;
      const txt = data?.result?.content?.[0]?.text;
      try { return JSON.parse(txt); } catch { return { texto: txt, error: data?.error }; }
    } catch (e) { return { error: e.response?.status + ' ' + JSON.stringify(e.response?.data || e.message).slice(0, 300) }; }
  };
  const out = {};
  if (body.tools) out.tools = ((await rpc('tools/list', {}))?.tools || []).map((t) => t.name).filter((x) => /kajabi|pausa|acceso/.test(x));
  if (body.estado) out.estado = await rpc('tools/call', { name: 'kajabi_sincronizacion', arguments: {} });
  if (body.vista) out.vista = await rpc('tools/call', { name: 'kajabi_vista_previa', arguments: body.vista });
  if (body.emails) {
    out.alumnos = {};
    for (const email of body.emails) {
      try {
        const { data } = await axios.get(`${base}/api/v1/contacts`, { headers: h, params: { email }, timeout: 20000 });
        const list = data.data || data.contacts || data.items || data;
        const ct = Array.isArray(list) ? list[0] : null;
        out.alumnos[email] = ct ? await rpc('tools/call', { name: 'alumno_accesos', arguments: { contacto_id: ct.id } }) : { contacto: null };
      } catch (e) { out.alumnos[email] = { error: String(e.response?.status || e.message) }; }
    }
  }
  if (body.compras) out.compras = await kajabiCompras(body.compras);
  return NextResponse.json(out);
}
