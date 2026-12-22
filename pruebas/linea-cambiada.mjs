// Una línea cambia de recorrido (desvío o ruta nueva) y TUSSAM da otras paradas: tienen que cambiar A LA VEZ la lista de
// paradas de la línea, el mapa, la posición de los autobuses y las líneas de cada parada. Y nada de medias respuestas.
import assert from 'node:assert/strict';
import fs from 'node:fs'; import vm from 'node:vm';
import { arrancar } from './humo.mjs';
const R = process.argv[2];
const c = { window: {} }; vm.runInNewContext(fs.readFileSync(R + 'www/data.js', 'utf8'), c);
const D = c.window.BUSSEV_DATA, P = new Map(D.paradas.map((p) => [p.codigo, p]));
const de = (n, s) => D.recorridos.filter((x) => x[1] === n && x[2] === s).sort((a, b) => a[3] - b[3]).map((x) => x[0]);
const nodo = (k) => { const p = P.get(k); return { codigo: k, posicion: { latitudE6: Math.round(p.latitud * 1e6), longitudE6: Math.round(p.longitud * 1e6) }, descripcion: { texto: p.nombre } }; };

let plan = {}, falla = 0, pedidas = 0, enCurso = 0, maxCurso = 0;
const red = async (url, resp) => {
  if (/\/lineas\?/.test(url)) return resp({ result: { lineasDisponibles: D.lineas.map((l, i) => ({ linea: i + 1, labelLinea: l.numero })) } });
  const m = url.match(/nodosLinea\/(\d+)\?sentido=(\d)/);
  if (!m) return null;
  pedidas++; enCurso++; maxCurso = Math.max(maxCurso, enCurso);
  await new Promise((r) => setTimeout(r, 20)); enCurso--;
  const n = D.lineas[m[1] - 1].numero, s = Number(m[2]);
  if (falla === s) return resp('', 500);
  return resp({ result: (plan[n]?.[s] || de(n, s)).map(nodo) });
};
const a = await arrancar({ ls: { 'bussev.settings': { avisarVersion: false, liveLines: false } }, red });
const ev = (x) => a.w.eval(x);
await a.espera(300);

// 1) Desvío en la línea 10: cuatro paradas por otras cuatro (las de verdad, diciembre de 2026)
const i = de('10', 1).indexOf('1087'), v10 = de('10', 1); v10.splice(i, 4, '76', '778', '831', '782');
plan = { 10: { 1: v10 } };
await a.ir('#linea-10', 3500);
const lista = () => [...a.w.document.querySelectorAll('#l-stops a')].map((x) => x.getAttribute('href').replace('#parada-', ''));
assert.equal(lista().join(), v10.join(), 'la LISTA de paradas es la de hoy');
assert.equal(a.w.document.querySelectorAll('#l-stops .tl-nueva').length, 4, 'las nuevas van marcadas');
const cambios = a.$('#l-cambios').textContent;
assert.match(cambios, /4 paradas nuevas/); assert.match(cambios, /1087/);
assert.match(a.$('#l-horario').textContent, new RegExp(`${v10.length} paradas`));
// los autobuses se colocan con la misma forma que el dibujo (antes, con la de las paradas viejas)
assert.equal(await ev(`getRuta('10').then((r) => r[1].every((p) => p.vivo) && getShape('10', 1, r[1]) === getShape('10', 1, r[1], true) && getShape('10', 1, r[1]).idx.length === r[1].length)`), true);

// …y también Cómo llegar, el horario de cada parada, «¿Dónde te bajas?» y los avisos por parada (antes usaban las viejas)
if (!ev('!!window.BUSSEV_HORARIOS')) ev(fs.readFileSync(R + 'www/horarios.js', 'utf8'));
const lab = 'new Date(2026, 11, 15, 10, 0)';   // un martes normal
const pasan = (c) => ev(`(pasosParada('${c}', ${lab}) || []).filter((p) => p.linea === '10' && p.sentido === 1).map((p) => p.mins.length).join()`);
assert.ok(Number(pasan('76')) > 10, 'la parada nueva tiene horario'); assert.equal(pasan('1087'), '', 'la suprimida ya no');
assert.ok(Number(pasan(v10[2])) > 10, 'las demás siguen igual');
const h10 = JSON.parse(ev(`JSON.stringify(horarioDe('10|1', ${lab}))`));
assert.equal(h10.m.length, v10.length); assert.ok(h10.m.every((x, k) => !k || x >= h10.m[k - 1]), 'los minutos no retroceden');
assert.equal(ev(`bajada.tramo('10|1', '${v10[1]}', '831').length`), v10.indexOf('831'), 'puedes bajarte en la nueva');
assert.equal(ev(`bajada.tramo('10|1', '${v10[1]}', '1087')`), null);
const pt = (k) => { const p = P.get(k); return `[${p.latitud}, ${p.longitud}]`; };
const rutas = (d, h) => JSON.parse(ev(`JSON.stringify(planner.buscar(${pt(d)}, ${pt(h)}, ${lab}).flatMap((r) => r.tramos).filter((t) => t.k === '10|1').map((t) => [t.desde, t.hasta]))`)).flat();
assert.ok(!rutas(v10[2], '1087').includes('1087'), 'no te manda a una parada sin servicio');
assert.ok(ev(`window.avisosTussam.avisosDeParada`) && ev(`[...new Set((indiceRecorridos().porParada.get('831') || []).map((r) => r[0]))]`).includes('10'));

// 2) Ruta nueva: la línea 39 pasa a tener las paradas de otra línea casi enteras. Antes se rechazaba por «no se parece»
const otra = { 1: [de('39', 1)[0], ...de('24', 1).slice(1, 12)], 2: [...de('24', 2).slice(1, 12), de('39', 2).at(-1)] };
plan = { 39: otra };
const por = await ev(`BusSevBackend.recorridoVivo('39')`);
assert.ok(por, 'un recorrido nuevo creíble se acepta: ' + ev('BusSevBackend.diagVivo'));

// 3) Si falla uno de los dos sentidos no se usa nada (antes la línea se quedaba sin vuelta 6 horas)
falla = 2; plan = {};
assert.equal(await ev(`BusSevBackend.recorridoVivo('13')`), null);
assert.equal(a.w.localStorage.getItem('bussev.live.recw.13'), null, 'ni se guarda');
assert.ok((await ev(`getRuta('13').then((r) => r[2].length)`)) > 5, 'la vuelta sigue ahí');
falla = 0;

// 4) Al abrir una parada con muchas líneas las consultas van por la fila (como mucho 2 a la vez) y una línea no se pide dos veces
pedidas = 0; maxCurso = 0;
await Promise.all([ev(`BusSevBackend.recorridoVivo('27')`), ev(`BusSevBackend.recorridoVivo('27')`)]);
assert.equal(pedidas, 2, 'dos sentidos, una sola vez');
assert.ok(maxCurso <= 2);
assert.deepEqual(a.errores.filter((e) => !/Not implemented/.test(e)), []);
console.log('OK línea con el recorrido cambiado');
process.exit(0);
