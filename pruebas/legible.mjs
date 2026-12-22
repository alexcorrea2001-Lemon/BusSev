// El color de la app usado en letras se tiene que leer con TODOS los colores y fondos (con los pasteles en claro no se leía),
// y los textos de TUSSAM salen con sus tildes también en los recorridos.
import assert from 'node:assert/strict';
import { arrancar } from './humo.mjs';
const a = await arrancar({ ls: { 'bussev.settings': { avisarVersion: false, tematicaAuto: false } } });
const malos = JSON.parse(a.w.eval(`(() => {
  const n = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((k) => (k <= 0.03928 ? k / 12.92 : ((k + 0.055) / 1.055) ** 2.4));
  const lum = (h) => { const [r, g, b] = n(h); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const con = (x, y) => (Math.max(lum(x), lum(y)) + 0.05) / (Math.min(lum(x), lum(y)) + 0.05);
  const malos = [];
  for (const theme of ['light', 'dark']) for (const fondo of ['', ...Object.keys(FONDOS)]) for (const color of Object.keys(PALETTES)) {
    Object.assign(settings, { theme, fondo, color }); applyTheme();
    const c = document.documentElement.style.getPropertyValue('--accent-txt');
    if (con(c, superficie) < 4.45) malos.push([theme, fondo, color, c, con(c, superficie).toFixed(2)].join(' '));
  }
  return JSON.stringify(malos);
})()`));
assert.equal(malos.join('\n'), '');
const r = await a.w.eval(`getRuta('13').then((r) => r[2].at(-1).nombre + '|' + r[1].at(-1).nombre)`);
assert.match(r, /Hércules/); assert.match(r, /Hiperión/);
console.log('OK letras legibles y tildes');
process.exit(0);
