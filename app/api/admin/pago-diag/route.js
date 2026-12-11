import { NextResponse } from 'next/server';
import axios from 'axios';

// RUTA TEMPORAL: consulta de solo lectura de las fichas de un alumno (se elimina después).
const CLAVE = 'f4a9e7c54c6a8fbc35410413';
const rest = axios.create({
  baseURL: `https://api.airtable.com/v0/${process.env.AIRTABLE_CURSOS_BASE_ID || 'appN0vx5OPGi81zB5'}`,
  headers: { Authorization: `Bearer ${process.env.AIRTABLE_TOKEN}` },
});

export const dynamic = 'force-dynamic';

export async function GET(request) {
  if (new URL(request.url).searchParams.get('clave') !== CLAVE) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const f = "OR(FIND('ramon.alonso', LOWER({Email})), FIND('ramonalonsogonzalez', LOWER({Email})), AND(FIND('alonso', LOWER({Name})), OR(FIND('ramon', LOWER({Name})), FIND('ramón', LOWER({Name})))))";
  const { data } = await rest.get('/' + encodeURIComponent('CURSOS KAJABI'), { params: { filterByFormula: f, pageSize: 20 } });
  return NextResponse.json((data.records || []).map((r) => ({ id: r.id, createdTime: r.createdTime, fields: r.fields })));
}
