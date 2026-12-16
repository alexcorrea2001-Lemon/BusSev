// Ajuste del trazado oficial a las calles de OSM: se descarta si algún trozo se aparta mucho, aunque la mediana sea buena
// (línea 13, diciembre de 2026: la calle Victoria Kent del desvío no estaba en OSM y el ajuste la cortaba en recta).
process.env.BUSSEV_SOLO_FUNCIONES = '1';
import assert from 'node:assert/strict';
const { pegadoAceptable } = await import('../scripts/recorridos.mjs');
// Oficial: recta de 2 km hacia el este con un rodeo de 120 m al norte en medio
const of = []; for (let i = 0; i <= 40; i++) of.push([37.40, -5.99 + i * 0.0005]);
const conRodeo = [...of.slice(0, 20), [37.4011, -5.98], ...of.slice(21)];
// Pegado igual que el oficial pero sin el rodeo (corta por debajo)
assert.equal(pegadoAceptable(of, of), true, 'igual: vale');
assert.equal(pegadoAceptable(conRodeo, of), false, 'se come el rodeo de 120 m: no vale aunque la mediana sea 0');
// Pequeñas diferencias (lado de la calzada, 15 m) siguen valiendo
assert.equal(pegadoAceptable(of, of.map(([la, lo]) => [la + 0.000135, lo])), true);
console.log('OK ajuste a las calles');
process.exit(0);
