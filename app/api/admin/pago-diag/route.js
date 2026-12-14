import { NextResponse } from 'next/server';
import { q } from '../../../../lib/admin/db.js';

// RUTA TEMPORAL: vacaciones de 2026 de una trabajadora (solo lectura; se elimina después).
const CLAVE = '98897e89fe11e8ae5e44e81b';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  if (new URL(request.url).searchParams.get('clave') !== CLAVE) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const t = await q(`SELECT id, nombre, puesto, fecha_alta, dias_vacaciones, activo FROM trabajadores WHERE nombre ILIKE '%sandra%'`);
  const ids = t.rows.map((r) => r.id);
  const v = ids.length ? await q(`SELECT trabajador_id, desde, hasta, dias, estado, notas, creado_el FROM vacaciones WHERE trabajador_id = ANY($1) ORDER BY desde`, [ids]).catch(async () => q(`SELECT * FROM vacaciones WHERE trabajador_id = ANY($1) ORDER BY desde`, [ids])) : { rows: [] };
  const ult = await q(`SELECT max(creado_el) AS u FROM vacaciones`).catch(() => ({ rows: [{}] }));
  return NextResponse.json({ trabajadores: t.rows, vacaciones: v.rows, ultima_vacacion_creada: ult.rows[0] });
}
