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
  const id = '1cd18583-1398-488d-92e7-391605c159cd';
  const call = async (name, args) => { const r = await rpc('tools/call', { name, arguments: args }); const t = r?.result?.content?.[0]?.text; try { return JSON.parse(t); } catch { return t ?? r; } };
  out.ficha = await call('ficha_contacto', { contacto_id: id });
  out.accesos = await call('alumno_accesos', { contacto_id: id });
  for (const p of [`/contacts/${id}`, `/contacts/${id}/timeline`, `/contacts/${id}/events`]) {
    try { out[p] = (await axios.get(`${base}/api/v1${p}`, { headers: h, timeout: 20000 })).data; } catch (e) { out[p] = { error: e.response?.status }; }
  }
  return NextResponse.json(out);
}
