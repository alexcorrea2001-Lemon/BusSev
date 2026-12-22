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
await a.ir('#linea-29', 1500); assert.match(a.$('#l-horario').textContent, /paradas/);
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
const real = ev('({ esp: BUSSEV_DATA.esp, de: BUSSEV_DATA.espDe, a: BUSSEV_DATA.espA })');
ev(`Object.assign(BUSSEV_DATA, ${JSON.stringify({ esp: D.esp, espDe: D.espDe, espA: D.espA })})`);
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
ev(`Object.assign(BUSSEV_DATA, { esp: undefined, espDe: undefined, espA: undefined })`);
assert.equal(h(2027, 2, 1, 12), '07:15 23:00 dom', 'el 28 de febrero de 2027 es domingo: el festivo pasa al lunes 1 de marzo');
// Horario por parada con un día que solo guarda el número de otro igual
const hh = fs.readFileSync(`${TMP}/gtfs/calendar_data.js.horarios.js`, 'utf8'); const HH = JSON.parse(hh.slice(hh.indexOf('{'), hh.lastIndexOf('}') + 1));
HH.l['M1|1'] = { m: [0, 5], v: [[60, 10], [], [], [], 0, []] };
ev(`globalThis.HH = ${JSON.stringify(HH)}; globalThis._m = window.BUSSEV_METRO; window.BUSSEV_METRO = { horarios: HH, recorridos: [] }`);
assert.equal(ev(`JSON.stringify(horarioDe('M1|1', new Date(2026, 11, 24, 12)).viajes)`), '[[60,0,1],[70,0,1]]');
ev(`window.BUSSEV_METRO = _m; Object.assign(BUSSEV_DATA, ${JSON.stringify({ esp: real.esp, espDe: real.de, espA: real.a })})`);
assert.equal(a.errores.length, 0, a.errores.join('\n'));
console.log('OK horas de hoy:', a.$('#l-horario').textContent);
a.cerrar(); process.exit(0);
