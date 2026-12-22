// Horario de cada parada, «Cómo llegar» con horario y sitios, aviso de llegada nativo y «avísame al bajar».
import assert from 'node:assert/strict'; import vm from 'node:vm';
import { arrancar } from './humo.mjs';
process.on('uncaughtException', (e) => { console.log('EXCEPCIÓN', String(e.stack).split('\n').slice(0, 6).join(' | ')); process.exit(1); });

// TUSSAM simulado: la parada «vacía» no tiene autobuses; Photon devuelve un hospital
let paradaVacia = null, ghAuth, seviciEst = [], ghLimite = false;
const red = async (url, resp, o) => {
  if (/^https:\/\/github\.com\/.*\/releases\/latest$/.test(url)) return resp('<a href="/yo/BusSev-app/releases/tag/v1.2.0">v1.2.0</a><p>Compilación 9.</p>');
  if (ghLimite && /api\.github\.com/.test(url)) return resp({ message: 'API rate limit exceeded' }, 403);
  if (/api\.github\.com/.test(url)) { ghAuth = o?.headers?.Authorization ?? null; return resp({ tag_name: 'v1.2.0', body: 'bussev-build:9', assets: [{ name: 'BusSev.apk', url: 'https://api.github.com/repos/yo/BusSev-app/releases/assets/123', browser_download_url: 'https://github.com/yo/BusSev-app/releases/download/v1.2.0/BusSev.apk' }] }); }
  if (/photon\.komoot\.io/.test(url)) return resp({ features: [
    { geometry: { coordinates: [-5.9805, 37.3610] }, properties: { name: 'Hospital Virgen del Rocío', street: 'Avenida Manuel Siurot', district: 'Bellavista', city: 'Sevilla' } },
    { geometry: { coordinates: [-3.70, 40.41] }, properties: { name: 'Hospital de Madrid', city: 'Madrid' } },   // fuera de Sevilla: se descarta
  ] });
  if (/api\.citybik\.es\/v2\/networks\/sevici/.test(url)) return resp({ network: { stations: seviciEst } });
  if (/cartociudad\.es\/geocoder\/api\/geocoder\/candidates/.test(url)) {
    if (/ciencias/i.test(decodeURIComponent(url))) return resp([
      { id: '410910001234', type: 'callejero', tip_via: 'AVENIDA', address: 'CIENCIAS (DE LAS)', muni: 'Sevilla', postalCode: '41020' },
      { id: '410910001234', type: 'portal', tip_via: 'AVENIDA', address: 'CIENCIAS (DE LAS)', portalNumber: 6, muni: 'Sevilla', postalCode: '41020', lat: 37.3971, lng: -5.9402 },
    ]);
    return resp([]);
  }
  if (/cartociudad\.es\/geocoder\/api\/geocoder\/find/.test(url)) return resp({ lat: 37.398, lng: -5.941 });
  if (paradaVacia && new RegExp(`(paradas/${paradaVacia}/tiempos|tiemposParada/${paradaVacia}|/${paradaVacia})$`).test(url)) return resp({ descripcion: { texto: 'X' }, lineasCoincidentes: [] });
  return null;
};
// Android simulado: se apuntan las llamadas a los plugins nativos
const llamadas = [];
const capacitor = {
  isNativePlatform: () => true, getPlatform: () => 'android',
  isPluginAvailable: (p) => ['BusSevViaje', 'LocalNotifications', 'BusSevWidget', 'Share'].includes(p),
  nativePromise: async (plugin, metodo, datos) => {
    llamadas.push([plugin, metodo, datos]);
    if (metodo === 'checkPermissions' || metodo === 'requestPermissions') return { display: 'granted' };
    if (metodo === 'estadoBajada') return { activo: true };
    return {};
  },
};
const a = await arrancar({ red, capacitor, ls: { 'bussev.settings': { avisarVersion: false, rutaMetro: true, rutaRenfe: true, rutaBici: true } } });
const ev = (c) => new vm.Script(c).runInContext(a.dom.getInternalVMContext());
a.w.navigator.geolocation = { getCurrentPosition: (ok) => ok({ coords: { latitude: 37.38, longitude: -5.98 } }), watchPosition: () => 1, clearWatch: () => {} };
await a.espera(800);

// ---------- Horario inventado: todas las líneas, un viaje cada 15 min de 06:00 a 23:00, 2 min entre paradas ----------
ev(`(() => {
  const seqs = {};
  for (const [c, l, s, o] of BUSSEV_DATA.recorridos) (seqs[l + '|' + s] ??= [])[o] = c;
  const l = {};
  for (const [k, seq] of Object.entries(seqs)) {
    const v = [360]; for (let t = 375; t <= 1380; t += 15) v.push(15);
    l[k] = { m: seq.map((_, i) => i * 2), v: [v] };
  }
  window.BUSSEV_HORARIOS = { dias: { lun: 0, mar: 0, mie: 0, jue: 0, vie: 0, sab: 0, dom: 0 }, l };
})()`);
const seq29 = JSON.parse(ev(`JSON.stringify(BUSSEV_DATA.recorridos.filter((r) => r[1] === '29' && r[2] === 1).sort((x, y) => x[3] - y[3]).map((r) => r[0]))`));
assert.ok(seq29.length > 10, 'la 29 tiene recorrido');
const p3 = seq29[3];   // cuarta parada de la 29: pasa 6 minutos después de salir de cabecera
// Metro inventado: 3 estaciones, la primera junto a la 2.ª parada de la 29 y la última junto a la 15.ª (trenes cada 10 min)
ev(`(() => {
  const P = (c) => BUSSEV_DATA.paradas.find((x) => x.codigo === c);
  const a = P('${seq29[1]}'), b = P('${seq29[14]}');
  const est = [{ codigo: 'MA', nombre: 'Estación A', latitud: a.latitud + 0.0004, longitud: a.longitud },
    { codigo: 'MB', nombre: 'Estación B', latitud: (a.latitud + b.latitud) / 2, longitud: (a.longitud + b.longitud) / 2 },
    { codigo: 'MC', nombre: 'Estación C', latitud: b.latitud + 0.0004, longitud: b.longitud }];
  const v = [360]; for (let t = 370; t <= 1380; t += 10) v.push(10);
  window.BUSSEV_METRO = { linea: { numero: 'M1', nombre: 'Metro de Sevilla', color: '#2e9c3e', metro: true }, estaciones: est,
    recorridos: [['MA', 'M1', 1, 0], ['MB', 'M1', 1, 1], ['MC', 'M1', 1, 2], ['MC', 'M1', 2, 0], ['MB', 'M1', 2, 1], ['MA', 'M1', 2, 2]],
    horarios: { dias: { lun: 0, mar: 0, mie: 0, jue: 0, vie: 0, sab: 0, dom: 0 }, l: { 'M1|1': { m: [0, 2, 4], v: [v] }, 'M1|2': { m: [0, 2, 4], v: [v] } } } };
  window.BUSSEV_CERCANIAS = { lineas: [], estaciones: [], recorridos: [], horarios: { dias: {}, l: {} } };
})()`);

// pasosParada: la hora en la parada = salida + minutos desde cabecera
const pasos = JSON.parse(ev(`JSON.stringify(pasosParada('${p3}', new Date(2026, 10, 18, 10, 0)))`));
const p29 = pasos.find((p) => p.linea === '29' && p.sentido === 1);
assert.ok(p29, 'la 29 pasa por la parada');
assert.equal(p29.mins[0], 366, 'primero 06:06 (06:00 + 6 min)');
assert.equal(p29.mins.at(-1), 1386, 'último 23:06');
// La última parada de la línea no cuenta (ahí se baja la gente)
const ultima = seq29.at(-1);
const enUltima = JSON.parse(ev(`JSON.stringify(pasosParada('${ultima}', new Date(2026, 10, 18, 10, 0)))`)).filter((p) => p.linea === '29' && p.sentido === 1);
if (seq29[0] !== ultima) assert.equal(enUltima.length, 0, 'en la última parada no se ofrece la 29 de ese sentido');
// Resumen: a las 10:00 pasa cada 15 min, próximo 10:06
const res = JSON.parse(ev(`JSON.stringify(resumenPasos(pasosParada('${p3}', new Date(2026, 10, 18, 10, 0)).find((p) => p.linea === '29' && p.sentido === 1), 600))`));
assert.equal(res.cada, 15); assert.equal(res.sig, 606);
// De madrugada (01:30) ya no pasa: los primeros de mañana
const prox = JSON.parse(ev(`JSON.stringify(proximosProgramados('${p3}', new Date(2026, 10, 18, 1, 30), 50))`));
assert.equal(prox.manana, true, 'a la 1:30 ya no pasa: los primeros de la mañana');
assert.equal(prox.lista.find((x) => x.linea === '29' && x.sentido === 1)?.m, 366, 'los de esta misma mañana (06:06), no los de pasado mañana');
const prox2 = JSON.parse(ev(`JSON.stringify(proximosProgramados('${p3}', new Date(2026, 10, 18, 23, 50)))`));
assert.equal(prox2.manana, true, 'a las 23:50 ya no pasa nada: los de mañana');
assert.ok(prox2.lista.length >= 1);

// Pantalla de la parada: sección de horario y, sin autobuses, los próximos según horario
paradaVacia = p3;
await a.ir(`#parada-${p3}`, 1600);
const det = a.$('#p-horario details.p-horario');
assert.ok(det, 'sección «Horario en esta parada»');
assert.match(det.textContent, /Primero \d\d:\d\d · último \d\d:\d\d/);
assert.ok(a.$('#p-board .vacio-lista'), 'sin tiempos: próximos según el horario');
assert.match(a.$('#p-board').textContent, /Según el horario oficial|Primeros de la mañana/);
// Botón «Cómo llegar aquí»
assert.ok(a.$('#p-ruta'), 'botón Cómo llegar aquí en la parada');
paradaVacia = null;

// ---------- Cómo llegar: con horario cuenta la espera y dice a qué hora llegas ----------
const pos = (c) => JSON.parse(ev(`JSON.stringify((() => { const p = BUSSEV_DATA.paradas.find((x) => x.codigo === '${c}'); return [p.latitud, p.longitud]; })())`));
const o = pos(seq29[1]), d = pos(seq29[Math.min(seq29.length - 2, 14)]);
// Sevici: una estación con bicis junto a la salida y otra con huecos junto a la llegada
seviciEst = [{ id: 's1', name: '001_Salida', latitude: o[0] + 0.0005, longitude: o[1], free_bikes: 5, empty_slots: 3 },
  { id: 's2', name: '002_Llegada', latitude: d[0] + 0.0005, longitude: d[1], free_bikes: 0, empty_slots: 8 }];
const ops = JSON.parse(ev(`JSON.stringify(planner.buscar(${JSON.stringify(o)}, ${JSON.stringify(d)}, new Date(2026, 10, 18, 10, 0)))`));
assert.ok(ops.length, 'hay opciones');
assert.ok(ops.every((x) => x.llega != null), 'todas con hora de llegada');
assert.ok(ops.some((x) => x.tramos[0].k.startsWith('29|')), 'la 29 está entre las opciones');
// El metro entra en «Cómo llegar»: aquí es lo más rápido (4 min entre A y C)
assert.ok(ops.some((x) => x.tramos.some((t) => t.k === 'M1|1')), 'propone el metro');
assert.equal(ops[0].tramos[0].k, 'M1|1', 'el metro es lo que antes te deja');
// Próximos trenes en una estación
const pm = JSON.parse(ev(`JSON.stringify(pasosMetro('MA', new Date(2026, 10, 18, 10, 3)))`));
assert.equal(pm.length, 1, 'en la primera estación solo hay trenes hacia un lado');
assert.deepEqual(pm[0].prox, [610, 620, 630]); assert.equal(pm[0].destino, 'Estación C');
// A las 03:00 (sin Búho en este horario inventado) no circula nada
const noche = JSON.parse(ev(`(() => { const r = planner.buscar(${JSON.stringify(o)}, ${JSON.stringify(d)}, new Date(2026, 10, 18, 3, 0)); return JSON.stringify({ n: r.length, sin: r.sinServicio }); })()`));
assert.equal(noche.n, 0, 'de madrugada no propone líneas que no circulan'); assert.ok(noche.sin > 0);
// «Llegar antes de las 11:00»: todas llegan a tiempo y la primera es la que más tarde te deja salir
const ll = JSON.parse(ev(`JSON.stringify(planner.llegarAntes(${JSON.stringify(o)}, ${JSON.stringify(d)}, new Date(2026, 10, 18, 11, 0)))`));
assert.ok(ll.length, 'hay opciones para llegar antes de las 11');
assert.ok(ll.every((x) => x.llega <= 660), 'todas llegan antes de las 11:00');
assert.ok(ll.every((x, i) => i === 0 || (ll[0].llega - ll[0].min) >= (x.llega - x.min)), 'la primera es la que más tarde sale');
assert.ok(ll[0].llega > 630, 'no te hace salir mucho antes de lo necesario');
// «Salir a las 10:00»: nadie sale antes de esa hora
const sl = JSON.parse(ev(`JSON.stringify(planner.buscar(${JSON.stringify(o)}, ${JSON.stringify(d)}, new Date(2026, 10, 18, 10, 0)))`));
assert.ok(sl.every((x) => x.sale == null || x.sale >= 600), 'saliendo a las 10, ningún bus antes de las 10');

// Buscar un sitio (Photon) y llegar desde el mapa / parada con el destino puesto
await a.ir('#ruta', 500);
const inp = a.$('#pl-d');
inp.value = 'hospital virgen'; inp.dispatchEvent(new a.w.Event('input'));
await a.espera(700);
const lugar = a.$('#pl-d-s [data-lg]');
assert.ok(lugar, 'sugiere el sitio');
assert.match(lugar.textContent, /Hospital Virgen del Rocío/);
assert.equal(a.w.document.querySelectorAll('#pl-d-s [data-lg]').length, 1, 'el de Madrid se descarta');
lugar.click();
assert.equal(inp.value, 'Hospital Virgen del Rocío');
// Dirección con número de portal: sale primero el portal exacto (callejero oficial), no la avenida entera
inp.value = 'avenida de las ciencias 6'; inp.dispatchEvent(new a.w.Event('input'));
await a.espera(700);
const prim = a.$('#pl-d-s button');
assert.match(prim.textContent, /Avenida de las Ciencias 6/, 'primero el portal');
assert.match(prim.textContent, /🏠/);
prim.click(); await a.espera(50);
assert.equal(inp.value, 'Avenida de las Ciencias 6');
// Paradas con el mismo nombre van juntas en una sola sugerencia
const repetido = ev(`(() => { const c = {}; for (const p of BUSSEV_DATA.paradas) { const k = p.nombre.replace(/\\s*\\(.*\\)\\s*$/, ''); c[k] = (c[k] || 0) + 1; } return Object.entries(c).filter(([k, n]) => n >= 2 && k.length > 6).sort((x, y) => y[1] - x[1])[0][0]; })()`);
inp.value = repetido; inp.dispatchEvent(new a.w.Event('input')); await a.espera(50);
const grupo = [...a.w.document.querySelectorAll('#pl-d-s [data-g]')].find((b) => /paradas de autobús/.test(b.textContent));
assert.ok(grupo, `«${repetido}» sale como un grupo de paradas`);
grupo.click(); await a.espera(20);
assert.equal(inp.value, repetido.trim());
// Sitios usados hace poco al tocar el campo vacío
inp.value = ''; inp.dispatchEvent(new a.w.Event('focus'));
ev(`irARuta({ tipo: 'parada', nombre: 'Prueba', pos: ${JSON.stringify(d)}, codigo: '${seq29[14]}' })`);
await a.espera(50);
// Cómo llegar con metro: a las 11 de la mañana (de noche el metro está cerrado y la prueba dependería de la hora)
const DateReal = a.w.Date;
{ const D = DateReal, b = new D(); b.setHours(11, 0, 0, 0); const desfase = b.getTime() - D.now();
  a.w.Date = class extends D { constructor(...x) { if (x.length) super(...x); else super(D.now() + desfase); } static now() { return D.now() + desfase; } }; }
await a.ir('#favoritas', 300); ev(`irARuta({ tipo: 'parada', nombre: 'Prueba', pos: ${JSON.stringify(d)}, codigo: '${seq29[14]}' })`);
await a.espera(900);
assert.equal(a.w.location.hash, '#ruta');
assert.equal(a.$('#pl-d').value, 'Prueba', 'destino ya puesto');
assert.ok(a.$('#pl-res .card.plan'), 'busca solo y encuentra opciones');
assert.match(a.$('#pl-res').textContent, /Coge el metro/, 'explica el tramo de metro');
assert.ok(a.$('#pl-res .plan-bici'), 'opción en bici Sevici');
assert.match(a.$('#pl-res .plan-bici').textContent, /Salida · 5 bicis ahora|Salida.*5 bicis ahora/s);
// Sin metro: se quita el botón y se recalcula
a.$('[data-medio="rutaMetro"]').click(); await a.espera(900);
assert.doesNotMatch(a.$('#pl-res').textContent, /Coge el metro/, 'sin metro si no lo quieres');
a.$('[data-medio="rutaBici"]').click(); await a.espera(900);
assert.equal(a.$('#pl-res .plan-bici'), null, 'sin bici si no la quieres');
a.$('[data-medio="rutaMetro"]').click(); a.$('[data-medio="rutaBici"]').click(); await a.espera(300);
assert.ok(a.$('#pl-res [data-bajar]'), 'botón Avísame al bajar en cada opción');
a.w.Date = DateReal;

// ---------- Aviso de llegada: con la versión nueva de Android lo vigila el móvil (no la notificación fija) ----------
llamadas.length = 0;
await ev(`avisos.programar({ codigo: '${p3}', parada: 'Prueba', linea: '29', destino: 'TORREBLANCA', minutos: 12, antes: 5 })`);
assert.ok(llamadas.some(([p, m]) => p === 'BusSevViaje' && m === 'vigilarLlegada'), 'lo vigila Android');
assert.ok(!llamadas.some(([p, m]) => p === 'LocalNotifications' && m === 'schedule'), 'sin notificación duplicada');
const v = llamadas.find(([, m]) => m === 'vigilarLlegada')[2];
assert.equal(v.antes, 5); assert.ok(Math.abs(v.at - (Date.now() + 7 * 60000)) < 5000, 'a los 7 min (12 - 5)');
const idAviso = v.id;
await ev(`avisos.cancelar(${idAviso})`);
assert.ok(llamadas.some(([p, m, x]) => p === 'BusSevViaje' && m === 'quitarLlegada' && x.id === idAviso), 'quitar también en Android');

// ---------- Modo sensor: desde el aviso de llegada, lo lleva Android ----------
llamadas.length = 0;
ev(`avisoModal({ codigo: '${p3}', parada: 'Prueba', linea: '29', destino: 'TORREBLANCA', minutos: 9, color: '#c00' })`);
assert.ok(a.$('#av-sensor'), 'botón de modo sensor');
a.$('#av-sensor').click(); await a.espera(150);
const sen = llamadas.find(([p, m]) => p === 'BusSevViaje' && m === 'empezarSensor');
assert.ok(sen, 'arranca el modo sensor en Android');
assert.equal(sen[2].linea, '29'); assert.equal(sen[2].codigo, String(p3)); assert.equal(sen[2].destino, 'TORREBLANCA');
assert.ok(ev(`sensorBus.es('${p3}', '29', 'TORREBLANCA')`), 'queda apuntado como activo');
assert.match(ev(`sensorBus.bannerHTML('${p3}')`), /Modo sensor activo/, 'aviso de que está activo en la parada');
ev(`avisoModal({ codigo: '${p3}', parada: 'Prueba', linea: '29', destino: 'TORREBLANCA', minutos: 8, color: '#c00' })`);
assert.equal(a.$('#av-sensor'), null, 'ya activo: no se ofrece otra vez');
assert.ok(a.$('#av-sensor-parar'), 'botón para pararlo');
a.$('#av-sensor-parar').click(); await a.espera(150);
assert.ok(llamadas.some(([p, m]) => p === 'BusSevViaje' && m === 'pararSensor'), 'se para en Android');
assert.equal(ev(`sensorBus.es('${p3}', '29', 'TORREBLANCA')`), false);

// ---------- Avísame al bajar ----------
const tramo = JSON.parse(ev(`JSON.stringify(bajada.tramo('29|1', '${seq29[2]}', '${seq29[6]}'))`));
assert.equal(tramo.length, 5); assert.equal(tramo[0].codigo, seq29[2]); assert.equal(tramo.at(-1).codigo, seq29[6]);
ev(`bajada.elegir('${seq29[2]}', '29', '')`);
await a.espera(50);
const ops2 = [...a.w.document.querySelectorAll('.modal .bj-op')];
assert.ok(ops2.length >= 3, 'lista de paradas donde bajarse');
llamadas.length = 0;
ops2.find((b) => b.dataset.c === seq29[6] && b.dataset.k === '29|1').click();
assert.match(a.$('.modal #bj-ok').textContent, /Bajarme en la \d+/, 'al tocar se elige y el botón dice dónde');
a.$('.modal #bj-ok').click();
await a.espera(300);
const emp = llamadas.find(([p, m]) => p === 'BusSevViaje' && m === 'empezarBajada');
assert.ok(emp, 'empieza el aviso en Android');
assert.equal(emp[2].paradas.length, 5); assert.equal(emp[2].linea, '29');
assert.equal(a.w.location.hash, '#viaje', 'abre la pantalla del viaje');
await a.espera(600);
assert.match(a.$('#view-viaje').textContent, /Quedan 4 paradas/);
assert.equal(a.w.document.querySelectorAll('#view-viaje .vj-lista li').length, 5);
assert.ok(a.$('#view-viaje .vj-lista li.aqui'), 'marca dónde estás');
llamadas.length = 0;
a.$('#vj-comp').click(); await a.espera(100);
const comp = llamadas.find(([p, m]) => p === 'Share' && m === 'share');
assert.ok(comp, 'comparte el viaje');
assert.match(comp[2].text, /Voy en el autobús 29\. Me bajo en .+ sobre las \d\d:\d\d \(quedan 4 paradas\)/);
await a.ir('#favoritas', 600);
assert.ok(a.$('#fav-bajada .bj-activo'), 'Favoritas enseña el aviso activo');
assert.ok(a.$('#fav-bajada a[href="#viaje"]'), 'con enlace al viaje');
a.$('#fav-bajada [data-bj-parar]').click();
await a.espera(200);
assert.ok(llamadas.some(([p, m]) => p === 'BusSevViaje' && m === 'pararBajada'));
assert.equal(JSON.parse(a.w.localStorage.getItem('bussev.bajada')), null);

// ---------- Repositorio privado: la app busca y descarga las versiones con el permiso de solo lectura ----------
ev(`window.BUSSEV_VERSION = { build: 5, version: '1.0.0', repo: 'yo/BusSev-app' }; window.BUSSEV_GH = { token: 'github_pat_${'x'.repeat(40)}' };`);
const r = JSON.parse(await ev(`actualizaciones.buscar().then((x) => JSON.stringify(x))`));
assert.equal(ghAuth, 'Bearer github_pat_' + 'x'.repeat(40), 'manda el permiso a la API de GitHub');
assert.equal(r.estado, 'nueva');
assert.equal(r.url, 'https://api.github.com/repos/yo/BusSev-app/releases/assets/123', 'descarga por la API (privado)');
ev(`window.BUSSEV_GH = { token: 'mal token con espacios' }`);
const r2 = JSON.parse(await ev(`actualizaciones.buscar().then((x) => JSON.stringify(x))`));
assert.equal(ghAuth, null, 'un permiso raro no se manda'); assert.match(r2.url, /releases\/download/);
ev(`window.BUSSEV_GH = undefined`);
// Público, pero la API de GitHub ha llegado a su límite de consultas (403): no dice «privado», mira la página de la versión
ghLimite = true;
const r3 = JSON.parse(await ev(`actualizaciones.buscar().then((x) => JSON.stringify(x))`));
assert.equal(r3.estado, 'nueva', 'con la API limitada, encuentra la versión en la página: ' + JSON.stringify(r3));
assert.equal(r3.url, 'https://github.com/yo/BusSev-app/releases/latest/download/BusSev.apk');
ghLimite = false;

// Cerca: minutos andando
assert.match(ev(`stopCardHTML({ codigo: '1', nombre: 'X' }, { tiempos: [], status: 'ok', distancia: 300 })`), /🚶 5 min \(300 m\)/);

// «Viaje en curso» se puede cerrar y volver a abrir (antes, la segunda vez salía en blanco)
a.w.localStorage.setItem('bussev.bajada', JSON.stringify(ev(`(() => { const s = secuenciaDe('27|1'); return { linea: '27', k: '27|1', destino: 'Final', at: Date.now(), hasta: Date.now() + 36e5, inicio: Date.now(), paradas: bajada.tramo('27|1', s[3], s[8]) }; })()`)));
for (let v = 0; v < 2; v++) {
  await a.ir('#viaje', 500); assert.ok(a.$('#view-viaje #vj-comp'), `viaje, vez ${v + 1}`); assert.equal(a.w.document.querySelectorAll('.vj-lista li').length, 6);
  await a.ir('#favoritas', 400);
}
a.w.localStorage.removeItem('bussev.bajada');
// Corregir la hora de un aviso no es poner otro: «Tu año» lo cuenta una sola vez
const nAv = () => ev(`(store.get('anio', {})[String(new Date().getFullYear())] || {}).avisos || 0`), n0 = nAv();
await ev(`avisos.programar({ codigo: '194', parada: 'X', linea: '27', destino: 'Y', antes: 3, minutos: 12 })`);
const dado = ev(`avisos.list().at(-1)`);
await ev(`avisos.programar({ ...avisos.list().at(-1), minutos: 9 })`);
assert.equal(ev(`avisos.list().filter((x) => x.id === ${dado.id}).length`), 1);
assert.ok(nAv() - n0 <= 1, 'un aviso, una vez: ' + (nAv() - n0));

assert.equal(a.errores.length, 0, a.errores.join('\n').slice(0, 2000));
a.cerrar();

// ---------- Credenciales: con la app instalada, el token lo da Android (las claves nunca llegan a la web) ----------
{
  const auth = [], pedidos = [];
  const cap2 = { isNativePlatform: () => true, getPlatform: () => 'android', isPluginAvailable: (p) => p === 'BusSevClave',
    nativePromise: async (plugin, metodo, datos) => { if (plugin === 'BusSevClave' && metodo === 'token') { pedidos.push(datos); return { access_token: 'tok-nativo' }; } throw new Error('no'); } };
  const red2 = async (url, resp, o) => { if (/auth\.tussam\.es/.test(url)) auth.push(url); if (/api\.tussam\.es/.test(url)) auth.push('API ' + (o?.headers?.Authorization || '')); return null; };
  const b = await arrancar({ red: red2, capacitor: cap2, ls: { 'bussev.settings': { avisarVersion: false } } });
  await b.espera(500);
  b.w.BUSSEV_TUSSAM = undefined;
  await new vm.Script(`BusSevBackend.estadoTarjeta('123456').catch(() => null)`).runInContext(b.dom.getInternalVMContext());
  assert.ok(pedidos.length >= 1, 'pide el token a Android');
  assert.ok(!auth.some((x) => /auth\.tussam\.es/.test(x)), 'la web nunca hace el login con las claves');
  assert.ok(auth.includes('API Bearer tok-nativo'), 'usa el token de Android');
  b.cerrar();
}
console.log('OK horario por parada, Cómo llegar, aviso nativo, avísame al bajar y claves en Android');
process.exit(0);
