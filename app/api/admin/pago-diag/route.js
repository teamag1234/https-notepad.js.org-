import { NextResponse } from 'next/server';
import axios from 'axios';

// RUTA TEMPORAL: los que se terminan de «DIRECTOS AL APTIS TUTORIZADO» en la pasada 66 (solo lectura; se elimina después).
const CLAVE = '114bb9b3f39c810dfd31d414';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

export async function GET(request) {
  if (new URL(request.url).searchParams.get('clave') !== CLAVE) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const base = String(process.env.AULA_URL || 'https://aula.agacademy.es').replace(/\/$/, '');
  const H = { Authorization: `Bearer ${String(process.env.AULA_API_TOKEN).trim()}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' };
  const { data } = await axios.post(`${base}/api/mcp`, { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'kajabi_vista_previa', arguments: { pasada: '66', solo: 'todo' } } }, { headers: H, timeout: 100000 });
  const t = data?.result?.content?.[0]?.text; let v; try { v = JSON.parse(t); } catch { return NextResponse.json({ texto: t }); }
  const d = v.data || v;
  const all = d.cambios || [];
  const tut = all.filter((g) => /TUTORIZADO.*TRANSFERENCIA/i.test(g.oferta_kajabi) && g.accion === 'end');
  const otros = (email) => all.filter((g) => g.email === email && !/TUTORIZADO.*TRANSFERENCIA/i.test(g.oferta_kajabi) && g.accion !== 'end').map((g) => ({ oferta: g.oferta_kajabi, accion: g.accion, fin: g.fin_despues }));
  return NextResponse.json({ pasada: d.pasada, total_cambios: d.total_cambios, n: tut.length, lista: tut.map((g) => ({ email: g.email, nombre: g.nombre, compra: g.compra, fin_antes: g.fin_antes, motivo: g.motivo, otros: otros(g.email) })), acortan: all.filter((g) => g.accion === 'change' && g.tipo === 'shorten').map((g) => ({ email: g.email, oferta: g.oferta_kajabi, antes: g.fin_antes, despues: g.fin_despues })) });
}
