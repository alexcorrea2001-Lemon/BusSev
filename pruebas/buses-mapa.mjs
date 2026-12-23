// Autobuses en directo: se simulan autobuses en un punto conocido de cada línea, se calcula lo que diría TUSSAM
// (metros que faltan hasta cada parada) y se comprueba que la app los dibuja donde están de verdad.
import assert from 'node:assert/strict';
import { arrancar } from './humo.mjs';
const a = await arrancar({ ls: { 'bussev.settings': { avisarVersion: false } } });
const ev = (c) => a.w.eval(c);
const conDestino = async (destino) => JSON.parse(await ev(`(async () => {
  await getLineas();
  let sem = 7; const azar = () => (sem = (sem * 16807) % 2147483647) / 2147483647;
  const r = { n: 0, bien: 0, fuera: 0, peor: 0, casos: [] };
  for (const l of BUSSEV_DATA.lineas) {
    const ruta = await getRuta(l.numero).catch(() => null);
    const ss = Object.keys(ruta || {}).map(Number).filter((s) => ruta[s].length > 1);
    if (!ss.length) continue;
    const sh = Object.fromEntries(ss.map((s) => [s, getShape(l.numero, s, ruta[s])]));
    const largo = (s) => sh[s].cum[sh[s].cum.length - 1], otro = (s) => ss.find((x) => x !== s) ?? s;
    const punto = (s, d) => { const c = sh[s].cum, p = sh[s].pts; let i = 0; while (i < c.length - 2 && c[i + 1] < d) i++; const f = (d - c[i]) / ((c[i + 1] - c[i]) || 1); return [p[i][0] + (p[i + 1][0] - p[i][0]) * f, p[i][1] + (p[i + 1][1] - p[i][1]) * f]; };
    for (const s of ss) for (const k of [0, Math.floor(ruta[s].length / 2), ruta[s].length - 1]) {
      const cod = ruta[s][k].codigo, hasta = sh[s].cum[sh[s].idx[k]];
      const dos = ss.filter((x) => ruta[x].some((p) => p.codigo === cod)).length > 1;
      for (const sb of ss) {
        const d = largo(sb) * (0.05 + azar() * 0.85);
        const metros = sb === s && d <= hasta ? hasta - d : sb === s ? (largo(s) - d) + (ss.length > 1 ? largo(otro(s)) : 0) + hasta : largo(sb) - d + hasta;
        if (sb === s && d > hasta && ss.length > 1) continue;   // una vuelta entera por detrás: TUSSAM no llega tan lejos
        const [b] = await estimateBuses(cod, [{ linea: l.numero, destino: ${JSON.stringify(destino)} ?? ruta[s][ruta[s].length - 1].nombre, tiempo_minutos: 5, distancia_metros: metros, vehiculo: 1, sentido: dos ? null : s }]);
        r.n++;
        if (!b) { r.fuera++; r.casos.push([l.numero, s, k, sb, 'no sale', dos]); continue; }
        const e = haversine(b.pos, punto(sb, d));
        if (e < 150) r.bien++; else r.casos.push([l.numero, s, k, sb, Math.round(e)]);
        r.peor = Math.max(r.peor, e);
      }
    }
  }
  return JSON.stringify(r);
})()`));
for (const [que, dest] of [['con destino', null], ['sin saber el destino', '']]) {
  const r = await conDestino(dest);
  assert.ok(r.n > 300, `${que}: se han probado bastantes (${r.n})`);
  assert.ok((r.bien) / r.n >= 0.98, `${que}: bien puestos ${r.bien} de ${r.n}, sin dibujar ${r.fuera}. ${JSON.stringify(r.casos.slice(0, 8))}`);
}
// Ningún autobús sale «perdido»: en todas las paradas de todas las líneas cae encima de una línea pintada, y el camino
// (discontinuo + normal) va seguido desde él hasta la parada. (Caso real: línea 02 a 1,7 km de Monasterio de la Cartuja)
const p = JSON.parse(await ev(`(async () => {
  const assertRec = !!window.BUSSEV_RECORRIDOS;
  const r = { rec: assertRec, n: 0, previos: 0, mal: [] };
  for (const l of BUSSEV_DATA.lineas) {
    const ruta = await getRuta(l.numero).catch(() => null);
    for (const s of Object.keys(ruta || {}).map(Number)) for (let k = 0; k < ruta[s].length; k += 4) for (const metros of [300, 1700, 4200, 9000]) {
      const buses = await estimateBuses(ruta[s][k].codigo, [{ linea: l.numero, destino: '', tiempo_minutos: 9, distancia_metros: metros, vehiculo: 1, sentido: s }]);
      if (!buses.length) continue;
      const src = {}; drawApproaching({ source: (id, g) => { src[id] = g.features.map((f) => f.geometry.coordinates.map(([x, y]) => [y, x])); } }, { sync() {} }, buses);
      const b = buses[0], lin = [...(src['bs-previo'] || []), ...(src['bs-paths'] || [])];
      if (metros === 300 && !lin.length) continue;   // ya en la parada
      r.n++; if (b.previo) r.previos++;
      const todo = lin.flat(), fin = b.shape.pts[b.shape.idx[b.k]];
      const seguido = lin.every((x, i) => !i || haversine(lin[i - 1][lin[i - 1].length - 1], x[0]) < 60);
      if (!todo.length ? b.dist > 400 && haversine(b.pos, fin) > 20 : distAPolilinea(b.pos, lin[0]) > 5 || haversine(todo[todo.length - 1], fin) > 60 || !seguido) r.mal.push([l.numero, s, k, metros, !!b.previo]);
    }
  }
  const [c] = await estimateBuses('718', [{ linea: '02', destino: 'HELIOPOLIS', tiempo_minutos: 9, distancia_metros: 1700, vehiculo: 1, sentido: null }]);
  r.caso = [!!c?.previo, c?.path.length > 5];
  // sin datos nuevos no pasa de la cabecera (allí suele esperar)
  const it = { d: 13790, st: { shape: c.shape, k: c.k, parada: c.shape.cum[c.shape.idx[c.k]], base: c.shape.inicio - 40, t0: Date.now() - 60000, v: 8 }, mk: { setLngLat() {}, getElement: () => document.body } };
  MarkerSet.prototype.colocar.call({ deslizar() {}, face() {} }, it, false);
  r.tope = Math.abs(it.d - c.shape.inicio) < 1;
  return JSON.stringify(r);
})()`));
assert.ok(p.rec, 'con el trazado por calles');
assert.ok(p.n > 1000 && p.previos > 50, `probados ${p.n}, ${p.previos} en el otro sentido`);
assert.deepEqual(p.mal, [], `fuera de la línea: ${p.mal.length}`);
assert.deepEqual(p.caso, [true, true]); assert.ok(p.tope, 'se para en la cabecera');
// «Más de 30 min»: TUSSAM manda -1800 y no se enseña un minuto inventado
assert.match(ev(`minutesHTML(31, false, true)`), /\+30/);
assert.equal(ev(`minTxt({ tiempo_minutos: 31, mas30: true })`), '+30');
assert.equal(ev(`minTxt({ tiempo_minutos: 7 })`), 7);
// La recarga por datos nuevos, nunca a la vista (se veía como un parpadeo negro)
const src = ev('datosNet.aplicarSiToca.toString()');
assert.match(src, /visibilityState !== 'hidden'/);
console.log('buses-mapa: bien');
process.exit(0);
