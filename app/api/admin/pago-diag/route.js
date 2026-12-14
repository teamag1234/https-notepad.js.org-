import { NextResponse } from 'next/server';
import axios from 'axios';

// RUTA TEMPORAL: accesos en el aula de un alumno y estado de la sincronización con Kajabi (solo lectura; se elimina después).
const CLAVE = 'fdd6dcff739f53b139711a03';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

export async function GET(request) {
  if (new URL(request.url).searchParams.get('clave') !== CLAVE) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const base = String(process.env.AULA_URL || 'https://aula.agacademy.es').replace(/\/$/, '');
  const h = { Authorization: `Bearer ${String(process.env.AULA_API_TOKEN).trim()}` };
  const H = { ...h, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' };
  const call = async (name, args) => {
    try {
      const { data } = await axios.post(`${base}/api/mcp`, { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }, { headers: H, timeout: 60000 });
      const t = data?.result?.content?.[0]?.text; try { return JSON.parse(t); } catch { return { texto: t }; }
    } catch (e) { return { error: e.response?.status + ' ' + JSON.stringify(e.response?.data || e.message).slice(0, 300) }; }
  };
  const out = {};
  const { data } = await axios.get(`${base}/api/v1/contacts`, { headers: h, params: { email: 'samuel.hc@hotmail.com' }, timeout: 20000 });
  const list = data.data || data.contacts || data.items || data;
  const ct = Array.isArray(list) ? list[0] : null;
  out.contacto = ct ? { id: ct.id, user: !!ct.user_id } : null;
  if (ct) out.accesos = await call('alumno_accesos', { contacto_id: ct.id });
  const est = await call('kajabi_sincronizacion', {});
  const e = est.data || est;
  out.sync = { ajustes: e.ajustes, lectura: e.lectura, pasadas: (e.pasadas || []).slice(0, 4).map((p) => ({ id: p.id, origen: p.origen, estado: p.estado, creada: p.creada, aplicada: p.aplicada, cifras: p.cifras })), avisos: e.avisos_de_compra?.ultimos_30_dias, ultimo_aviso: e.avisos_de_compra?.ultimos?.[0]?.recibido };
  const v = await call('kajabi_vista_previa', { solo: 'todo' });
  const vd = v.data || v;
  out.vista = { pasada: vd.pasada?.id, filas: (vd.cambios || []).filter((g) => String(g.email).toLowerCase().includes('samuel.hc')) };
  return NextResponse.json(out);
}
