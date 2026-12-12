import axios from 'axios';

// RUTA TEMPORAL (solo lectura): compras de Kajabi de unas páginas, resumidas por oferta (sin datos personales).
const API = 'https://api.kajabi.com';
export async function kajabiCompras({ desde = 1, hasta = 20 }) {
  const { data: tk } = await axios.post(`${API}/v1/oauth/token`, new URLSearchParams({ grant_type: 'client_credentials', client_id: process.env.KAJABI_CLIENT_ID, client_secret: process.env.KAJABI_CLIENT_SECRET }), { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
  const h = { Authorization: `Bearer ${tk.access_token}`, Accept: 'application/vnd.api+json' };
  let site = process.env.KAJABI_SITE_ID;
  if (!site) { const { data } = await axios.get(`${API}/v1/sites`, { headers: h }); site = ((data.data || []).find((s) => /AG\s*ACADEMY/i.test(s.attributes?.title || '')) || data.data[0]).id; }
  const porOferta = {};
  const paginas = [];
  let muestra = null;
  for (let p = desde; p <= hasta; p++) {
    let data;
    try { ({ data } = await axios.get(`${API}/v1/purchases`, { params: { 'filter[site_id]': site, 'page[number]': p, 'page[size]': 100 }, headers: h, timeout: 30000 })); }
    catch (e) { paginas.push({ p, error: e.response?.status }); continue; }
    const rows = data.data || [];
    if (!muestra && rows[0]) muestra = { attrs: Object.keys(rows[0].attributes || {}), rels: Object.keys(rows[0].relationships || {}) };
    let min = null, max = null;
    for (const r of rows) {
      const a = r.attributes || {};
      const of = r.relationships?.offer?.data?.id || 'sin';
      const c = r.relationships?.customer?.data?.id || '';
      const f = a.created_at || '';
      if (!min || f < min) min = f; if (!max || f > max) max = f;
      const o = (porOferta[of] ||= { n: 0, activas: 0, ult12m: 0, ult12mActivas: 0, clientes12m: new Set(), ultima: '' });
      o.n++;
      const activa = !a.deactivated_at && a.deactivated_at !== undefined ? true : !a.deactivated_at;
      if (activa) o.activas++;
      if (f >= '2025-12-12') { o.ult12m++; if (activa) { o.ult12mActivas++; o.clientes12m.add(c); } }
      if (f > o.ultima) o.ultima = f;
    }
    paginas.push({ p, n: rows.length, min, max });
    if (rows.length < 100) break;
  }
  for (const k of Object.keys(porOferta)) porOferta[k].clientes12m = porOferta[k].clientes12m.size;
  return { paginas, muestra, porOferta };
}
