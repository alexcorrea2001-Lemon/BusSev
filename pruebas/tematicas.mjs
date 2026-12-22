import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm';
import { arrancar } from './humo.mjs';
const R = process.argv[2];
process.on('uncaughtException', (e) => { console.log('EXCEPCIÓN', String(e.stack).split('\n').slice(0, 5).join(' | ')); process.exit(1); });
const favs = [{ codigo: '194', lineas: [] }];
const a = await arrancar({ ls: { 'bussev.favs': favs, 'bussev.settings': { tematicaAuto: false, tematica: 'semanasanta', avisarVersion: false } } });
const ev = (c) => new vm.Script(c).runInContext(a.dom.getInternalVMContext());
await a.espera(900);
const saludo = () => (a.$('#fav-fiesta')?.textContent || '').replace(/\s+/g, ' ').trim();
const raiz = a.w.document.documentElement;
assert.match(saludo(), /^Semana Santa.*Ver los desvíos de hoy/); assert.equal(a.$('.al-btn').getAttribute('href'), '#avisos');
// 1) Cambiar a Navidad en Ajustes y volver, sin cerrar la app
await a.ir('#ajustes-apariencia', 500);
a.$('[data-tem="navidad"]').click(); await a.espera(100);
assert.match(saludo(), /^Navidad/, 'el arco cambia al momento: ' + saludo());
await a.ir('#favoritas', 900);
assert.match(saludo(), /^Navidad/, 'y sigue bien al volver: ' + saludo()); assert.ok(!/Semana Santa/.test(saludo()));
for (const [t, esp] of [['halloween', /^Halloween/], ['feria', /^Feria de Abril/], ['normal', /^$/], ['expo', /Expo 92/]]) { await a.ir('#ajustes-apariencia', 400); a.$(`[data-tem="${t}"]`).click(); await a.ir('#favoritas', 700);
  assert.match(saludo(), esp, `${t}: ${saludo()}`); assert.equal(!!raiz.dataset.luces, !['normal', 'expo'].includes(t)); }
assert.equal(a.w.document.querySelectorAll('#fiesta img').length, 11, 'los dibujos de la Expo');
// 2) Días señalados por fecha
await a.ir('#ajustes-apariencia', 400); a.$('[data-tem="navidad"]').click(); await a.espera(100);
assert.ok(!a.$('#fiesta') && !a.$('#fiesta-cielo'), 'en Navidad no cae nada: solo el arco');
const dia = (y, m, d) => ev(`diaEspecial(new Date(${y}, ${m}, ${d}, 12))`);
assert.deepEqual([dia(2026, 11, 23), dia(2026, 11, 24), dia(2026, 11, 25), dia(2026, 11, 31), dia(2027, 0, 1), dia(2027, 0, 5), dia(2027, 0, 6)], [null, 'nochebuena', 'papanoel', 'nochevieja', 'anonuevo', null, 'reyes']);
const tf = (y, m, d) => ev(`tematicaPorFecha(new Date(${y}, ${m}, ${d}))`);
assert.deepEqual([tf(2026, 11, 25), tf(2027, 0, 6), tf(2027, 1, 28), tf(2027, 2, 25), tf(2027, 3, 14), tf(2027, 4, 27), tf(2027, 6, 26), tf(2027, 7, 15), tf(2027, 9, 31), tf(2027, 5, 1)],
  ['navidad', 'navidad', 'andalucia', 'semanasanta', 'feria', 'corpus', 'vela', 'virgen', 'halloween', 'normal']);
// Los dos festivos locales de 2026 y 2027 (miércoles de Feria y Corpus), según el BOJA
for (const f of ['2026-04-22', '2026-06-04', '2027-04-14', '2027-05-27']) assert.ok(ev(`festivosDe(${f.slice(0, 4)}).has('${f}')`), f);
ev(`settings.tematica = 'feria'`); assert.equal(dia(2026, 11, 25), null, 'con otra temática no hay día señalado');
ev(`settings.tematica = 'navidad'; applyTheme()`);
// Todas las fiestas tienen dibujo y colores completos, sin NaN
for (const k of ev(`Object.keys(ALUMBRADO).join()`).split(',')) {
  const v = ev(`escenaSVG('${k}')`); assert.ok(v.length > 300 && !/NaN|undefined/.test(v), k);
  assert.ok(ev(`ALUMBRADO['${k}'].light.length === 3 && ALUMBRADO['${k}'].dark.length === 3`), k);
}
// 3) La barra de horario: sale del horario oficial y de las reglas de Navidad
const sv = (y, m, d) => JSON.parse(ev(`JSON.stringify(servicioDelDia(new Date(${y}, ${m}, ${d}, 12)))`));
assert.deepEqual(sv(2026, 11, 24), { dia: [360, 1320], noche: [1320, 1560] });
assert.deepEqual([sv(2026, 11, 31).noche, sv(2026, 11, 25).dia[0]], [[1320, 1740], 540]);
const lab = sv(2026, 10, 17), dom = sv(2026, 10, 22);
assert.ok(lab.dia[0] >= 330 && lab.dia[0] <= 390 && lab.dia[1] >= 1380 && lab.dia[1] <= 1440 && dom.dia[0] > lab.dia[0], JSON.stringify([lab, dom]));
const barra = ev(`barraDiaHTML(new Date(2026, 11, 24, 12), new Date(2026, 11, 24, 16, 0))`);
assert.match(barra, /De día, 6:00 a 22:00/); assert.match(barra, /Noche, 22:00 a 2:00/); assert.match(barra, /<b style="left:50%">/, 'a las 16:00, en mitad del día de servicio (4:00 a 4:00)');
assert.equal(ev(`servicioEnUnaLinea(new Date(2026, 11, 24, 12))`), 'Última salida entre las 21:00 y las 21:30'); assert.equal(ev(`servicioEnUnaLinea(new Date(2027, 0, 1, 1))`), 'Nocturnas hasta las 5:00'); assert.equal(ev(`servicioEnUnaLinea(new Date(2027, 0, 6, 12))`), 'Horario de festivo');
// Sin luces: el horario del día sale en la tarjeta; con ellas, no se repite
ev(`globalThis._s = servicioHoyHTML; servicioHoyHTML = () => '<section class="card dia-carta">X</section>'; pintarFiesta()`); assert.equal(a.$('#fav-dia').textContent, '');
ev(`settings.felicitaciones = false; pintarFiesta()`); assert.equal(saludo(), ''); assert.equal(a.$('#fav-dia').textContent, 'X'); assert.ok(!raiz.classList.contains('con-arco'));
ev(`servicioHoyHTML = _s; settings.felicitaciones = true; pintarFiesta()`);
// Las bombillas se encienden una vez, no en cada repintado
await a.ir('#favoritas', 700); ev(`_encendido = ''; encender()`); assert.ok(a.$('.al.al-on')); ev(`document.querySelector('.al').classList.remove('al-on'); encender()`); assert.ok(!a.$('.al.al-on'));
a.$('.al h2').click(); assert.ok(a.$('.al.al-on'), 'al tocar el arco, otra vez');
// 4) Vista previa desde Ajustes
await a.ir('#ajustes-apariencia', 400);
const chip = (k) => a.$(`[data-dia="${k}"]`);
chip('papanoel').click(); await a.espera(100);
assert.equal(raiz.dataset.luces, 'papanoel'); assert.ok(a.$('.topbar #fiesta-cielo .f-cruza.izq svg'), 'trineo cruzando por la barra');
chip('nochevieja').click(); await a.espera(100); assert.ok(!a.$('#fiesta-cielo'), 'sin trineo en Nochevieja');
chip('reyes').click(); await a.espera(100); assert.ok(a.$('.topbar #fiesta-cielo .f-cruza:not(.izq)'), 'camellos');
for (const [k, n] of [['anonuevo', /^Año Nuevo/], ['corpus', /^Corpus Christi/], ['virgen', /^Virgen de los Reyes/]]) { await a.ir('#ajustes-apariencia', 400); chip(k).click(); await a.ir('#favoritas', 600); assert.match(saludo(), n, saludo()); }
await a.ir('#ajustes-apariencia', 400); chip('').click(); await a.espera(100);
await a.ir('#favoritas', 700); assert.match(saludo(), /^Navidad/);
// Desvíos en tus líneas: sale con las líneas de tus favoritas y «Entendido» lo quita
ev(`globalThis._c = BusSevBackend.cambiosLinea; BusSevBackend.cambiosLinea = (n) => (n === '22' ? { 1: { nuevas: ['1'], fuera: [] } } : null); pintarFiesta()`);
assert.match(a.$('#fav-dia').textContent, /Desvíos en tus líneas.*22/s); assert.equal(a.$('#fav-dia a').getAttribute('href'), '#linea-22');
a.$('[data-desvios-ok]').click(); ev(`document.getElementById('fav-dia').__h = null; pintarFiesta()`); assert.ok(!/Desvíos/.test(a.$('#fav-dia').textContent), 'no vuelve si nada cambia');
ev(`BusSevBackend.cambiosLinea = _c`);
// 5) Vehículos de fiesta
ev(`settings.vehiculosFiesta = true`);
for (const [t, n] of [['normal', 1], ['halloween', 5], ['navidad', 11], ['feria', 8], ['semanasanta', 8]]) {
  ev(`settings.tematica = ${JSON.stringify(t)}; applyTheme()`);
  const vistos = new Set();
  for (let k = 0; k < 300; k++) { const src = ev(`busImg('bus${k}')`); vistos.add(src); assert.ok(fs.existsSync(R + 'www' + src), 'falta ' + src);
    const num = Number(src.match(/-(\d+)\.webp$/)[1]); assert.equal(ev(`busMiraIzq('bus${k}')`), (t === 'halloween' && num >= 3) || t === 'feria', `${src} orientación`); }   // los coches de caballos miran a la izquierda
  assert.equal(vistos.size, n, `${t}: ${vistos.size} dibujos distintos`);
}
ev(`settings.tematica = 'feria'; applyTheme()`); assert.match(ev(`cargandoHTML('x')`), /cg-bus[^>]*data-izq/, 'la animación de carga da la vuelta al coche de caballos');
ev(`settings.tematica = 'corpus'; applyTheme()`); assert.equal(ev(`busImg('x')`), '/img/fiesta/normal-1.webp', 'los días sueltos, el autobús de siempre');
ev(`settings.tematica = 'normal'; applyTheme()`); assert.equal(ev(`busImg('x')`), '/img/fiesta/normal-1.webp');
ev(`settings.vehiculosFiesta = false; applyTheme()`); assert.equal(ev(`busImg('x')`), '/img/buses/normal.webp');
await a.ir('#ajustes-apariencia', 400); assert.match(a.w.document.body.textContent, /coches de miedo en Halloween/); assert.match(a.w.document.body.textContent, /Butano/);
assert.equal(a.errores.length, 0, a.errores.join('\n').slice(0, 600));
console.log('OK temáticas, días especiales y vehículos');
a.cerrar(); process.exit(0);
