import { NextResponse } from 'next/server';
import { q } from '../../../../lib/admin/db.js';
import { api } from '../../../../lib/admin/banco.js';

// RUTA TEMPORAL de diagnóstico (se elimina después): qué devuelve el banco.
const CLAVE = 'deb50a934eff5c99632b6ff8';

export async function GET(request) {
  if (new URL(request.url).searchParams.get('clave') !== CLAVE) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const cuentas = await q(`SELECT uid, nombre, session_id, valida_hasta, ultima_sync FROM banco_cuentas`);
  const ultimos = await q(`SELECT to_char(fecha,'YYYY-MM-DD') f, tipo, importe::float i, left(concepto,60) c FROM movimientos WHERE fuente='BANCO' ORDER BY fecha DESC, id DESC LIMIT 5`);
  const porDia = await q(`SELECT to_char(fecha,'YYYY-MM-DD') f, count(*)::int n, to_char(min(creado_el),'YYYY-MM-DD HH24:MI') alta FROM movimientos WHERE fuente='BANCO' AND fecha >= '2026-11-10' GROUP BY 1 ORDER BY 1`);
  const res = [];
  for (const c of cuentas) {
    try {
      const { data } = await api().get(`/accounts/${c.uid}/transactions`, { params: { date_from: '2026-11-10' } });
      const txs = data.transactions || [];
      res.push({ uid: c.uid, total: txs.length, continuation: !!data.continuation_key,
        estados: txs.reduce((a, t) => { a[t.status || 'sin'] = (a[t.status || 'sin'] || 0) + 1; return a; }, {}),
        muestra: txs.slice(0, 4).map((t) => ({ s: t.status, b: t.booking_date, v: t.value_date, a: t.transaction_amount, ref: t.entry_reference })) });
    } catch (e) {
      res.push({ uid: c.uid, error: e.response?.data || e.message });
    }
  }
  return NextResponse.json({ porDia });
}
