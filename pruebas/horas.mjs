import assert from 'node:assert/strict'; import vm from 'node:vm'; import fs from 'node:fs';
import { arrancar } from './humo.mjs';
const TMP = process.env.PRUEBAS_TMP || (await import('node:os')).tmpdir();
process.on('uncaughtException', (e) => { console.log('EXCEPCIÓN', String(e.stack).split('\n').slice(0, 4).join(' | ')); process.exit(1); });
const a = await arrancar(); await a.espera(500);
const ev = (c) => new vm.Script(c).runInContext(a.dom.getInternalVMContext());
const txt = fs.readFileSync(`${TMP}/gtfs/calendar_data.js`, 'utf8'); const D = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1));
const l = D.lineas.find((x) => x.numero === '29'); ev(`globalThis.L29 = ${JSON.stringify(l)}`);
const h = (y, m, d, hh, mm = 0, s = 1) => ev(`(() => { const r = horasHoy(L29, ${s}, new Date(${y}, ${m}, ${d}, ${hh}, ${mm})); return [r.ini, r.fin, r.tipo].join(' '); })()`);
assert.equal(h(2026, 10, 17, 10), '06:00 23:30 mar', 'martes');
assert.equal(h(2026, 10, 20, 22), '06:00 01:30 vie', 'viernes');
assert.equal(h(2026, 10, 21, 2), '06:00 01:30 vie', 'madrugada del sábado = viernes');
assert.equal(h(2026, 10, 21, 12), '06:30 00:15 sab', 'sábado');
assert.equal(h(2026, 10, 22, 12), '07:15 23:00 dom', 'domingo');
assert.equal(h(2026, 11, 8, 12), '07:15 23:00 dom', 'martes 8 de diciembre festivo = domingo');
assert.equal(h(2026, 10, 17, 10, 0, 2), '06:10 23:40 mar', 'vuelta');
// Datos antiguos (sin «horario»): lo de siempre
ev(`globalThis.VIEJA = { hora_inicio_ida: '06:01', hora_fin_ida: '23:01' }`);
assert.equal(ev(`(() => { const r = horasHoy(VIEJA, 1, new Date(2026, 10, 21, 12)); return r.ini + ' ' + r.fin; })()`), '06:01 23:01');
// Búho que solo circula viernes y sábado: el lunes «no circula»
ev(`globalThis.BUHO = { horario: { vie: [['00:30', '05:30'], null], sab: [['00:30', '05:30'], null] } }`);
assert.equal(ev(`horasHoy(BUHO, 1, new Date(2026, 10, 23, 12)).noHoy`), true);
assert.equal(ev(`horasHoy(BUHO, 1, new Date(2026, 10, 21, 1)).ini`), '00:30', 'madrugada del sábado: el del viernes');
// Pantalla de la línea con los datos reales (sin «horario» todavía): sigue funcionando
await a.ir('#linea-29', 1500); assert.match(a.$('#l-horario').textContent, /[Pp]rimer bus|circula/); assert.match(a.$('#l-npar').textContent, /paradas/);
// Cómo se dice el último: toda la noche (la 29 en fin de semana), de madrugada, o normal
const ult = (ini, fin) => ev(`textoUltimo({ ini: '${ini}', fin: '${fin}' }).txt`);
assert.equal(ult('05:18', '05:00'), 'circula toda la noche');
assert.equal(ult('05:18', '02:00'), 'último 02:00 (de madrugada)');
assert.equal(ult('06:00', '00:19'), 'último 00:19');
assert.equal(ult('06:00', '23:30'), 'último 23:30');
assert.equal(ult('00:15', '05:35'), 'último 05:35', 'búho');
// La lista de líneas enseña la línea entera (los dos sentidos), no solo la ida: la 60 sale de un extremo hasta las 21:08 y del otro hasta las 22:00
ev(`globalThis.L60 = { horario: { sab: [['09:00', '21:08'], ['09:26', '22:00']], lun: [['07:00', '21:03'], ['07:19', '22:00']] } }`);
const hl = (dia) => ev(`(() => { const r = horasLinea(L60, new Date(2026, 11, ${dia}, 12)); return r.ini + ' ' + r.fin; })()`);
assert.equal(hl(12), '09:00 22:00', 'sábado 12 de diciembre');
assert.equal(hl(14), '07:00 22:00', 'lunes 14');
ev(`globalThis.LM = { horario: { lun: [['06:00', '23:31'], ['06:12', '00:00']] } }`);
assert.equal(ev(`(() => { const r = horasLinea(LM, new Date(2026, 11, 14, 12)); return r.ini + ' ' + r.fin; })()`), '06:00 00:00', 'las 00:00 son más tarde que las 23:31');
ev(`globalThis.LN = { horario: { lun: [null, ['06:00', '22:10']] } }`);
assert.equal(ev(`horasLinea(LN, new Date(2026, 11, 14, 12)).fin`), '22:10', 'si un sentido no circula, vale el otro');
assert.equal(ev(`horasLinea({ horario: { sab: [['09:00', '21:00'], ['09:00', '21:00']] } }, new Date(2026, 11, 14, 12)).noHoy`), true, 'hoy no circula');
// Días especiales: manda el calendario oficial (aquí, el del GTFS inventado)
const real = ev('BUSSEV_DATA.esp');
ev(`Object.assign(BUSSEV_DATA, ${JSON.stringify({ esp: D.esp })})`);
assert.equal(h(2026, 11, 24, 12), '06:00 20:30 e1', 'Nochebuena');
assert.equal(h(2026, 11, 25, 1), '06:00 20:30 e1', 'la madrugada del 25 es todavía Nochebuena');
assert.equal(h(2026, 11, 25, 12), '16:00 23:00 e2', 'Navidad');
assert.equal(h(2027, 0, 6, 12), '07:15 23:00 dom', 'Reyes');
assert.equal(h(2026, 11, 22, 12), '06:00 23:30 mar', 'otro servicio con el mismo horario: día normal');
const serv = (y, m, d) => ev(`servicioHoyHTML(new Date(${y}, ${m}, ${d}, 9))`).replace(/<svg.*?<\/svg>/, '').replace(/<[^>]+>/g, ' ');
assert.match(serv(2026, 11, 24), /Nochebuena: horario especial/);
assert.match(serv(2027, 0, 6), /Hoy es festivo/);
assert.equal(serv(2026, 11, 22), '');
assert.equal(ev(`nombreTipo('e1', new Date(2026, 11, 24, 12))`), 'Horario especial de Nochebuena');
ev(`Object.assign(BUSSEV_DATA, { esp: undefined })`);
assert.equal(h(2027, 2, 1, 12), '07:15 23:00 dom', 'el 28 de febrero de 2027 es domingo: el festivo pasa al lunes 1 de marzo');
// Si el calendario oficial no trae la Navidad (el de TUSSAM no la trae), vale lo que TUSSAM anuncia cada año
const hr = (n, y, m, d, hh, s = 1) => ev(`(() => { const r = horasHoy(lineaFor('${n}'), ${s}, new Date(${y}, ${m}, ${d}, ${hh})); return r.ini + ' · ' + textoUltimo(r).txt; })()`);
assert.equal(hr('27', 2026, 11, 24, 12).split(' · ')[1], 'última salida entre las 21:00 y las 21:30');
assert.equal(hr('27', 2026, 11, 25, 1).split(' · ')[1], 'última salida entre las 21:00 y las 21:30', 'la madrugada del 25 sigue siendo el 24');
assert.equal(hr('03', 2026, 11, 31, 12).split(' · ')[1], 'última salida entre las 20:45 y las 21:00');
assert.equal(hr('A1', 2026, 11, 24, 12), '22:00 · última salida del Prado a las 02:00');
assert.equal(hr('A1', 2026, 11, 31, 12), '22:00 · última salida del Prado a las 05:00');
assert.equal(hr('C5', 2026, 11, 24, 12), '10:25 · última salida entre las 21:00 y las 21:30');
assert.match(hr('27', 2026, 11, 25, 12), /^09:00 · último 23:/); assert.match(hr('27', 2027, 0, 1, 12), /^09:00 /);
assert.doesNotMatch(hr('27', 2026, 11, 23, 12), /última salida/); assert.match(hr('27', 2027, 0, 6, 12), /^0[67]:/, 'Reyes: festivo normal');
assert.match(serv(2026, 11, 24), /Nochebuena: horario especial.*hacia las 22:00/); assert.match(serv(2026, 11, 25), /Navidad: horario especial.*9:00/);
ev(fs.readFileSync(process.argv[2] + 'www/horarios.js', 'utf8'));
const vi = (k, y, m, d) => JSON.parse(ev(`JSON.stringify((() => { const h = horarioDe('${k}', new Date(${y}, ${m}, ${d}, 12)); return h.viajes.map(([s, a]) => s + h.m[a]); })())`));
assert.ok(Math.max(...vi('27|1', 2026, 11, 24)) <= 1260 && vi('27|1', 2026, 11, 24).length > 40, 'el 24, ningún viaje después de las 21:00');
assert.ok(Math.max(...vi('27|1', 2026, 11, 23)) > 1380); assert.ok(Math.min(...vi('27|1', 2026, 11, 25)) >= 540);
assert.ok(Math.max(...vi('A1|1', 2026, 11, 31)) > 1620 && Math.max(...vi('A1|1', 2026, 11, 24)) <= 1560);
ev(fs.readFileSync(process.argv[2] + 'www/metro.js', 'utf8'));
assert.ok(Math.max(...vi('M1|1', 2026, 11, 24)) <= 1275, 'metro el 24: último a las 21:15'); assert.ok(Math.max(...vi('M1|1', 2026, 11, 23)) >= 1380);
assert.ok(Math.min(...vi('M1|1', 2027, 0, 1)) < 540, 'el 1 el metro no espera a las 9');
ev(`Object.assign(BUSSEV_DATA, { esp: undefined })`);
// Los dos festivos locales de 2026 y 2027 (miércoles de Feria y Corpus), según el BOJA
for (const f of ['2026-04-22', '2026-06-04', '2027-04-14', '2027-05-27']) assert.ok(ev(`festivosDe(${f.slice(0, 4)}).has('${f}')`), f);
// Horario por parada con un día que solo guarda el número de otro igual
const hh = fs.readFileSync(`${TMP}/gtfs/calendar_data.js.horarios.js`, 'utf8'); const HH = JSON.parse(hh.slice(hh.indexOf('{'), hh.lastIndexOf('}') + 1));
HH.l['M1|1'] = { m: [0, 5], v: [[60, 10], [], [], [], 0, []] };
ev(`globalThis.HH = ${JSON.stringify(HH)}; globalThis._m = window.BUSSEV_METRO; window.BUSSEV_METRO = { horarios: HH, recorridos: [] }`);
assert.equal(ev(`JSON.stringify(horarioDe('M1|1', new Date(2026, 11, 24, 12)).viajes)`), '[[60,0,1],[70,0,1]]');
ev(`window.BUSSEV_METRO = _m; BUSSEV_DATA.esp = ${JSON.stringify(real) || 'undefined'}`);
assert.equal(a.errores.length, 0, a.errores.join('\n'));
console.log('OK horas de hoy:', a.$('#l-horario').textContent);
a.cerrar(); process.exit(0);
