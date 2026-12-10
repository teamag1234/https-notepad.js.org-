import { NextResponse } from 'next/server';
import { q } from '../../../../lib/admin/db.js';

// RUTA TEMPORAL: exportar bajas y accesos para traerlos al aula (se elimina después).
const CLAVE = 'f98f7daafdb9c294868da32d';

export async function GET(request) {
  if (new URL(request.url).searchParams.get('clave') !== CLAVE) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  return NextResponse.json({
    bajas: await q(`SELECT id, alumno, email, telefono, concepto, tipo, importe::float importe, to_char(fecha_compra,'YYYY-MM-DD') fecha_compra, iban, titular, dni_titular, motivo, estado, creada_el, respondida_el, transferida_el FROM bajas ORDER BY id`),
    accesos: await q(`SELECT id, alumno, email, curso, motivo, creado_el, quitado_el FROM accesos_pendientes ORDER BY id`),
  });
}
