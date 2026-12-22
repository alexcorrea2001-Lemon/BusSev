// Actualizar tiene que preguntar de verdad a TUSSAM: con «cada 30 s» se pedía cada 60, y ⟳ enseñaba lo mismo con otra hora.
// Y Favoritas no puede ir acumulando escuchas de toques cada vez que se entra.
import assert from 'node:assert/strict';
import { arrancar } from './humo.mjs';
const a = await arrancar({ hash: '#parada-194', ls: { 'bussev.settings': { avisarVersion: false }, 'bussev.favs': [{ codigo: '194', nombre: 'Prado' }] } });
const n = () => a.peticiones.filter((p) => /tiempos\/194/.test(p.url)).length;
await a.espera(1500);
const antes = n(); assert.ok(antes >= 1);
await a.espera(1500);
a.$('#btn-refresh').click(); await a.espera(900);
assert.equal(n(), antes + 1, '⟳ pide tiempos nuevos');
for (let i = 0; i < 6; i++) { await a.ir('#lineas', 60); await a.ir('#favoritas', 60); }
const veces = await a.w.eval(`(async () => { let n = 0; const o = avisos.cancelar; avisos.cancelar = async () => { n++; }; const b = document.createElement('button'); b.dataset.avDel = '1'; document.querySelector('#view-favoritas').appendChild(b); b.click(); await new Promise((r) => setTimeout(r, 100)); avisos.cancelar = o; return n; })()`);
assert.equal(veces, 1, '«Quitar aviso» se ejecuta una vez');
console.log('OK refresco real');
process.exit(0);
