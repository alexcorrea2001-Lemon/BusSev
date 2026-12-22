// Paradas en vivo del mapa de una línea (TUSSAM las cambia con los desvíos):
//  1) backend.recorridoVivo: lee la respuesta, avisa de nuevas/quitadas y NO se fía de respuestas raras o caídas
//  2) getShape: con paradas en vivo (aunque haya las mismas que guardadas) cada parada se coloca cerca de su sitio
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict';
const R = process.argv[2];
const leer = (f) => fs.readFileSync(R + f, 'utf8');
const cargar = (f, ctx) => { vm.runInNewContext(leer(f), ctx); return ctx; };
const D = cargar('www/data.js', { window: {} }).window.BUSSEV_DATA;
const REC = cargar('www/recorridos.js', { window: {} }).window.BUSSEV_RECORRIDOS;
const P = new Map(D.paradas.map((p) => [p.codigo, p]));
const guardadas = (s) => Object.values(D.recorridos).filter((x) => String(x[1]) === '10' && x[2] === s).sort((a, b) => a[3] - b[3]).map((x) => x[0]);
const nuevas1 = (() => { const l = guardadas(1); const i = l.indexOf('1087'); l.splice(i, 4, '76', '778', '831', '782'); return l; })();   // mismo nº, otras paradas
assert.equal(nuevas1.length, guardadas(1).length);

// ---------- 1) backend ----------
const store = {}; let modo = 'ok';
const nodo = (c) => { const p = P.get(c); return { codigo: c, posicion: { latitudE6: Math.round(p.latitud * 1e6), longitudE6: Math.round(p.longitud * 1e6) }, descripcion: { texto: p.nombre } }; };
const fetchSim = async (url) => {
  const ok = (j) => ({ ok: true, status: 200, json: async () => j });
  if (/token|auth/.test(url)) return ok({ access_token: 'x', expires_in: 300 });
  if (/\/lineas\?/.test(url)) return ok({ result: { lineasDisponibles: [{ linea: 10, labelLinea: '10' }] } });
  if (modo === 'caido') return { ok: false, status: 500, json: async () => null };
  const s = Number(/sentido=(\d)/.exec(url)[1]);
  if (modo === 'raro') return ok({ result: [{ cosa: 1 }] });
  if (modo === 'otra') return ok({ result: ['963', '656', '23'].map(nodo) });   // no se parece a lo guardado
  if (modo === 'alreves') return ok({ result: guardadas(s === 1 ? 2 : 1).map(nodo) });   // TUSSAM numera los sentidos al revés (A1)
  if (modo === 'mezcla') return ok({ result: guardadas(2).map(nodo) });   // el mismo sentido en los dos: no cuadra
  return ok({ result: (s === 1 ? nuevas1 : guardadas(2)).map(nodo) });
};
const win = { BUSSEV_DATA: D, BUSSEV_TUSSAM: { clientId: 'a', clientSecret: 'b', user: 'u', pass: 'p' }, fetch: fetchSim, navigator: {} };
const ls = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; }, key: (i) => Object.keys(store)[i] ?? null, get length() { return Object.keys(store).length; } };
win.localStorage = ls; win.document = { addEventListener() {}, visibilityState: 'visible' };
const ctx = { window: win, self: win, localStorage: ls, fetch: fetchSim, console, setTimeout, clearTimeout, URL, URLSearchParams, AbortController, Date, Math, JSON, Promise, document: win.document, navigator: {}, crypto: { randomUUID: () => 'u-u-i-d' } };
vm.runInNewContext(leer('www/backend.js'), ctx);
const B = win.BusSevBackend;
assert.equal(typeof B.recorridoVivo, 'function');

let r = await B.recorridoVivo('10');
assert.ok(r && r[1] && r[2], 'con respuesta buena devuelve los dos sentidos');
assert.equal(r[1].map((p) => p.codigo).join(','), nuevas1.join(','), 'sentido 1: las paradas de TUSSAM, en su orden');
assert.ok(r[1].some((p) => p.codigo === '778'), 'sale la parada nueva de Becerril');
assert.match(B.diagVivo, /nuevas: 76 .*778 .*831 .*782/, 'el diagnóstico dice cuáles son nuevas');
assert.match(B.diagVivo, /ya no están: 1087, 77, 220, 1092/, 'y cuáles ya no están');
assert.match(B.diagVivo, /sentido 2: TUSSAM \d+ paradas, guardadas \d+; iguales/, 'el sentido sin cambios dice "iguales"');

// ---------- 1b) se aplica a TODA la app (líneas de cada parada, recorrido de la línea) ----------
const lineasDe = async (cod) => (await B.get(`/paradas/${cod}/lineas`)).map(String);
assert.ok((await lineasDe('778')).includes('10'), 'la parada nueva 778 ya lista la línea 10');
assert.ok(!(await lineasDe('1087')).includes('10'), 'la parada 1087 (quitada por el desvío) ya no lista la línea 10');
const ruta = await B.get('/lineas/10/paradas');
assert.equal(ruta.filter((p) => p.sentido === 1).sort((a, b) => a.orden - b.orden).map((p) => p.codigo).join(','), nuevas1.join(','), 'el recorrido de la línea es el actual');
assert.ok(ruta.filter((p) => p.sentido === 1).every((p) => p.vivo), 'marcadas como en vivo (para colocarlas sobre el trazado)');
// al arrancar la app otra vez, lo pedido hace menos de 6 h se aplica sin hacer ninguna petición
{
  let llamadas = 0;
  const w2 = { BUSSEV_DATA: D, BUSSEV_TUSSAM: win.BUSSEV_TUSSAM, fetch: async () => { llamadas++; throw new Error('sin red'); }, navigator: {}, localStorage: ls, document: win.document };
  vm.runInNewContext(leer('www/backend.js'), { ...ctx, window: w2, self: w2, fetch: w2.fetch });
  assert.ok((await w2.BusSevBackend.get('/paradas/778/lineas')).map(String).includes('10'), 'tras reiniciar sigue puesta al día');
  assert.equal(llamadas, 0, 'sin peticiones al arrancar');
}

// TUSSAM da los sentidos cruzados (A1 nocturno, diciembre de 2026): se les da la vuelta, no se mezclan
for (const k of Object.keys(store)) delete store[k];
modo = 'alreves'; r = await B.recorridoVivo('10');
assert.ok(r, 'sentidos al revés: se usan, dados la vuelta');
assert.equal(r[1].map((p) => p.codigo).join(','), guardadas(1).join(','), 'el sentido 1 es el sentido 1 guardado');
assert.equal(r[2].map((p) => p.codigo).join(','), guardadas(2).join(','));
assert.ok(r[1].every((p) => p.sentido === 1) && r[2].every((p) => p.sentido === 2));
assert.match(B.diagVivo, /al revés/);
assert.equal((await B.get('/lineas/10/paradas')).filter((p) => p.sentido === 1).sort((a, b) => a.orden - b.orden).map((p) => p.codigo).join(','), guardadas(1).join(','), 'y así se aplica a la app');

for (const m of ['caido', 'raro', 'otra', 'mezcla']) {
  for (const k of Object.keys(store)) delete store[k];
  modo = m; r = await B.recorridoVivo('10');
  assert.equal(r, null, `respuesta "${m}": no se usa (la app se queda con lo guardado)`);
}
assert.match(B.diagVivo, /Línea 10/, 'aun así se apunta qué pasó');

// ---------- 2) colocación sobre el trazado ----------
const src = leer('www/app.js');
const i0 = src.indexOf('function getShape(');
assert.ok(i0 > 0, 'no está getShape en app.js');
let d = 0, j = src.indexOf('{', i0);
for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) { j = k + 1; break; } }
const cx = { window: { BUSSEV_RECORRIDOS: REC, BUSSEV_DATA: D }, navigator: { onLine: false }, cache: { shapes: new Map() }, haversine: (a, b) => Math.hypot((a[0] - b[0]) * 111000, (a[1] - b[1]) * 88700) };
// getShape y lo que usa para los desvíos (desde «const OSRM_URL»)
const i1 = src.indexOf('const OSRM_URL');
assert.ok(i1 > 0 && i1 < i0, 'no está el bloque de desvíos antes de getShape');
vm.runInNewContext(src.slice(i1, j) + '\nthis.getShape = getShape;', cx);
const dist = (stops, vivo) => {
  const sh = cx.getShape('10', 1, stops, vivo);
  return stops.map((s, k) => cx.haversine([s.latitud, s.longitud], sh.pts[sh.idx[k]]));
};
const mk = (cods) => cods.map((c) => ({ codigo: c, latitud: P.get(c).latitud, longitud: P.get(c).longitud }));
const dv = dist(mk(nuevas1), true);
assert.ok(Math.max(...dv) < 120, `con paradas en vivo todas quedan sobre el trazado (peor ${Math.round(Math.max(...dv))} m)`);
const i778 = nuevas1.indexOf('778');
assert.ok(dv[i778] < 60, `la parada nueva de Becerril queda sobre la línea (${Math.round(dv[i778])} m)`);
// las paradas ya puestas al día en toda la app (marcadas "vivo") también se colocan bien sin que el mapa lo pida
{
  cx.cache.shapes.clear();
  const sts = ruta.filter((p) => p.sentido === 1).sort((x, y) => x.orden - y.orden);
  const dm = dist(sts, false);
  assert.ok(Math.max(...dm) < 120, `paradas "vivo" sin pedirlo: sobre el trazado (peor ${Math.round(Math.max(...dm))} m)`);
}
// (las guardadas, pasadas como si fueran en vivo, también deben colocarse bien: no dependen de las posiciones guardadas)
cx.cache.shapes.clear();
const dg = dist(mk(guardadas(1)).filter((s) => s.latitud), true);
assert.ok(dg.length > 10);
// 3) línea acortada: si TUSSAM ya no pasa por las primeras paradas, el dibujo no deja la cola vieja (pasó en la 01 con San Lázaro; aquí con la 27, que no depende de obras)
{
  const l1 = Object.values(D.recorridos).filter((x) => x[1] === '27' && x[2] === 1).sort((x, y) => x[3] - y[3]).map((x) => x[0]);
  const cortas = mk(l1.slice(4));   // sin las 4 primeras
  const largo = (sh) => sh.cum[sh.cum.length - 1];
  cx.cache.shapes.clear();
  const completa = cx.getShape('27', 1, mk(l1), false), recortada = cx.getShape('27', 1, cortas, true);
  assert.ok(largo(recortada) < largo(completa) - 500, `la línea acortada no dibuja la cola vieja (${Math.round(largo(completa))} → ${Math.round(largo(recortada))} m)`);
  const p0 = recortada.pts[recortada.idx[0]], s0 = cortas[0];
  assert.ok(cx.haversine([s0.latitud, s0.longitud], p0) < 150 && recortada.idx[0] === 0, 'empieza en la primera parada actual');
  assert.equal(recortada.idx.length, cortas.length);
  // sin cambios en los extremos no se corta nada
  cx.cache.shapes.clear();
  const igual = cx.getShape('27', 1, mk(l1), true);
  assert.ok(Math.abs(largo(igual) - largo(completa)) < 200, 'con las mismas paradas el dibujo no se recorta');
}
console.log('paradas en vivo OK');
