import { NextResponse } from 'next/server';
import { q } from '../../../../lib/admin/db.js';

// RUTA TEMPORAL de consulta (solo lectura, se elimina después).
const CLAVE = 'd989b6027b76be0ad729bc58';

export async function GET(request) {
  if (new URL(request.url).searchParams.get('clave') !== CLAVE) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const ads = await q(`SELECT fecha, importe, concepto, categoria, contacto, fuente FROM movimientos
    WHERE tipo = 'GASTO' AND fecha >= '2026-09-01' AND fecha < '2026-12-05'
      AND (categoria ILIKE '%public%' OR concepto ~* '(facebk|facebook|meta|instagram)' OR contacto ~* '(facebk|facebook|meta|instagram)')
    ORDER BY fecha`);
  const cats = await q(`SELECT categoria, count(*)::int n, sum(importe)::float total FROM movimientos
    WHERE tipo = 'GASTO' AND fecha >= '2026-11-01' AND fecha < '2026-12-01' GROUP BY categoria ORDER BY total DESC`);
  const sin = await q(\`SELECT fecha, importe, concepto, contacto FROM movimientos
    WHERE tipo = 'GASTO' AND fecha >= '2026-11-01' AND fecha < '2026-12-01' AND categoria = 'Sin clasificar' ORDER BY importe DESC\`);
  return NextResponse.json({ ads, cats, sin });
}
