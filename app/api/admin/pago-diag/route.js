import { NextResponse } from 'next/server';
import { q } from '../../../../lib/admin/db.js';

// RUTA TEMPORAL: cobros de PayPal y Stripe de diciembre (solo lectura; se elimina después).
const CLAVE = '0886b3f451b1397ac2b381fa';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  if (new URL(request.url).searchParams.get('clave') !== CLAVE) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const filas = await q(`SELECT fecha::text, fuente, importe::float, concepto, email, referencia FROM movimientos
    WHERE tipo = 'INGRESO' AND fuente IN ('PAYPAL', 'STRIPE') AND fecha >= '2026-12-01' ORDER BY fuente, fecha`);
  return NextResponse.json(filas);
}
