// Ajuste del trazado oficial a las calles de OSM: se descarta si algún trozo se aparta mucho, aunque la mediana sea buena
// (línea 13, diciembre de 2026: la calle Victoria Kent del desvío no estaba en OSM y el ajuste la cortaba en recta).
process.env.BUSSEV_SOLO_FUNCIONES = '1';
import assert from 'node:assert/strict';
const { pegadoAceptable, terminalMovida } = await import('../scripts/recorridos.mjs');
// Oficial: recta de 2 km hacia el este con un rodeo de 120 m al norte en medio
const of = []; for (let i = 0; i <= 40; i++) of.push([37.40, -5.99 + i * 0.0005]);
const conRodeo = [...of.slice(0, 20), [37.4011, -5.98], ...of.slice(21)];
// Pegado igual que el oficial pero sin el rodeo (corta por debajo)
assert.equal(pegadoAceptable(of, of), true, 'igual: vale');
assert.equal(pegadoAceptable(conRodeo, of), false, 'se come el rodeo de 120 m: no vale aunque la mediana sea 0');
// Pequeñas diferencias (lado de la calzada, 15 m) siguen valiendo
assert.equal(pegadoAceptable(of, of.map(([la, lo]) => [la + 0.000135, lo])), true);
// Terminal movida: el oficial sigue 500 m más allá de la última parada que toca → manda el oficial; si se acaba ahí, no
const ix = Array.from({ length: 20 }, (_, i) => i * 2), far = ix.map((_, i) => i >= 18);
const of2 = [...of.slice(0, 35), [37.402, -5.9725], [37.404, -5.9725]];
assert.equal(terminalMovida(of2, ix.map((i) => Math.min(i, 34)), far, 5), true);
assert.equal(terminalMovida(of.slice(0, 35), ix.map((i) => Math.min(i, 34)), far, 5), false, 'al dato le falta un trozo');
assert.equal(terminalMovida(of2, ix.map((i) => Math.min(i, 34)), far.map((_, i) => i > 9), 5), false, 'demasiadas lejos: es otra línea');
console.log('OK ajuste a las calles');
process.exit(0);
