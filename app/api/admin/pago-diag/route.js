import { NextResponse } from 'next/server';
import axios from 'axios';
import { getMorosos } from '../../../../lib/admin/airtable-live.js';

// RUTA TEMPORAL: pagos pendientes de diciembre y morosos (solo lectura; se elimina después).
const CLAVE = '9ca73cdbb451b336a62e6075';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;
const rest = axios.create({ baseURL: `https://api.airtable.com/v0/${process.env.AIRTABLE_CURSOS_BASE_ID || 'appN0vx5OPGi81zB5'}`, headers: { Authorization: `Bearer ${process.env.AIRTABLE_TOKEN}` } });

export async function GET(request) {
  if (new URL(request.url).searchParams.get('clave') !== CLAVE) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const out = {};
  const recs = []; let offset;
  do {
    const { data } = await rest.get('/' + encodeURIComponent('CURSOS KAJABI'), { params: { filterByFormula: "TRIM({ESTADO DICIEMBRE 26}&'')!=''", pageSize: 100, offset } });
    recs.push(...data.records); offset = data.offset;
  } while (offset);
  out.diciembre = recs.map((r) => ({ id: r.id, nombre: (r.fields.Name || '').trim(), email: r.fields.Email || '', estado: String(r.fields['ESTADO DICIEMBRE 26'] || '').trim(), importe: r.fields['DICIEMBRE 26'] ?? null, curso: r.fields.Offer || r.fields['TIPO DE CURSO'] || '', pagos: r.fields.PAGOS || '', moroso: r.fields.MOROSO || '' }));
  try { out.morosos = await getMorosos(); } catch (e) { out.morosos = { error: e.message }; }
  const base = String(process.env.AULA_URL || 'https://aula.agacademy.es').replace(/\/$/, '');
  const H = { Authorization: `Bearer ${String(process.env.AULA_API_TOKEN).trim()}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' };
  try { const { data } = await axios.post(`${base}/api/mcp`, { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'radar_resumen', arguments: {} } }, { headers: H, timeout: 60000 }); const t = data?.result?.content?.[0]?.text; try { out.aula = JSON.parse(t); } catch { out.aula = t; } } catch (e) { out.aula = { error: e.response?.status }; }
  return NextResponse.json(out);
}
