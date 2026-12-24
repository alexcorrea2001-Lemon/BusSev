// Con prisas y con datos viejos: tocar antes de que cargue el mapa, y abrir líneas cuando los datos oficiales han caducado
import assert from 'node:assert/strict';
import { arrancar } from './humo.mjs';
const ls = { 'bussev.settings': { avisarVersion: false, consejos: false } };
// 1) La librería del mapa tarda: la lista de paradas sale igual, y los botones no dan error
let a = await arrancar({ ls });
a.w.eval('cargarMapa = () => new Promise(() => {})');
await a.ir('#linea-27', 400);
const paradas = () => a.w.document.querySelectorAll('#l-stops a').length;
assert.ok(paradas() > 10, 'las paradas salen sin esperar al mapa');
a.$('#l-buses').click(); const b2 = a.w.document.querySelectorAll('[data-s]')[1]; b2.click(); await a.espera(200);
assert.equal(b2.getAttribute('aria-pressed'), 'true'); assert.ok(paradas() > 10);
assert.deepEqual(a.errores, []); a.cerrar();
// 2) Datos oficiales caducados y TUSSAM lento: la línea se abre al momento con lo que hay (antes, en blanco hasta 25 s)
a = await arrancar({ ls, hoy: '2027-03-02T10:00', lento: 4000 });
assert.equal(a.w.BusSevBackend.caducados(), true);
await a.ir('#linea-27', 700); assert.ok(paradas() > 10, 'con los datos caducados también'); a.cerrar();
// 3) Lo guardado en el móvil es de otra clase (copia dañada): la app arranca igual
a = await arrancar({ ls: { 'bussev.favs': 'x', 'bussev.cards': 7, 'bussev.settings': 'null', 'bussev.energia': [] } });
for (const h of ['#favoritas', '#tarjeta', '#parada-194', '#avisos']) { await a.ir(h, 300); assert.ok(a.w.document.querySelector('.view[data-active="1"]').textContent.trim().length > 15, h); }
assert.deepEqual(a.errores, []);
a.cerrar();
// 4) La copia de seguridad lleva los avisos que se repiten, y no acepta cosas raras
const nat = []; const capacitor = { isNativePlatform: () => true, isPluginAvailable: () => true, nativePromise: async (p, m, d) => { nat.push([m, d]); return m === 'checkPermissions' || m === 'requestPermissions' ? { display: 'granted' } : {}; }, Plugins: {} };
const regla = { id: 5, codigo: '194', linea: '22', parada: 'P', destino: 'PRADO', antes: 5, hora: 480, dias: [true, false, false, false, false, false, false] };
a = await arrancar({ ls: { ...ls, 'bussev.avisosRep': [regla] }, capacitor });
const J = (c) => JSON.parse(a.w.eval(`JSON.stringify(${c})`));
assert.equal(J('copia.crear()').repetidos.length, 1);
assert.deepEqual(J(`copia.validar({ app: 'BusSev', repetidos: [${JSON.stringify(regla)}, { codigo: '<b>', linea: '22' }, 7] })`).repetidos.map((r) => [r.codigo, r.hora, r.id]), [['194', 480, undefined]]);
assert.equal(J(`copia.validar({ app: 'BusSev' })`).repetidos, null, 'copia antigua: no toca los que haya');
nat.length = 0; await a.w.eval(`copia.aplicar(copia.validar(copia.crear()))`);
assert.deepEqual(nat.filter(([m]) => /epeti/.test(m)).map(([m]) => m), ['quitarRepetido', 'repetirLlegada']); assert.equal(J('repetidos.list()').length, 1);
a.cerrar();
// 5) Batería: tras un minuto sin tocar, los adornos de la fiesta se paran; al tocar, siguen
a = await arrancar({ ls }); const html = a.w.document.documentElement;
a.w.eval('ultimoToque = Date.now() - 61000'); await a.espera(10500); assert.ok(html.classList.contains('reposo'), 'se paran');
a.w.dispatchEvent(new a.w.Event('pointerdown')); assert.ok(!html.classList.contains('reposo'), 'siguen al tocar');
console.log('prisas y datos viejos: bien'); process.exit(0);
