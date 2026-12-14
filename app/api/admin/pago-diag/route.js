import { NextResponse } from 'next/server';
import { buscarBancos } from '../../../../lib/admin/banco.js';

// RUTA TEMPORAL: nombres de Cajamar en la red de Enable Banking (solo lectura; se elimina después).
const CLAVE = '8c613a9bc09534b715435b33';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  if (new URL(request.url).searchParams.get('clave') !== CLAVE) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  try { return NextResponse.json({ cajamar: await buscarBancos('cajamar'), banco_nombre_env: process.env.BANCO_NOMBRE || null }); }
  catch (e) { return NextResponse.json({ error: String(e.response?.status || e.message) }); }
}
