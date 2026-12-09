// «Acaba de llegar»: un autobús que estaba llegando y desaparece de la lista de TUSSAM se deja un minuto
import assert from 'node:assert/strict';
import { arrancar } from './humo.mjs';

const a = await arrancar({ ls: { 'bussev.settings': { avisarVersion: false } } });
const ev = (c) => a.w.eval(c);
const J = (c) => JSON.parse(ev(`JSON.stringify(${c})`));
const bus = (v, min, extra = {}) => ({ linea: 'C1', destino: 'CARTUJA', vehiculo: v, tiempo_minutos: min, segundos: min * 60, distancia_metros: min * 250, ...extra });
const T0 = 1_000_000;
const paso = (t, lista, cod = '730') => J(`conRecienLlegados('${cod}', ${JSON.stringify(lista)}, ${t})`);

// Lejos todavía: no hay nada que recordar
assert.equal(paso(T0, [bus(7, 5), bus(8, 12)]).length, 2);
// Llegando… y en la lista siguiente ya no está: sale «acaba de llegar» delante, y el siguiente sigue como estaba
assert.equal(paso(T0 + 10_000, [bus(7, 0), bus(8, 11)]).length, 2);
let r = paso(T0 + 40_000, [bus(8, 10)]);
assert.equal(r.length, 2);
assert.equal(r[0].acaba, true); assert.equal(r[0].vehiculo, 7); assert.equal(r[0].distancia_metros, 0); assert.equal(r[0].tiempo_minutos, 0);
assert.equal(r[1].vehiculo, 8); assert.ok(!r[1].acaba, 'el siguiente no se toca');
// Pasado el minuto desde que se vio llegando, desaparece
assert.equal(paso(T0 + 80_000, [bus(8, 9)]).length, 1);
// Si el autobús sigue en la lista (aunque llegando) no se duplica
paso(T0 + 100_000, [bus(9, 0)]);
assert.equal(paso(T0 + 110_000, [bus(9, 0)]).length, 1);
// Sin id de vehículo no se inventa nada (no se sabría si el que falta es ese u otro de la línea)
paso(T0 + 200_000, [bus(null, 0)], '5');
assert.equal(paso(T0 + 210_000, [], '5').length, 0);
// Cada parada lleva su memoria
paso(T0 + 300_000, [bus(11, 0)], 'A');
assert.equal(paso(T0 + 310_000, [], 'B').length, 0);
assert.equal(paso(T0 + 310_000, [], 'A').length, 1);
// En la pantalla: el texto y sin campana
const html = ev(`boardHTML(conRecienLlegados('Z', [${JSON.stringify(bus(21, 0))}], ${T0 + 400_000}).concat([]), 'ok', { codigo: 'Z', campana: true })`);
assert.ok(/Llegando/.test(html));
const html2 = ev(`boardHTML(conRecienLlegados('Z', [], ${T0 + 410_000}), 'ok', { codigo: 'Z', campana: true })`);
assert.ok(/Acaba de llegar/.test(html2), 'texto en la lista');
assert.ok(!/class="bell/.test(html2) && !/data-av=/.test(html2), 'sin campana ni aviso para el que ya llegó');
console.log('OK acaba de llegar');
process.exit(0);
