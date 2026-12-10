import { NextResponse } from 'next/server';
import { q } from '../../../../lib/admin/db.js';

// RUTA TEMPORAL de consulta (solo totales, sin datos personales; se elimina después).
const CLAVE = '1651d4d279285ddbfaa52773';

export async function GET(request) {
  if (new URL(request.url).searchParams.get('clave') !== CLAVE) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const porFuente = await q(`SELECT tipo, fuente, to_char(min(fecha),'YYYY-MM-DD') desde, to_char(max(fecha),'YYYY-MM-DD') hasta, count(*)::int n, sum(importe)::float total FROM movimientos GROUP BY 1,2 ORDER BY 1,2`);
  const porMes = await q(`SELECT to_char(fecha,'YYYY-MM') mes, tipo, count(*)::int n, sum(importe)::float total FROM movimientos GROUP BY 1,2 ORDER BY 1,2`);
  const cats = await q(`SELECT tipo, categoria, count(*)::int n, sum(importe)::float total FROM movimientos GROUP BY 1,2 ORDER BY 1,4 DESC`);
  const docs = await q(`SELECT count(*)::int n FROM movimientos WHERE doc_url IS NOT NULL`);
  const refs = await q(`SELECT fuente, left(referencia, 12) ejemplo FROM movimientos WHERE referencia IS NOT NULL AND tipo='GASTO' GROUP BY fuente, left(referencia,12) LIMIT 8`);
  const fact = await q(`SELECT count(*)::int n, min(numero) primero, max(numero) ultimo FROM facturas`).catch((e) => e.message);
  return NextResponse.json({ porFuente, porMes, cats, docs, refs, fact });
}
