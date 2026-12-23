// Retoques de las pantallas (2.8.0): calle repetida, mapa según el tema, Cómo llegar, Línea y Viaje vacío
import assert from 'node:assert/strict';
import { arrancar } from './humo.mjs';
const con = (settings, extra = {}) => arrancar({ ls: { 'bussev.settings': { avisarVersion: false, consejos: false, ...settings }, ...extra } });

let a = await con({ theme: 'light', mapStyle: 'oscuro' });
const ev = (c) => a.w.eval(c);
// El mapa venía «Oscuro» de fábrica: pasa a seguir al tema, una sola vez
assert.equal(ev('settings.mapStyle'), 'tema'); assert.equal(ev('mapIsDark()'), false);
// Calle repetida
const rep = (n, d) => ev(`calleRepetida(${JSON.stringify(n)}, ${JSON.stringify(d)})`);
assert.ok(rep('Av. San Fco. Javier (Av. Ramón y Cajal)', 'Avenida San Francisco Javier 20'));
assert.ok(rep('Menéndez Pelayo (Puerta Carmona)', 'Avenida Menéndez Pelayo 55'));
assert.ok(!rep('Comunidad Extremeña', 'Camino de Cantalobos 11'));
assert.ok(!rep('Recaredo', '')); assert.ok(!rep('Recaredo', 'Calle 5'));
// Cómo llegar: el botón de intercambiar va con «Hasta» y funciona
await a.ir('#ruta');
assert.equal(a.$('#pl-swap').parentElement, a.$('#pl-d').parentElement);
// Viaje vacío: botón para ir a tus paradas
await a.ir('#viaje');
assert.ok([...a.w.document.querySelectorAll('.empty a.btn')].some((x) => x.getAttribute('href') === '#favoritas'));
// Línea: el número de paradas, con la leyenda (en la cabecera se partía en dos líneas)
await a.ir('#linea-27', 1500);
assert.match(a.$('#l-npar').textContent, /^\d+ paradas\.$/); assert.doesNotMatch(a.$('#l-horario').textContent, /paradas/);
// Parada, línea y cómo llegar no llevan buscador arriba
assert.equal(ev('document.body.dataset.view'), 'linea');
assert.deepEqual(a.errores, []);
// Si eliges «Oscuro» después, se respeta; y el satélite no se toca
a.cerrar(); a = await con({ theme: 'light', mapStyle: 'oscuro' }, { 'bussev.mapaTema': true }); assert.equal(ev('settings.mapStyle'), 'oscuro');
a.cerrar(); a = await con({ mapStyle: 'satelite' }); assert.equal(ev('settings.mapStyle'), 'satelite');
console.log('retoques: bien'); process.exit(0);
