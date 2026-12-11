import { NextResponse } from 'next/server';
import axios from 'axios';

// RUTA TEMPORAL: juntar las dos fichas de Ramón Alonso González en CURSOS KAJABI (se elimina después).
const CLAVE = 'e0febd0b72056d8be2cbd396';
const BASE = process.env.AIRTABLE_CURSOS_BASE_ID || 'appN0vx5OPGi81zB5';
const auth = { Authorization: `Bearer ${process.env.AIRTABLE_TOKEN}` };
const rest = axios.create({ baseURL: `https://api.airtable.com/v0/${BASE}`, headers: auth });
const meta = axios.create({ baseURL: `https://api.airtable.com/v0/meta/bases/${BASE}`, headers: auth });
const TABLA = '/' + encodeURIComponent('CURSOS KAJABI');
const QUEDA = 'rec5Xc3W2TyM56Anz'; // con email y el pago de diciembre (la que busca la sincronización)
const SOBRA = 'recbiWnQ6Nvj922HW'; // la de 2024, sin email
const CALCULADOS = new Set(['formula', 'rollup', 'lookup', 'multipleLookupValues', 'count', 'autoNumber', 'createdTime', 'lastModifiedTime', 'createdBy', 'lastModifiedBy', 'button']);
const vacio = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const sp = new URL(request.url).searchParams;
  if (sp.get('clave') !== CLAVE) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const { data: m } = await meta.get('/tables');
  const tabla = m.tables.find((t) => t.name === 'CURSOS KAJABI');
  const tipo = new Map(tabla.fields.map((f) => [f.name, f.type]));
  const [{ data: a }, { data: b }] = await Promise.all([rest.get(`${TABLA}/${QUEDA}`), rest.get(`${TABLA}/${SOBRA}`)]);
  const fields = {};
  const conflictos = {};
  for (const [k, v] of Object.entries(b.fields)) {
    if (CALCULADOS.has(tipo.get(k)) || vacio(v)) continue;
    const actual = a.fields[k];
    if (tipo.get(k) === 'multipleRecordLinks') {
      const union = [...new Set([...(actual || []), ...v])];
      if (union.length !== (actual || []).length) fields[k] = union;
    } else if (vacio(actual)) fields[k] = v;
    else if (JSON.stringify(actual) !== JSON.stringify(v)) conflictos[k] = { queda: actual, antigua: v };
  }
  fields['Name'] = 'Ramón Alonso González';
  if (sp.get('accion') !== 'juntar') return NextResponse.json({ queda: a.fields, antigua: b.fields, copiar: fields, conflictos });
  await rest.patch(`${TABLA}/${QUEDA}?typecast=true`, { fields });
  await rest.delete(`${TABLA}/${SOBRA}`);
  const { data: fin } = await rest.get(`${TABLA}/${QUEDA}`);
  return NextResponse.json({ copiado: fields, conflictos, resultado: fin.fields });
}
