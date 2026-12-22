import { NextResponse } from 'next/server';
import axios from 'axios';

// RUTA TEMPORAL: correcciones de morosos en Airtable (Jaime, Alexis, María González); se elimina después.
const CLAVE = '98036e132b0911a6a17f7c4e';
export const dynamic = 'force-dynamic';
const rest = axios.create({ baseURL: `https://api.airtable.com/v0/${process.env.AIRTABLE_CURSOS_BASE_ID || 'appN0vx5OPGi81zB5'}`, headers: { Authorization: `Bearer ${process.env.AIRTABLE_TOKEN}` } });
const T = '/' + encodeURIComponent('CURSOS KAJABI');
const pick = (f) => Object.fromEntries(Object.entries(f).filter(([k]) => /MOROS|DICIEMBRE|NOVIEMBRE|Name|Email/i.test(k)));

export async function GET(request) {
  const u = new URL(request.url);
  if (u.searchParams.get('clave') !== CLAVE) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const { data: j } = await rest.get(T, { params: { filterByFormula: "LOWER(TRIM({Email}))='jteruelor@gmail.com'" } });
  const ids = { jaime: j.records.map((r) => r.id), alexis: ['recXrAdvs3AyB8Lr5'], maria: ['recWbujjZ7TPH3Nd2'] };
  const out = { antes: {} };
  for (const [k, list] of Object.entries(ids)) out.antes[k] = await Promise.all(list.map(async (id) => ({ id, f: pick((await rest.get(`${T}/${id}`)).data.fields) })));
  if (u.searchParams.get('aplicar') === '1') {
    const cambios = {
      reclsmbF7XNQIegAP: { 'ESTADO DICIEMBRE 26': 'CERRADO ', 'Notas Morosos': 'Al día (revisado 22/12/2026): Kajabi da su plan de 12 pagos de 97 € como PAGADO completo (1.164 €), diciembre incluido.' },
      recXrAdvs3AyB8Lr5: { MOROSO: 'DEBE 231.32€', 'Notas Morosos': 'Pendiente: NOVIEMBRE 26 115.66€ (cobro fallido 02/11/2026, tarjeta rechazada) y DICIEMBRE 26 115.66€. En Kajabi el plan está CANCELADO y sin acceso (revisado 22/12/2026).' },
      recWbujjZ7TPH3Nd2: { Morosoo: false, MOROSO: '', 'Notas Morosos': 'Al día: pagó noviembre y diciembre (confirmado por la oficina el 14/12/2026).' },
    };
    out.despues = {};
    for (const [id, fields] of Object.entries(cambios)) out.despues[id] = pick((await rest.patch(`${T}/${id}`, { fields })).data.fields);
  }
  // Cobros de Kajabi de diciembre (todos los alumnos): estados y fallidos
  const { data: tk } = await axios.post('https://api.kajabi.com/v1/oauth/token', new URLSearchParams({ grant_type: 'client_credentials', client_id: process.env.KAJABI_CLIENT_ID, client_secret: process.env.KAJABI_CLIENT_SECRET }), { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
  const h = { Authorization: `Bearer ${tk.access_token}`, Accept: 'application/vnd.api+json' };
  let site = process.env.KAJABI_SITE_ID;
  if (!site) { const { data } = await axios.get('https://api.kajabi.com/v1/sites', { headers: h }); site = ((data.data || []).find((x) => /AG\s*ACADEMY/i.test(x.attributes?.title || '')) || data.data[0]).id; }
  const txs = [];
  for (let p = 1; p <= 20; p++) {
    const { data } = await axios.get('https://api.kajabi.com/v1/transactions', { params: { 'page[number]': p, 'page[size]': 100, include: 'customer,offer', 'filter[site_id]': site, 'filter[start_date]': '2026-12-01' }, headers: h, timeout: 30000 });
    const inc = {}; for (const i of data.included || []) inc[`${i.type}/${i.id}`] = i;
    for (const t of data.data || []) {
      const a = t.attributes || {};
      const c = inc[`customers/${t.relationships?.customer?.data?.id}`]; const o = inc[`offers/${t.relationships?.offer?.data?.id}`];
      txs.push({ fecha: a.created_at, estado: a.state, accion: a.action, tipo: a.payment_type, importe: (Number(a.amount_in_cents) || 0) / 100, nombre: c?.attributes?.name || null, email: c?.attributes?.email || null, oferta: o?.attributes?.title || null });
    }
    if ((data.data || []).length < 100) break;
  }
  out.kajabi = txs;
  return NextResponse.json(out);
}
