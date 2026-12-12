// Correcciones de líneas con recorrido nuevo (scripts/correcciones_lineas.mjs)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { aplicar, encajan, trazadosOficiales } from '../scripts/correcciones_lineas.mjs';

// ---- Con datos de mentira: una línea 9 que antes iba por el norte y ahora va recta por el sur
const P = (c, lat, lon) => ({ codigo: c, nombre: `P${c}`, latitud: lat, longitud: lon });
const base = () => ({
  paradas: [P('1', 37.40, -5.99), P('2', 37.40, -5.98), P('3', 37.40, -5.97), P('4', 37.38, -5.99), P('5', 37.38, -5.98), P('6', 37.38, -5.97)],
  lineas: [{ numero: '9', nombre: 'Vieja' }],
  recorridos: [['1', '9', 1, 0], ['2', '9', 1, 1], ['3', '9', 1, 2], ['3', '9', 2, 0], ['2', '9', 2, 1], ['1', '9', 2, 2]],
});
const gj = { features: [{ properties: { LabelLinea: '09' }, geometry: { type: 'LineString', coordinates: [[-5.99, 37.38], [-5.98, 37.38], [-5.97, 37.38]] } }] };
const cor = { _nota: 'x', 9: { nombre: 'Nueva', paradas: { 1: ['4', '5', '6'], 2: ['6', '5', '4'] } } };

assert.equal(trazadosOficiales(gj, '9').length, 1, 'el 09 del Ayuntamiento es la 9');
let D = base();
assert.equal(encajan(D.paradas.slice(0, 3), trazadosOficiales(gj, '9')), false, 'las paradas viejas no encajan con el trazado nuevo');
let r = aplicar(D, gj, cor);
assert.match(r[0], /recorrido corregido/);
assert.equal(D.recorridos.filter((x) => x[1] === '9' && x[2] === 1).map((x) => x[0]).join(), '4,5,6');
assert.equal(D.recorridos.filter((x) => x[1] === '9' && x[2] === 2).map((x) => x[0]).join(), '6,5,4');
assert.equal(D.lineas[0].nombre, 'Nueva');
assert.match(aplicar(D, gj, cor)[0], /ya estaba aplicada/, 'se puede repetir sin cambiar nada');

// Cuando el GTFS ya trae el recorrido nuevo (aunque no sea idéntico) la corrección se ignora sola
D = base(); D.recorridos = [['4', '9', 1, 0], ['6', '9', 1, 1], ['6', '9', 2, 0], ['4', '9', 2, 1]];
r = aplicar(D, gj, cor);
assert.match(r[0], /ya encaja/);
assert.equal(D.recorridos.length, 4);
assert.equal(D.lineas[0].nombre, 'Vieja');

// Una parada que no existe en los datos: no se aplica
D = base(); r = aplicar(D, gj, { 9: { paradas: { 1: ['4', '99', '6'], 2: ['6', '4'] } } });
assert.match(r[0], /faltan paradas/); assert.equal(D.recorridos.length, 6);
// Paradas de la corrección que no encajan con el trazado oficial: no se aplica
D = base(); r = aplicar(D, gj, { 9: { paradas: { 1: ['1', '2'], 2: ['2', '1'] } } });
assert.match(r[0], /tampoco encajan/);

// ---- Con los datos de verdad: la línea 39 (cambió el 9-12-2026) tiene que ir por el trazado oficial nuevo
const c = { window: {} }; vm.runInNewContext(fs.readFileSync(new URL('../www/data.js', import.meta.url), 'utf8'), c);
const real = c.window.BUSSEV_DATA, cat = new Map(real.paradas.map((p) => [String(p.codigo), p]));
const gjReal = JSON.parse(fs.readFileSync(new URL('../geojson/lineas.json', import.meta.url), 'utf8'));
for (const s of [1, 2]) {
  const ps = real.recorridos.filter((x) => x[1] === '39' && x[2] === s).sort((a, b) => a[3] - b[3]).map((x) => cat.get(String(x[0])));
  assert.ok(ps.length >= 8, `39 sentido ${s}: paradas`);
  assert.ok(encajan(ps, trazadosOficiales(gjReal, '39'), 40), `39 sentido ${s}: las paradas van por el trazado oficial`);
}
const ext = (s) => cat.get(String(real.recorridos.filter((x) => x[1] === '39' && x[2] === s).sort((a, b) => a[3] - b[3])[s === 1 ? 0 : 12][0]));
assert.ok(/Aeron|Carlinga/i.test(ext(1).nombre), 'el 39 sale de la Avenida de la Aeronáutica (Sevilla Este)');
console.log('OK correcciones de líneas');
