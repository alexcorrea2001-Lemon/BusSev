// Aplica scripts/correcciones_lineas.json a www/data.js (y quita de www/horarios.js los horarios por parada de esas
// líneas, que ya no valen). Ver el motivo en el propio JSON. Se puede ejecutar las veces que haga falta: si las paradas
// ya son las de la corrección, o si el GTFS ya encaja con el trazado oficial nuevo, no toca nada.
//   node scripts/correcciones_lineas.mjs [data.js] [horarios.js] [lineas.json] [correcciones.json]
import fs from 'node:fs';
import vm from 'node:vm';

const ROOT = new URL('..', import.meta.url).pathname;
const [F_DATA = `${ROOT}www/data.js`, F_HOR = `${ROOT}www/horarios.js`, F_GJ = `${ROOT}geojson/lineas.json`, F_COR = `${ROOT}scripts/correcciones_lineas.json`] = process.argv.slice(2);

const rad = Math.PI / 180;
/* Distancia (m) de un punto [lat, lon] a una polilínea [[lat, lon], …] */
export function distAPolilinea(p, pts) {
  let mn = Infinity;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], kx = 111320 * Math.cos(a[0] * rad), ky = 110540;
    const bx = (b[1] - a[1]) * kx, by = (b[0] - a[0]) * ky, px = (p[1] - a[1]) * kx, py = (p[0] - a[0]) * ky;
    const L2 = bx * bx + by * by, t = L2 ? Math.max(0, Math.min(1, (px * bx + py * by) / L2)) : 0;
    mn = Math.min(mn, Math.hypot(px - t * bx, py - t * by));
  }
  return mn;
}
const mediana = (v) => { const o = v.slice().sort((a, b) => a - b); return o.length ? o[o.length >> 1] : Infinity; };

/* Trazados oficiales de una línea (todas las variantes), como listas de [lat, lon] */
export function trazadosOficiales(gj, numero) {
  const norm = (r) => String(r ?? '').trim().replace(/^0+(?=.)/, '');
  const out = [];
  for (const f of gj?.features || []) {
    if (norm(f.properties?.LabelLinea) !== norm(numero) || !f.geometry) continue;
    const cs = f.geometry.type === 'LineString' ? f.geometry.coordinates : f.geometry.type === 'MultiLineString' ? f.geometry.coordinates.flat() : [];
    if (cs.length > 1) out.push(cs.map(([lon, lat]) => [lat, lon]));
  }
  return out;
}

/* ¿Encajan estas paradas con el trazado oficial (en alguna de sus variantes)? Mediana de la distancia ≤ maxM */
export function encajan(paradas, trazados, maxM = 40) {
  if (!paradas.length || !trazados.length) return false;
  return trazados.some((pts) => mediana(paradas.map((p) => distAPolilinea([p.latitud, p.longitud], pts))) <= maxM);
}

export function aplicar(D, gj, cor) {
  const cambios = [];
  const porCodigo = new Map(D.paradas.map((p) => [String(p.codigo), p]));
  for (const [numero, c] of Object.entries(cor)) {
    if (numero.startsWith('_') || !c?.paradas) continue;
    const actuales = {};
    for (const r of D.recorridos.filter((x) => String(x[1]) === numero).sort((a, b) => a[2] - b[2] || a[3] - b[3])) (actuales[r[2]] ??= []).push(String(r[0]));
    const iguales = Object.keys(c.paradas).every((s) => (actuales[s] || []).join() === c.paradas[s].join());
    if (iguales) { cambios.push(`${numero}: ya estaba aplicada.`); continue; }
    const tr = trazadosOficiales(gj, numero);
    const act = Object.values(actuales).flat().map((k) => porCodigo.get(k)).filter(Boolean);
    if (encajan(act, tr)) { cambios.push(`${numero}: el GTFS ya encaja con el trazado oficial; no hace falta la corrección.`); continue; }
    if (!encajan(Object.values(c.paradas).flat().map((k) => porCodigo.get(k)).filter(Boolean), tr, 60)) { cambios.push(`${numero}: las paradas de la corrección tampoco encajan con el trazado oficial; no se aplica.`); continue; }
    const falta = Object.values(c.paradas).flat().filter((k) => !porCodigo.has(k));
    if (falta.length) { cambios.push(`${numero}: faltan paradas en los datos (${falta.join(', ')}); no se aplica.`); continue; }
    D.recorridos = D.recorridos.filter((r) => String(r[1]) !== numero);
    for (const [s, cods] of Object.entries(c.paradas)) cods.forEach((k, i) => D.recorridos.push([k, numero, Number(s), i]));
    const l = D.lineas.find((x) => String(x.numero) === numero);
    if (l && c.nombre) l.nombre = c.nombre;
    cambios.push(`${numero}: recorrido corregido (${Object.entries(c.paradas).map(([s, v]) => `sentido ${s}: ${v.length} paradas`).join(', ')}).`);
  }
  return cambios;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const leerData = (f) => { const c = { window: {} }; vm.runInNewContext(fs.readFileSync(f, 'utf8'), c); return c.window.BUSSEV_DATA; };
  const cor = JSON.parse(fs.readFileSync(F_COR, 'utf8'));
  const gj = JSON.parse(fs.readFileSync(F_GJ, 'utf8'));
  const txt = fs.readFileSync(F_DATA, 'utf8'), D = leerData(F_DATA);
  const cambios = aplicar(D, gj, cor);
  cambios.forEach((c) => console.log('Correcciones de líneas:', c));
  if (cambios.some((c) => c.includes('recorrido corregido'))) {
    const cab = txt.slice(0, txt.indexOf('window.BUSSEV_DATA='));
    fs.writeFileSync(F_DATA, `${cab}window.BUSSEV_DATA=${JSON.stringify(D)};\n`);
    // Los horarios por parada de estas líneas eran del recorrido anterior: mejor ninguno que uno equivocado
    if (fs.existsSync(F_HOR)) {
      const t = fs.readFileSync(F_HOR, 'utf8'), i = t.indexOf('window.BUSSEV_HORARIOS=');
      const H = JSON.parse(t.slice(i + 'window.BUSSEV_HORARIOS='.length).replace(/;\s*$/, ''));
      for (const [numero, c] of Object.entries(cor)) {
        if (numero.startsWith('_') || !cambios.some((x) => x.startsWith(`${numero}: recorrido corregido`))) continue;
        for (const s of Object.keys(c.paradas)) delete H.l[`${numero}|${s}`];
      }
      fs.writeFileSync(F_HOR, `${t.slice(0, i)}window.BUSSEV_HORARIOS=${JSON.stringify(H)};\n`);
    }
  }
}
