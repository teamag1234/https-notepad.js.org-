import { NextResponse } from 'next/server';
import axios from 'axios';

// RUTA TEMPORAL: consulta de solo lectura de los accesos en el aula de una lista de emails (se elimina después).
const CLAVE = '16569149876dd55e013f54e8';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function POST(request) {
  if (new URL(request.url).searchParams.get('clave') !== CLAVE) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const emails = (await request.json()).emails || [];
  const base = String(process.env.AULA_URL || 'https://aula.agacademy.es').replace(/\/$/, '');
  const h = { Authorization: `Bearer ${String(process.env.AULA_API_TOKEN).trim()}` };
  const out = {};
  let n = 0;
  for (const email of emails) {
    try {
      const { data } = await axios.get(`${base}/api/v1/contacts`, { headers: h, params: { email }, timeout: 20000 });
      const list = data.data || data.contacts || data.items || data;
      const ct = Array.isArray(list) ? list[0] : null;
      if (!ct) { out[email] = { contacto: null }; continue; }
      const { data: rpc } = await axios.post(`${base}/api/mcp`, { jsonrpc: '2.0', id: ++n, method: 'tools/call', params: { name: 'alumno_accesos', arguments: { contacto_id: ct.id } } }, { headers: { ...h, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' }, timeout: 20000 });
      const txt = rpc?.result?.content?.[0]?.text;
      let acc; try { acc = JSON.parse(txt); } catch { acc = { texto: txt }; } out[email] = { contacto: ct.id, accesos: acc };
    } catch (e) { out[email] = { error: e.response?.status + ' ' + JSON.stringify(e.response?.data || e.message).slice(0, 200) }; }
  }
  return NextResponse.json(out);
}
