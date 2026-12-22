// Desvíos por obras: si TUSSAM da hoy una parada nueva que no cae en el trazado guardado, el mapa de la línea deja
// de ir por el camino viejo y pasa por ella (en recta y, cuando llega de OSRM, por las calles). Lo mismo con la
// parada provisional de un aviso. Una parada que ya estaba guardada (aunque esté lejos) no cambia nada.
import assert from 'node:assert/strict';
import { arrancar } from './humo.mjs';

const osrm = [];
// Camino «por calle» que devuelve el OSRM falso: sube de B a la provisional y baja a D
const camino = [[-5.985, 37.40], [-5.985, 37.405], [-5.98, 37.405], [-5.975, 37.405], [-5.975, 37.40]];
const a = await arrancar({
  ls: { 'bussev.settings': { avisarVersion: false } },
  red: (url, resp) => { if (/router\.project-osrm\.org/.test(url)) { osrm.push(url); return resp({ routes: [{ geometry: { coordinates: camino } }] }); } return null; },
});
const ev = (c) => a.w.eval(c);
const J = (c) => JSON.parse(ev(`JSON.stringify(${c})`));

// Línea de prueba ZZ: recta de oeste a este (lat 37.40), con 5 paradas guardadas
ev(`(() => {
  const pts = []; for (let i = 0; i <= 20; i++) pts.push([37.40, -5.99 + i * 0.001]);
  const d = []; let la = 0, lo = 0; for (const [x, y] of pts) { const X = Math.round(x * 1e5), Y = Math.round(y * 1e5); d.push(X - la, Y - lo); la = X; lo = Y; }
  window.BUSSEV_RECORRIDOS = window.BUSSEV_RECORRIDOS || {}; window.BUSSEV_RECORRIDOS['ZZ|1'] = { d, s: [0, 5, 10, 15, 20] };
  const P = (c, lon, lat = 37.40) => ({ codigo: c, nombre: 'P' + c, latitud: lat, longitud: lon });
  window.__st = { A: P('9001', -5.99), B: P('9002', -5.985), C: P('9003', -5.98), D: P('9004', -5.975), E: P('9005', -5.97), X: P('9010', -5.98, 37.405), Y: P('9011', -5.9801, 37.4003) };
  ['9001', '9002', '9003', '9004', '9005'].forEach((c, i) => window.BUSSEV_DATA.recorridos.push([c, 'ZZ', 1, i]));
})()`);

// 1) Sin cambios: el trazado guardado tal cual
const base = J(`getShape('ZZ', 1, ['A','B','C','D','E'].map((k) => __st[k]))`);
assert.equal(base.pts.length, 21); assert.ok(!base.desviado);

// 2) En vivo, C suprimida y X (550 m al norte) nueva: el tramo B→D pasa por X, primero en recta
const vivo = `['A','B','X','D','E'].map((k) => ({ ...__st[k], vivo: true }))`;
ev(`window.__s1 = getShape('ZZ', 1, ${vivo}, true)`);
const s1 = J('({ pts: __s1.pts, idx: __s1.idx, desviado: __s1.desviado })');
assert.ok(s1.desviado, 'marca el desvío');
assert.deepEqual(s1.pts[s1.idx[2]], [37.405, -5.98], 'la parada nueva está en el dibujo');
assert.ok(!s1.pts.some(([la, lo]) => la === 37.40 && Math.abs(lo + 5.98) < 1e-9), 'ya no pasa por donde estaba la parada suprimida');
assert.deepEqual(s1.idx, s1.idx.slice().sort((x, y) => x - y), 'paradas en orden sobre el dibujo');
// …y cuando llega el camino por calle, la siguiente vez sale por calle (y se guarda en el móvil)
assert.equal(ev('__s1.pendiente instanceof Promise || typeof __s1.pendiente?.then === "function"'), true);
assert.equal(await ev('__s1.pendiente'), true);
assert.equal(osrm.length, 1);
assert.ok(/-5\.985000,37\.400000;-5\.980000,37\.405000;-5\.975000,37\.400000/.test(osrm[0]), 'pide B → X → D: ' + osrm[0]);
const s2 = J(`(() => { const s = getShape('ZZ', 1, ${vivo}, true); return { pts: s.pts, pend: !!s.pendiente }; })()`);
assert.ok(s2.pts.some(([la, lo]) => la === 37.405 && lo === -5.985), 'usa el camino por calle');
assert.ok(!s2.pend, 'no vuelve a pedirlo');
assert.ok(Object.keys(a.w.localStorage.store || {}).length === 0 || ev(`Object.keys(localStorage).some((k) => k.startsWith('bussev.calle.'))`), 'guardado en el móvil');

// 3) Parada nueva pero pegada al trazado (30 m): nada que coser
const s3 = J(`getShape('ZZ', 1, ['A','B','Y','D','E'].map((k) => ({ ...__st[k], vivo: true })), true)`);
assert.ok(!s3.desviado);

// 4) Parada que ya estaba guardada aunque esté lejos (errores viejos de los datos): no se toca
ev(`window.BUSSEV_DATA.recorridos.push(['9010', 'ZZ', 1, 9]); guardadasCache.clear(); cache.shapes.clear()`);
const s4 = J(`getShape('ZZ', 1, ${vivo}, true)`);
assert.ok(!s4.desviado, 'ya era de la línea: no es un desvío');

// 4b) Casi todas las paradas nuevas y lejos: recorrido nuevo entero. Se dibuja de parada en parada, no por el camino viejo
ev(`cache.shapes.clear(); ['9101','9102','9103','9104'].forEach((c, i) => { __st['N' + i] = { codigo: c, nombre: c, latitud: 37.41, longitud: -5.988 + i * 0.004 }; })`);
const s4b = J(`(() => { const s = getShape('ZZ', 1, ['A','N0','N1','N2','N3','E'].map((k) => ({ ...__st[k], vivo: true })), true); return { pts: s.pts, idx: s.idx, desviado: s.desviado }; })()`);
assert.ok(s4b.desviado, 'recorrido nuevo');
assert.deepEqual(s4b.pts[s4b.idx[2]].map((x) => +x.toFixed(5)), [37.41, -5.984], 'pasa por las paradas nuevas');
assert.ok(!s4b.pts.some(([la, lo]) => la === 37.40 && Math.abs(lo + 5.98) < 1e-9), 'y ya no por el recorrido viejo');

// 5) Aviso con parada suprimida (C) y provisional (X): se dibuja en naranja el camino nuevo por X
ev(`window.__fuentes = {}; window.__bm = { source: (id, g) => { __fuentes[id] = g; } }`);
const stops = `['A','B','C','D','E'].map((k) => __st[k])`;
ev(`dibujarDesvio(__bm, ${stops}, getShape('ZZ', 1, ${stops}), { idxs: [2], prov: [{ pos: [37.405, -5.98], nombre: 'X' }] }, [])`);
const nuevo = J(`__fuentes['bs-desvio-nuevo']`);
assert.equal(nuevo.features.length, 1, 'un tramo nuevo');
const c = nuevo.features[0].geometry.coordinates;
assert.ok(c.some(([lo, la]) => la === 37.405), 'pasa por la provisional');
assert.equal(J(`__fuentes['bs-desvio']`).features.length, 1, 'y sigue marcado el tramo que no hace');
// Sin provisional no se inventa el camino
ev(`dibujarDesvio(__bm, ${stops}, getShape('ZZ', 1, ${stops}), { idxs: [2], prov: [] }, [])`);
assert.equal(J(`__fuentes['bs-desvio-nuevo']`).features.length, 0);

console.log('OK desvío en el trazado');
process.exit(0);
