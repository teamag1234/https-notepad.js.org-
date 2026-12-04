import { NextResponse } from 'next/server';
import { sincronizarAulaAirtable } from '../../../../lib/admin/aula.js';

// RUTA TEMPORAL de comprobación del aula (se elimina después).
const CLAVE = '202e6ad08b25615f9cdbdd0d';

export async function GET(request) {
  const u = new URL(request.url);
  if (u.searchParams.get('clave') !== CLAVE) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  try {
    return NextResponse.json(await sincronizarAulaAirtable({ desde: u.searchParams.get('desde') || '2026-10-01', simular: u.searchParams.get('crear') !== '1' }));
  } catch (e) {
    return NextResponse.json({ error: e.response?.data || e.message });
  }
}
