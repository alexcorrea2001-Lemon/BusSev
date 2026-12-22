// Acabados de la tarjeta: brillo holográfico (Holo, Cosmos, Rayado), purpurina, darle la vuelta, Personalizar y copia.
import assert from 'node:assert/strict';
import { arrancar } from './humo.mjs';

const u = { saldo: 12.45, titulo: 'Bonobús saldo', caducidad: '03/2029', caducaEl: Date.now() + 9e10, fecha: Date.now() };
const a = await arrancar({ ls: { 'bussev.settings': { avisarVersion: false }, 'bussev.cards': [
  { num: '001234567812', name: 'Roja', color: '#d41c2b', holo: 'rayado', holoFuerza: 70, ultimo: u },
  { num: '001234567813', name: 'Antigua', brillo: true, ultimo: u },
] } });
const ev = (c) => a.w.eval(c);
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const $$ = (s) => [...a.w.document.querySelectorAll(s)];

// Las capas: el brillo de antes pasa a Holo; Rayado y Cosmos llevan además su dibujo; la intensidad va en la capa
await a.ir('#tarjeta', 700);
const [roja, antigua] = $$('.carrusel .tcard');
assert.ok(roja.querySelector('.tc-holo.h-rayado .patron .malla'), 'Rayado con su malla');
assert.equal(roja.querySelector('.tc-holo').style.getPropertyValue('--fuerza'), '0.70');
assert.ok(antigua.querySelector('.tc-holo.h-holo') && !antigua.querySelector('.patron'), 'el brillo viejo es ahora Holo (sin malla)');
assert.ok(!a.$('.tc-brillo'), 'ya no queda el brillo viejo');
// El brillo va por debajo de las letras y del marco
const hijos = [...roja.children].map((x) => x.className.baseVal ?? x.className);
assert.ok(hijos.findIndex((c) => /tc-holo/.test(c)) < hijos.findIndex((c) => /tc-top/.test(c)), 'debajo de las letras');
// La luz se mueve solo con variables de la capa (sin tocar la tarjeta)
ev(`luzHolo(document.querySelector('.carrusel .tcard'), 1, 0)`);
assert.match(roja.querySelector('.tc-holo').style.getPropertyValue('--gx'), /px$/);
// Purpurina: siempre igual para la misma tarjeta (según su número)
assert.equal(ev(`purpurinaHTML('001234567812')`), ev(`purpurinaHTML('001234567812')`));
assert.notEqual(ev(`purpurinaHTML('001234567812')`), ev(`purpurinaHTML('001234567899')`));
assert.equal((ev(`purpurinaHTML('1')`).match(/class="pp"/g) || []).length, 14);

// Darle la vuelta: en la tarjeta grande, tocar gira; por detrás saldo y caducidad
a.$('[data-open="001234567812"]').click();
await espera(700);
const caja = a.$('#t-flip'), giro = caja.firstElementChild;
assert.ok(caja.querySelector('.tc-reverso'), 'tiene reverso');
assert.match(caja.querySelector('.tc-reverso').textContent, /12,45/);
assert.match(caja.querySelector('.tc-reverso').textContent, /03\/2029/);
const toque = (x, y, x2 = x, y2 = y) => {
  caja.dispatchEvent(new a.w.MouseEvent('pointerdown', { bubbles: true, clientX: x, clientY: y }));
  if (x2 !== x || y2 !== y) caja.dispatchEvent(new a.w.MouseEvent('pointermove', { bubbles: true, clientX: x2, clientY: y2 }));
  caja.dispatchEvent(new a.w.MouseEvent('pointerup', { bubbles: true, clientX: x2, clientY: y2 }));
};
toque(100, 100);
assert.match(giro.style.transform, /rotateY\(180deg\)/, 'tocar le da la vuelta');
toque(100, 100);
assert.match(giro.style.transform, /rotateY\(0deg\)/, 'otro toque la vuelve a poner');
toque(100, 100, 160, 100);
assert.match(giro.style.transform, /rotateY\(0deg\)/, 'arrastrar no la gira');

// Personalizar → pestaña Brillo: elegir Cosmos, intensidad Fuerte y purpurina, sin volver a dibujar la tarjeta
a.$('#t-edit').click();
await espera(400);
const m = a.$('.modal');
assert.ok(m.querySelector('[data-tab="brillo"]'), 'pestaña Brillo');
assert.ok(m.querySelector('[data-panel="brillo"] [data-hl]') && !m.querySelector('[data-panel="tarjeta"] [data-hl]'), 'el brillo va en su pestaña, no mezclado con Tarjeta');
assert.equal(m.querySelectorAll('[data-hl]').length, 6, 'Ninguno, Holo, Cosmos, Rayado, Destello y Oro');
assert.ok(!m.querySelector('[data-opt="brillo"]') && !m.querySelector('[data-opt="purpurina"]'), 'sin los botones de antes');
assert.equal(m.querySelectorAll('[data-hf]').length, 3, 'Suave, Media y Fuerte');
const tarjetaPrevia = a.$('#c-prev .tcard');
m.querySelector('[data-hl="cosmos"]').click();
assert.ok(a.$('#c-prev .tc-holo.h-cosmos'), 'la vista previa lo enseña');
m.querySelector('[data-hf="70"]').click();
assert.equal(a.$('#c-prev .tc-holo').style.getPropertyValue('--fuerza'), '0.70');
const sw = m.querySelector('#c-purp'); sw.checked = true; sw.dispatchEvent(new a.w.Event('change', { bubbles: true }));
assert.ok(a.$('#c-prev .tc-purp'));
assert.equal(a.$('#c-prev .tcard'), tarjetaPrevia, 'la tarjeta no se ha vuelto a dibujar (sin parpadeos)');
m.querySelector('[data-hl=""]').click();
assert.ok(m.querySelector('#c-fuerza').hidden, 'sin brillo no hay intensidad');
m.querySelector('[data-hl="cosmos"]').click();
m.querySelector('#c-ok').click();
await espera(200);
const g = JSON.parse(a.w.localStorage.getItem('bussev.cards')).find((x) => x.num === '001234567812');
assert.equal(g.holo, 'cosmos'); assert.equal(g.holoFuerza, 70); assert.equal(g.purpurina, true);
assert.ok(!('brillo' in g));

// Copia de seguridad: la personalización de la tarjeta ya no se pierde al restaurar
const copia = JSON.parse(ev(`JSON.stringify(copia.crear())`));
const d = JSON.parse(ev(`JSON.stringify(copia.validar(${JSON.stringify(copia)}))`));
const c1 = d.cards.find((x) => x.num === '001234567812'), c2 = d.cards.find((x) => x.num === '001234567813');
assert.equal(c1.holo, 'cosmos'); assert.equal(c1.holoFuerza, 70); assert.equal(c1.purpurina, true);
assert.equal(c2.holo, 'holo', 'el brillo de antes también pasa');
const raro = JSON.parse(ev(`JSON.stringify(copia.validar({ app: 'BusSev', cards: [{ num: '001234567814', holo: '<script>', holoFuerza: 9999, marco: 'inventado', diseno: 'x' }] }))`)).cards[0];
// …ni el aspecto de las favoritas, ni los ajustes, ni los avisos de las tarjetas (y lo inventado no entra)
const cp = (o) => JSON.parse(ev(`JSON.stringify(copia.validar(${JSON.stringify({ app: 'BusSev', ...o })}))`));
const todo = cp({
  favs: [{ codigo: '194', nombre: 'X', alias: 'Casa', color: '#112233', emoji: 'casa', estilo: 'neon', grupo: 'Diario', compacta: true, ocultarDir: true, animar: true, lineas: ['27'] }, { codigo: '195', estilo: '<b>', emoji: '<i>' }],
  cards: [{ num: '001234567814', avisoSaldo: { on: true, importe: 4 }, avisoCaducidad: { on: true, dias: [15, 99] } }],
  settings: { theme: 'light', refresh: 45, fondo: 'crema', letra: 'lexend', avisosSilencio: false, silencioDesde: '22:30', mapaSevici: true, rutaMetro: true, escalaTexto: 1.35, sonidoAviso: 'bocina', saldoURL: 'https://malo.example/{num}', iconoApp: 'Neon', color: 'constructor', inventado: true, silencioHasta: '99:99' },
});
assert.deepEqual(todo.favs[0], { codigo: '194', nombre: 'X', alias: 'Casa', color: '#112233', lineas: ['27'], emoji: 'casa', estilo: 'neon', grupo: 'Diario', compacta: true, ocultarDir: true, animar: true });
assert.equal(todo.favs[1].estilo, 'clasico'); assert.equal(todo.favs[1].emoji, '');
assert.deepEqual(todo.cards[0].avisoSaldo, { on: true, importe: 4 }); assert.deepEqual(todo.cards[0].avisoCaducidad, { on: true, dias: [15] });
assert.deepEqual(todo.settings, { theme: 'light', refresh: 45, fondo: 'crema', letra: 'lexend', avisosSilencio: false, silencioDesde: '22:30', mapaSevici: true, rutaMetro: true, escalaTexto: 1.35, sonidoAviso: 'bocina' });
assert.equal(raro.holo, ''); assert.equal(raro.holoFuerza, 90); assert.equal(raro.marco, ''); assert.equal(raro.diseno, '');
assert.equal(a.errores.length, 0, a.errores.join('\n').slice(0, 2000));
console.log('OK acabados: holo/cosmos/rayado, purpurina, darle la vuelta, Personalizar y copia');
a.cerrar(); process.exit(0);
