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
  return NextResponse.json(out);
}
