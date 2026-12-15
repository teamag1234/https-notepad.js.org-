import { NextResponse } from 'next/server';
import axios from 'axios';
import { q } from '../../../../lib/admin/db.js';

// RUTA TEMPORAL: ¿las bajas con devolución siguen con acceso en el aula? (solo lectura, sin IBAN; se elimina después).
const CLAVE = '26aee7f4b3bec4df677ce290';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function GET(request) {
  if (new URL(request.url).searchParams.get('clave') !== CLAVE) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const bajas = await q(`SELECT id, alumno, lower(trim(email)) AS email, tipo, estado, concepto, importe::float AS importe, fecha_compra::text AS fecha_compra, creada_el::date::text AS creada, transferida_el::date::text AS transferida FROM bajas ORDER BY creada_el`);
  const base = String(process.env.AULA_URL || 'https://aula.agacademy.es').replace(/\/$/, '');
  const h = { Authorization: `Bearer ${String(process.env.AULA_API_TOKEN).trim()}` };
  const H = { ...h, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' };
  const out = [];
  for (const b of bajas) {
    const r = { ...b, aula: null };
    if (b.email) {
      try {
        const { data } = await axios.get(`${base}/api/v1/contacts`, { headers: h, params: { email: b.email }, timeout: 20000 });
        const list = data.data || data.contacts || data.items || data;
        const ct = Array.isArray(list) ? list[0] : null;
        if (!ct) r.aula = 'sin contacto';
        else {
          const { data: rpc } = await axios.post(`${base}/api/mcp`, { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'alumno_accesos', arguments: { contacto_id: ct.id } } }, { headers: H, timeout: 30000 });
          const t = rpc?.result?.content?.[0]?.text; let v; try { v = JSON.parse(t); } catch { v = { texto: t }; }
          const cursos = v?.data?.cursos;
          r.aula = cursos ? cursos.map((c) => ({ curso: c.curso, fin: c.fin, estado: c.estado, puede: c.puede_entrar_ahora, oferta: c.oferta })) : (v.texto || 'sin cuenta');
        }
      } catch (e) { r.aula = 'error ' + (e.response?.status || e.message); }
    }
    out.push(r);
  }
  return NextResponse.json(out);
}
