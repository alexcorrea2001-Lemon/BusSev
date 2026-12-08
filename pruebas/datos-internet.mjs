// Datos por internet: scripts/publicar_datos.mjs (genera datos/*.json) y www/ota.js (la app los baja y usa)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import vm from 'node:vm'; import assert from 'node:assert/strict';
const R = process.argv[2];
const { publicar, leerGlobal, ARCHIVOS, FORMATO } = await import(R + 'scripts/publicar_datos.mjs');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'ota-'));

// ---------- 1) publicar_datos: JSON fiel, manifiesto estable ----------
fs.mkdirSync(`${TMP}/www`);
for (const [, f] of ARCHIVOS) if (fs.existsSync(R + 'www/' + f)) fs.copyFileSync(R + 'www/' + f, `${TMP}/www/${f}`);
let p1 = publicar(TMP, { ahora: '2026-12-08T04:00:00.000Z' });
assert.ok(p1.cambio && p1.manifiesto.formato === FORMATO && p1.manifiesto.generado === '2026-12-08T04:00:00.000Z');
for (const [n, f, v] of ARCHIVOS) {
  if (!fs.existsSync(`${TMP}/www/${f}`)) continue;
  const orig = leerGlobal(fs.readFileSync(`${TMP}/www/${f}`, 'utf8'), v);
  assert.equal(fs.readFileSync(`${TMP}/datos/${n}.json`, 'utf8'), JSON.stringify(orig), `${n}.json es fiel a ${f}`);
}
let p2 = publicar(TMP, { ahora: '2026-12-09T04:00:00.000Z' });
assert.ok(!p2.cambio && p2.manifiesto.generado === '2026-12-08T04:00:00.000Z', 'sin cambios en los datos, la fecha del manifiesto no cambia');
fs.writeFileSync(`${TMP}/www/metro.js`, fs.readFileSync(`${TMP}/www/metro.js`, 'utf8').replace(/"generado":"[^"]*"/, '"generado":"2030-01-01"'));
let p3 = publicar(TMP, { ahora: '2026-12-10T04:00:00.000Z' });
assert.ok(p3.cambio && p3.manifiesto.generado === '2026-12-10T04:00:00.000Z', 'si un dato cambia, el manifiesto cambia de fecha');
assert.notEqual(p3.manifiesto.archivos.metro.huella, p2.manifiesto.archivos.metro.huella);
assert.equal(p3.manifiesto.archivos.data.huella, p2.manifiesto.archivos.data.huella);

// ---------- 2) ota.js ----------
const D = leerGlobal(fs.readFileSync(R + 'www/data.js', 'utf8'), 'BUSSEV_DATA');
const man = JSON.parse(fs.readFileSync(`${TMP}/datos/manifest.json`, 'utf8'));
const ficheros = {}; for (const n of Object.keys(man.archivos)) ficheros[n] = fs.readFileSync(`${TMP}/datos/${n}.json`, 'utf8');
const src = fs.readFileSync(R + 'www/ota.js', 'utf8');

function app({ store = {}, version = { repo: 'u/r', datos: '2026-12-01T00:00:00.000Z' }, gh = { token: 'x'.repeat(30) }, red, cuota = false } = {}) {
  const ls = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { if (cuota && k.startsWith('bussev.ota.') && k !== 'bussev.ota.estado' && k !== 'bussev.ota.visto') throw new Error('QuotaExceededError'); store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
  const llamadas = [];
  const w = { BUSSEV_DATA: structuredClone(D), BUSSEV_VERSION: version, BUSSEV_GH: gh, crypto: globalThis.crypto, TextEncoder };
  const fetchSim = async (url, o = {}) => {
    llamadas.push(url);
    const ruta = /contents\/(.+?)\?ref=main/.exec(url)?.[1];
    if (red) { const r = red(ruta); if (r) return r; }
    const txt = ruta === 'datos/manifest.json' ? JSON.stringify(man) : ficheros[/datos\/(.+)\.json/.exec(ruta)?.[1]];
    if (txt == null) return { ok: false, status: 404, text: async () => '' };
    return { ok: true, status: 200, text: async () => txt };
  };
  const ctx = { window: w, localStorage: ls, fetch: fetchSim, AbortController, setTimeout, clearTimeout, JSON, Date, Math, Object, Array, Promise, Uint8Array, crypto: globalThis.crypto, TextEncoder };
  vm.runInNewContext(src, ctx);
  return { w, store, llamadas, ota: w.BUSSEV_OTA };
}
const ya = (extra = {}) => ({ 'bussev.ota.meta': JSON.stringify({ formato: FORMATO, generado: man.generado, archivos: man.archivos }), ...Object.fromEntries(Object.entries(ficheros).map(([n, t]) => ['bussev.ota.' + n, t])), ...extra });
const marca = (a) => a.w.BUSSEV_DATA.__ota;
const conMarca = (st) => ({ ...st, 'bussev.ota.data': JSON.stringify({ ...JSON.parse(ficheros.data), __ota: true }) });

// 2a) al arrancar
let a = app({ store: conMarca(ya()) });
assert.equal(marca(a), true, 'datos de internet más nuevos que los de la app: se usan');
assert.equal(a.ota.usando(), man.generado);
assert.ok(a.w.BUSSEV_RECORRIDOS && a.w.BUSSEV_HORARIOS && a.w.BUSSEV_METRO, 'el resto de archivos también ocupa su sitio');
a = app({ store: conMarca(ya()), version: { repo: 'u/r', datos: '2027-01-01T00:00:00.000Z' } });
assert.ok(!marca(a) && !a.w.BUSSEV_RECORRIDOS, 'la app ya trae datos más nuevos: se ignoran los guardados');
a = app({ store: conMarca(ya({ 'bussev.settings': JSON.stringify({ datosInternet: false }) })) });
assert.ok(!marca(a) && a.ota.usando() === '', 'apagado en Ajustes: no se usan');
a = app({ store: conMarca(ya({ 'bussev.ota.meta': JSON.stringify({ formato: 99, generado: man.generado, archivos: man.archivos }) })) });
assert.ok(!marca(a), 'formato que esta versión no entiende: se ignora');
{ const roto = JSON.parse(ficheros.data); roto.paradas = roto.paradas.slice(0, 10);
  a = app({ store: ya({ 'bussev.ota.data': JSON.stringify(roto) }) });
  assert.equal(a.w.BUSSEV_DATA.paradas.length, D.paradas.length, 'archivo recortado: se queda con los datos de la app'); }
a = app({ store: ya({ 'bussev.ota.data': '{no es json' }) });
assert.equal(a.w.BUSSEV_DATA.paradas.length, D.paradas.length, 'archivo corrupto: se queda con los datos de la app');

// 2b) bajar datos
a = app();
let r = await a.ota.actualizar();
assert.match(r, /Datos nuevos descargados/, r);
assert.equal(a.llamadas.length, 1 + Object.keys(man.archivos).length, 'baja el manifiesto y cada archivo');
assert.ok(a.llamadas.every((u) => u.startsWith('https://api.github.com/repos/u/r/contents/datos/')), 'solo habla con GitHub, en la carpeta datos');
assert.equal(a.store['bussev.ota.data'], ficheros.data);
assert.ok(a.ota.pendiente(), 'quedan pendientes de usar al abrir la app');
a.llamadas.length = 0;
assert.equal(await a.ota.actualizar(), null, 'no vuelve a mirar antes de 6 horas');
assert.equal(a.llamadas.length, 0);
r = await a.ota.actualizar({ forzar: true });
assert.match(r, /ya están al día/, r);
assert.equal(a.llamadas.length, 1, 'ya los tenía: solo mira el manifiesto');
{ const b = app({ store: ya() });   // lo guardado ya es lo último: no pasa nada pendiente
  assert.ok(!b.ota.pendiente()); }

// 2c) fallos: nunca se pierde lo que ya había
a = app({ red: (ruta) => (ruta === 'datos/manifest.json' ? { ok: false, status: 403, text: async () => '' } : null) });
assert.match(await a.ota.actualizar(), /No se han podido bajar los datos: GitHub respondió 403/);
assert.ok(!a.store['bussev.ota.meta'] && !a.ota.pendiente());
a = app({ red: (ruta) => (ruta === 'datos/horarios.json' ? { ok: true, status: 200, text: async () => ficheros.horarios.replace('a', 'b') } : null) });
assert.match(await a.ota.actualizar(), /la huella no cuadra/);
assert.ok(!a.store['bussev.ota.meta'], 'un archivo que no cuadra: no se guarda nada como válido');
{ const m2 = { ...man, formato: 2 };
  a = app({ red: (ruta) => (ruta === 'datos/manifest.json' ? { ok: true, status: 200, text: async () => JSON.stringify(m2) } : null) });
  assert.match(await a.ota.actualizar(), /formato que esta versión no entiende/); }
a = app({ store: { 'bussev.ota.data': 'viejo', 'bussev.ota.meta': JSON.stringify({ formato: FORMATO, generado: '2026-12-02T00:00:00.000Z', archivos: { data: { huella: 'x' } } }) }, cuota: true });
assert.match(await a.ota.actualizar(), /No hay espacio/);
assert.equal(a.store['bussev.ota.data'], 'viejo', 'sin espacio: se restaura lo anterior');
a = app({ store: { 'bussev.settings': JSON.stringify({ datosInternet: false }) } });
assert.match(await a.ota.actualizar({ forzar: true }), /Desactivado/);
assert.equal(a.llamadas.length, 0, 'apagado: no se conecta a nada');
a = app({ version: { repo: '', datos: '' } });
assert.match(await a.ota.actualizar({ forzar: true }), /no sabe de dónde/);
console.log('datos por internet OK');
