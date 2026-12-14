import { NextResponse } from 'next/server';
import axios from 'axios';

// RUTA TEMPORAL: marcar como pagados noviembre y diciembre de María González (se elimina después).
const CLAVE = '61f2a8619262b56aedcda166';
const rest = axios.create({
  baseURL: `https://api.airtable.com/v0/${process.env.AIRTABLE_CURSOS_BASE_ID || 'appN0vx5OPGi81zB5'}`,
  headers: { Authorization: `Bearer ${process.env.AIRTABLE_TOKEN}` },
});

export const dynamic = 'force-dynamic';

export async function GET(request) {
  if (new URL(request.url).searchParams.get('clave') !== CLAVE) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const tabla = '/' + encodeURIComponent('CURSOS KAJABI');
  const id = 'recWbujjZ7TPH3Nd2';
  const antes = (await rest.get(`${tabla}/${id}`)).data.fields;
  if (String(antes.Email || '').trim().toLowerCase() !== 'mariagm0998@gmail.com') return NextResponse.json({ error: 'No es la ficha esperada' }, { status: 409 });
  const { data } = await rest.patch(`${tabla}/${id}`, { fields: { 'ESTADO NOVIEMBRE 26': 'CERRADO ', 'ESTADO DICIEMBRE 26': 'CERRADO ' } });
  return NextResponse.json({ antes, despues: data.fields });
}
