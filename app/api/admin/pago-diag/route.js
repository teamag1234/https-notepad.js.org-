import { NextResponse } from 'next/server';
import axios from 'axios';

// RUTA TEMPORAL: marcar pagada la cuota de diciembre de Paola Rodríguez (se elimina después).
const CLAVE = 'c569d58d0cc83994c3ce99ed';
export const dynamic = 'force-dynamic';
const rest = axios.create({ baseURL: `https://api.airtable.com/v0/${process.env.AIRTABLE_CURSOS_BASE_ID || 'appN0vx5OPGi81zB5'}`, headers: { Authorization: `Bearer ${process.env.AIRTABLE_TOKEN}` } });

export async function GET(request) {
  if (new URL(request.url).searchParams.get('clave') !== CLAVE) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const url = '/' + encodeURIComponent('CURSOS KAJABI') + '/rechobl34VLBq3P6K';
  const antes = (await rest.get(url)).data.fields;
  if (String(antes.Email || '').trim().toLowerCase() !== 'paolarodrimejia@gmail.com') return NextResponse.json({ error: 'No es la ficha esperada' }, { status: 409 });
  const { data } = await rest.patch(url, { fields: { 'ESTADO DICIEMBRE 26': 'CERRADO ' } });
  const f = data.fields;
  return NextResponse.json({ nombre: f.Name, diciembre: f['DICIEMBRE 26'], estado: f['ESTADO DICIEMBRE 26'], moroso: f.MOROSO || null, morosoo: f.Morosoo || null });
}
