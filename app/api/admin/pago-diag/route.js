import { NextResponse } from 'next/server';
import { q } from '../../../../lib/admin/db.js';

// RUTA TEMPORAL: exportar el histórico para traerlo al aula (se elimina después).
const CLAVE = '1651d4d279285ddbfaa52773';

export async function GET(request) {
  const u = new URL(request.url);
  if (u.searchParams.get('clave') !== CLAVE) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const que = u.searchParams.get('que');
  if (que === 'recordatorios') {
    return NextResponse.json({
      log: await q(`SELECT alumno_airtable_id, nombre, email, modo, enviado_el FROM recordatorios_log ORDER BY enviado_el`),
      pausas: await q(`SELECT alumno_airtable_id, nombre, pausado_el FROM recordatorios_pausas`),
    });
  }
  if (que === 'facturas') return NextResponse.json({ facturas: await q(`SELECT id, numero, to_char(fecha,'YYYY-MM-DD') fecha, alumno, dni, direccion, email, concepto, cantidad, importe::float importe, estado, enviada_el, referencia, pagada FROM facturas ORDER BY id`) });
  if (que === 'movimientos') return NextResponse.json({ movimientos: await q(`SELECT tipo, to_char(fecha,'YYYY-MM-DD') fecha, importe::float importe, concepto, categoria, contacto, fuente, referencia, revisado FROM movimientos WHERE fuente = 'BANCO' ORDER BY fecha, id`) });
  return NextResponse.json({ error: 'que=recordatorios|facturas|movimientos' }, { status: 400 });
}
