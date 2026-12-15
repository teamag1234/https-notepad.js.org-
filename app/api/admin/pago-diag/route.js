import { NextResponse } from 'next/server';
import { q } from '../../../../lib/admin/db.js';

// RUTA TEMPORAL: totales mensuales de los movimientos (solo lectura, sin datos personales; se elimina después).
const CLAVE = '1c138dcb55f5cdcdabcf8fb7';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  if (new URL(request.url).searchParams.get('clave') !== CLAVE) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const porMes = await q(`SELECT to_char(fecha, 'YYYY-MM') AS mes, fuente, tipo, count(*)::int AS n, sum(importe)::float AS total
    FROM movimientos WHERE fecha >= '2025-01-01' GROUP BY 1, 2, 3 ORDER BY 1, 2, 3`);
  const ult = await q(`SELECT fuente, max(fecha)::text AS ultima, min(fecha)::text AS primera, count(*)::int AS n FROM movimientos GROUP BY fuente`);
  const cfg = await q(`SELECT clave, actualizado_el FROM banco_config`).catch(() => []);
  const cuentas = await q(`SELECT * FROM banco_cuentas`).catch(() => []);
  return NextResponse.json({ porMes, ult, cfg, cuentas: cuentas.map((c) => ({ ...Object.fromEntries(Object.entries(c).filter(([k]) => !/iban|uid|session|token/i.test(k))) })) });
}
