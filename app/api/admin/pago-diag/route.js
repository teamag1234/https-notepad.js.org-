import { NextResponse } from 'next/server';
import axios from 'axios';

// RUTA TEMPORAL: consulta de solo lectura de las fichas de una alumna (se elimina después).
const CLAVE = '61f2a8619262b56aedcda166';
const rest = axios.create({
  baseURL: `https://api.airtable.com/v0/${process.env.AIRTABLE_CURSOS_BASE_ID || 'appN0vx5OPGi81zB5'}`,
  headers: { Authorization: `Bearer ${process.env.AIRTABLE_TOKEN}` },
});

export const dynamic = 'force-dynamic';

export async function GET(request) {
  if (new URL(request.url).searchParams.get('clave') !== CLAVE) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const f = "AND(OR(FIND('maria', LOWER({Name})), FIND('maría', LOWER({Name})), FIND('maria', LOWER({Email}))), OR(FIND('gonzalez', LOWER({Name})), FIND('gonzález', LOWER({Name})), FIND('gonzalez', LOWER({Email}))))";
  const { data } = await rest.get('/' + encodeURIComponent('CURSOS KAJABI'), { params: { filterByFormula: f, pageSize: 50 } });
  return NextResponse.json((data.records || []).map((r) => ({ id: r.id, createdTime: r.createdTime, fields: r.fields })));
}
