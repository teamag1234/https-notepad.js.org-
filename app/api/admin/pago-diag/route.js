import { NextResponse } from 'next/server';
import { q } from '../../../../lib/admin/db.js';
import { pausarAlumno, alumnosPausados } from '../../../../lib/admin/recordatorios.js';

// RUTA TEMPORAL: pausar los recordatorios de una alumna (se elimina después).
const CLAVE = '43d467259e463b2971a437e0';

export async function GET(request) {
  if (new URL(request.url).searchParams.get('clave') !== CLAVE) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  await pausarAlumno('recJVCHJgV22iFT0j', 'Maria Inmaculada González Lara');
  const hoy = await q(`SELECT nombre, enviado_el FROM recordatorios_log WHERE alumno_airtable_id = 'recJVCHJgV22iFT0j' ORDER BY enviado_el DESC LIMIT 2`);
  return NextResponse.json({ pausados: [...(await alumnosPausados())], ultimos: hoy });
}
