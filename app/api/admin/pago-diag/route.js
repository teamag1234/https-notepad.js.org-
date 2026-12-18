import { NextResponse } from 'next/server';
import axios from 'axios';

// RUTA TEMPORAL: ficha de una alumna en el aula (onboarding y condiciones), solo lectura; se elimina después.
const CLAVE = '2f94bde0ac91f485875e72d8';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

export async function GET(request) {
  if (new URL(request.url).searchParams.get('clave') !== CLAVE) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const base = String(process.env.AULA_URL || 'https://aula.agacademy.es').replace(/\/$/, '');
  const h = { Authorization: `Bearer ${String(process.env.AULA_API_TOKEN).trim()}` };
  const H = { ...h, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' };
  const rpc = async (method, params) => { try { const { data } = await axios.post(`${base}/api/mcp`, { jsonrpc: '2.0', id: 1, method, params }, { headers: H, timeout: 60000 }); return data; } catch (e) { return { error: e.response?.status + ' ' + JSON.stringify(e.response?.data || e.message).slice(0, 300) }; } };
  const out = {};
  const tl = await rpc('tools/list', {});
  out.tools = (tl?.result?.tools || []).map((t) => ({ name: t.name, d: String(t.description || '').slice(0, 140), args: Object.keys(t.inputSchema?.properties || {}) }));
  try {
    const { data } = await axios.get(`${base}/api/v1/contacts`, { headers: h, params: { email: 'paulavillaverde13@gmail.com' }, timeout: 20000 });
    out.contacto = data;
  } catch (e) { out.contacto = { error: e.response?.status }; }
  return NextResponse.json(out);
}
