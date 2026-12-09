import { NextResponse } from 'next/server';
import { q } from '../../../../lib/admin/db.js';

// RUTA TEMPORAL de consulta (solo lectura, se elimina después).
const CLAVE = '8f569939e6728444465d4d8f';

export async function GET(request) {
  if (new URL(request.url).searchParams.get('clave') !== CLAVE) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const env = { RECORDATORIOS_ACTIVOS: process.env.RECORDATORIOS_ACTIVOS || null, RECORDATORIOS_PAUSADOS: process.env.RECORDATORIOS_PAUSADOS || null, EMAIL_USER: process.env.EMAIL_USER ? process.env.EMAIL_USER.replace(/^(.).*(@.*)$/, '$1…$2') : null, EMAIL_FROM: !!process.env.EMAIL_FROM, PAGOS_IBAN: !!process.env.PAGOS_IBAN };
  const log = await q(`SELECT alumno_airtable_id, nombre, modo, enviado_el FROM recordatorios_log ORDER BY enviado_el`).catch((e) => ({ error: e.message }));
  const pausas = await q(`SELECT * FROM recordatorios_pausas`).catch((e) => ({ error: e.message }));
  return NextResponse.json({ env, log, pausas });
}
