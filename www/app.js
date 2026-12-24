/* BusSev — app Android para los autobuses de TUSSAM (Sevilla).
   Datos: backend.js (paradas incluidas + tiempos directos de TUSSAM).
   Mapa: MapLibre + OpenFreeMap (sin clave), recorridos por calle de recorridos.js. */
'use strict';

/* ================================================================== */
/* Almacenamiento y ajustes                                            */
/* ================================================================== */
/* Mensaje de error para enseñar: los fallos de conexión del navegador llegan en inglés («Failed to fetch»…) */
function textoError(e, porDefecto = 'Ha fallado algo. Inténtalo otra vez.') {
  const m = String(e?.message ?? e ?? '').trim();
  if (!m) return porDefecto;
  if (/failed to fetch|networkerror|network request failed|load failed|net::|err_|internet connection|offline|unable to resolve host|failed to connect|timed? ?out|timeout|socket|unexpected end of stream|connection (reset|refused|abort)/i.test(m)) return 'Sin conexión: revisa los datos o el wifi e inténtalo otra vez.';
  if (/^[\x00-\x7F]*$/.test(m) && !/[áéíóúñ¿¡]/i.test(m) && /\b(the|failed|cannot|unable|undefined|exception|is not|was not)\b/i.test(m)) return porDefecto;   // mensaje técnico en inglés
  return m;
}
window.textoError = textoError;

const store = {
  get(k, d) {
    try {
      const t = localStorage.getItem('bussev.' + k);
      if (t == null) return d;
      const v = JSON.parse(t);
      // Se esperaba una lista o un objeto y hay otra cosa (copia de seguridad dañada): se usa lo de fábrica
      if (d && typeof d === 'object' && (!v || typeof v !== 'object' || Array.isArray(v) !== Array.isArray(d))) return d;
      return v;
    } catch { return d; }
  },
  set(k, v) { try { localStorage.setItem('bussev.' + k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } },
};
const DEFAULTS = {
  theme: 'dark', color: 'rojo', refresh: 30, liveLines: true, mapStyle: 'tema',
  tematicaAuto: true, felicitaciones: true, datosInternet: true, tematica: 'normal', cieloSevilla: false, favsCerca: false, consejos: true, ahorroBateria: 'auto', ahorroDatos: 'auto',
  voz: false, vozAuto: false, letraGrande: false, escalaTexto: 1.22, altoContraste: false, menosAnimaciones: false, vibrar: true, botonesGrandes: false,
  modoSencillo: false,
  revisarCada: 3, avisosTussam: 'mias', avisosSilencio: true, silencioDesde: '23:00', silencioHasta: '08:00', avisosResumen: true, avisosTarjetas: true, avisosParada: true, avisosLinea: true, saldoURL: '', tiemposServidor: false, fondo: '', vehiculosFiesta: false, avisarVersion: true,
};
const settings = { ...DEFAULTS, ...store.get('settings', {}) };
if (!['oscuro', 'claro', 'tema', 'satelite'].includes(settings.mapStyle)) settings.mapStyle = 'tema';
/* 2.8.0: el mapa sigue al tema (claro con el tema claro). Antes venía «Oscuro» de fábrica, así que se cambia una vez;
   si después eliges «Oscuro» a mano, se respeta. */
if (!store.get('mapaTema', false)) {
  store.set('mapaTema', true);
  if (settings.mapStyle === 'oscuro') { settings.mapStyle = 'tema'; if (store.get('settings', null)) store.set('settings', settings); }
}
if (settings.fondo === 'niebla') settings.fondo = 'azulejo';
if (settings.fondo === 'cafe') settings.fondo = 'pizarra';   // el fondo «Café» ya no está: pasa al oscuro neutro
if (settings.color === 'azulejo') settings.color = 'azul';
const saveSettings = () => store.set('settings', settings);

// [acento, acento suave, texto sobre acento] para tema claro y oscuro
const PALETTES = {
  rojo:    { label: 'Rojo',    light: ['#d41c2b', '#fce6e8', '#ffffff'], dark: ['#ff4f5b', '#3a1a1e', '#ffffff'] },
  azul:    { label: 'Azul',    light: ['#1f4fbf', '#e3eafb', '#ffffff'], dark: ['#7d9fff', '#1f2b4f', '#0b0f1a'] },
  verde:   { label: 'Verde',   light: ['#12805c', '#ddf3ea', '#ffffff'], dark: ['#3fcb97', '#14352a', '#06140f'] },
  morado:  { label: 'Morado',  light: ['#6a3fc4', '#eee7fb', '#ffffff'], dark: ['#b294ff', '#2a2148', '#130b26'] },
  naranja: { label: 'Naranja', light: ['#c75a00', '#fbebdc', '#ffffff'], dark: ['#ff9e4f', '#3a2614', '#1f1000'] },
  grafito: { label: 'Grafito', light: ['#2b3445', '#e6e9ef', '#ffffff'], dark: ['#d0d6e2', '#2a2f3a', '#111318'] },
  rosa:    { label: 'Rosa',    light: ['#c2185b', '#fbe4ee', '#ffffff'], dark: ['#ff79b0', '#3b1a2a', '#2a0716'] },
  turquesa:{ label: 'Turquesa',light: ['#00838f', '#dcf3f5', '#ffffff'], dark: ['#4dd0e1', '#123236', '#002a2f'] },
  // Pasteles (texto oscuro encima para que se lea bien)
  rosaP:   { label: 'Rosa pastel',     pastel: true, light: ['#f2a7c3', '#fdeef4', '#3d0f22'], dark: ['#f5b5cd', '#3a2430', '#2a0b18'] },
  menta:   { label: 'Menta',           pastel: true, light: ['#8fd8bf', '#e6f8f1', '#0d3a2c'], dark: ['#9de3ca', '#1d3a31', '#0b2a20'] },
  lavanda: { label: 'Lavanda',         pastel: true, light: ['#b9a6f0', '#f1edfd', '#24164d'], dark: ['#c6b6f6', '#2c2645', '#1a1036'] },
  celeste: { label: 'Celeste',         pastel: true, light: ['#8cc8f0', '#e8f4fc', '#0c2f48'], dark: ['#9fd3f5', '#1d3242', '#0a2233'] },
  melocoton:{ label: 'Melocotón',      pastel: true, light: ['#f7b98b', '#fef0e5', '#4a2209'], dark: ['#f9c6a0', '#3d2a1d', '#2e1606'] },
  limon:   { label: 'Limón',           pastel: true, light: ['#e8d566', '#fbf7dc', '#3a3200'], dark: ['#efe08a', '#3a3620', '#2a2400'] },
};
/* Colores de fondo (además del blanco y el negro de siempre) */
const FONDOS = {
  crema:   { label: 'Crema',        base: 'light', bg: '#f7f1e6', surface: '#fffaf1', s2: '#efe6d6', line: '#e4d8c3', muted: '#6d6457' },
  azulejo: { label: 'Azulejos',     base: 'light', bg: '#f6f0e1', surface: '#fffcf5', s2: '#ece4d0', line: '#ddd2b8', muted: '#5d6478', patron: true },
  salvia:  { label: 'Salvia',       base: 'light', bg: '#edf3ee', surface: '#fafdfb', s2: '#dfeae2', line: '#d0dfd4', muted: '#56665a' },
  rosado:  { label: 'Rosado',       base: 'light', bg: '#f8eef1', surface: '#fffafb', s2: '#f0e1e6', line: '#e8d3da', muted: '#6c5960' },
  noche:   { label: 'Azul noche',   base: 'dark',  bg: '#0d1422', surface: '#162033', s2: '#1f2b42', line: '#2a3853', muted: '#93a0b8' },
  pizarra: { label: 'Pizarra',      base: 'dark',  bg: '#1a1d21', surface: '#24282e', s2: '#2e333a', line: '#3a4048', muted: '#a0a7b1' },
  bosque:  { label: 'Bosque',       base: 'dark',  bg: '#0f1712', surface: '#18241c', s2: '#213027', line: '#2c3e33', muted: '#98ab9e' },
  vino:    { label: 'Vino',         base: 'dark',  bg: '#1a0f13', surface: '#26171d', s2: '#322028', line: '#432b35', muted: '#b79aa6' },
  negro:   { label: 'Negro puro',   base: 'dark',  bg: '#000000', surface: '#0e0e10', s2: '#18181b', line: '#26262b', muted: '#9a9aa3' },
};
/* «Como mi móvil»: Android 12+ da los colores de tu fondo de pantalla. Se guardan para que al abrir no parpadee. */
async function colorDelMovil() {
  try {
    if (!window.Capacitor?.isPluginAvailable?.('BusSevApariencia')) return;
    const r = await window.Capacitor.nativePromise('BusSevApariencia', 'colorSistema', {});
    if (!/^#[0-9A-F]{6}$/i.test(r?.a600 || '')) return;
    const nuevo = { label: 'Como mi móvil', movil: true, light: [r.a600, r.a100, '#ffffff'], dark: [r.a200, r.a800, r.a900] };
    const antes = JSON.stringify(PALETTES.movil || null);
    PALETTES.movil = nuevo;
    store.set('colorMovil', nuevo);
    if (antes !== JSON.stringify(nuevo)) { applyTheme(); if (active?.name === 'ajustes') active.rerender?.(); }
  } catch { /* móvil sin colores del sistema */ }
}
setTimeout(colorDelMovil, 600);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(colorDelMovil, 800); });   // por si has cambiado el fondo de pantalla
// Temáticas: colores de la app y autobús del mapa (dibujos del usuario en /img/buses)
const TEMATICAS = {
  normal:      { nombre: 'Normal', bus: 'normal' },
  navidad:     { nombre: 'Navidad', bus: 'navidad', light: ['#c8102e', '#fbe3e6', '#ffffff'], dark: ['#ff4d5e', '#3d1418', '#ffffff'] },
  semanasanta: { nombre: 'Semana Santa', bus: 'semanasanta', light: ['#5b2a86', '#efe6f7', '#ffffff'], dark: ['#c39be8', '#2a1a3d', '#140a20'] },
  feria:       { nombre: 'Feria de Abril', bus: 'feria', light: ['#0f8a3c', '#dff3e6', '#ffffff'], dark: ['#3ccf76', '#12301e', '#04140a'] },
  halloween:   { nombre: 'Halloween', bus: 'halloween', light: ['#e86a00', '#fdebd9', '#ffffff'], dark: ['#ff8a1f', '#3a220d', '#1a0d00'] },
  expo:        { nombre: 'Expo 92', bus: 'Expo', light: ['#0d6fc0', '#e0effa', '#ffffff'], dark: ['#5cb4f0', '#10283c', '#06131e'] },
};
/* Domingo de Resurrección (algoritmo de Meeus/Jones/Butcher) */
function pascua(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, mes - 1, dia);
}
/* Fechas de cada temática para un año (la Feria se calcula: del sábado 13 días después de Pascua al sábado siguiente) */
function fechasTematicas(y) {
  const p = pascua(y), dd = (n) => new Date(p.getFullYear(), p.getMonth(), p.getDate() + n);
  return {
    semanasanta: [dd(-9), dd(0)],
    feria: [dd(13), dd(20)],
    halloween: [new Date(y, 9, 25), new Date(y, 10, 1)],
    navidad: [new Date(y, 11, 1), new Date(y + 1, 0, 6)],
  };
}
function tematicaPorFecha(d = new Date()) {
  const hoy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  for (const y of [d.getFullYear() - 1, d.getFullYear()]) {
    for (const [k, [ini, fin]] of Object.entries(fechasTematicas(y))) if (hoy >= ini && hoy <= fin) return k;
  }
  return 'normal';
}
const tematicaActiva = () => (settings.modoSencillo ? 'normal' : pruebaDia ? 'navidad' : (settings.tematicaAuto ? tematicaPorFecha() : (TEMATICAS[settings.tematica] ? settings.tematica : 'normal')));
/* Días especiales dentro de la Navidad: el día de Navidad (Papá Noel), Nochevieja, Año Nuevo y Reyes.
   Cambian el saludo de Favoritas y la decoración (trineo, fuegos artificiales, camellos…). */
const DIAS_NAVIDAD = { '12-25': 'papanoel', '12-31': 'nochevieja', '01-01': 'anonuevo', '01-06': 'reyes' };
const _AZUL_ORO = { light: ['#2b4a9b', '#e3e9f8', '#ffffff'], dark: ['#f3c14b', '#2c2a1c', '#241a00'] };
const COLOR_DIA = { nochevieja: _AZUL_ORO, anonuevo: _AZUL_ORO, reyes: { light: ['#7a2a8e', '#f3e3f7', '#ffffff'], dark: ['#d59bf0', '#33203f', '#1d0a28'] } };
let pruebaDia = null;   // vista previa desde Ajustes: no se guarda (se quita al cerrar la app)
function diaEspecial(d = new Date()) {
  if (tematicaActiva() !== 'navidad') return null;
  if (pruebaDia) return pruebaDia;
  return DIAS_NAVIDAD[`${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`] || null;
}
/* Festivos de Sevilla: nacionales, de Andalucía, Jueves y Viernes Santo y los dos locales (el miércoles de Feria y el
   Corpus, que el Ayuntamiento viene fijando cada año; el de Feria cuenta 17 días desde Pascua). En festivo y domingo TUSSAM
   circula con horario reducido; se avisa en Favoritas. */
const FESTIVOS_FIJOS = ['01-01', '01-06', '02-28', '05-01', '08-15', '10-12', '11-01', '12-06', '12-08', '12-25'];
const claveDia = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function festivosDe(y) {
  const s = new Set(FESTIVOS_FIJOS.map((m) => `${y}-${m}`));
  const p = pascua(y), sem = (n) => claveDia(new Date(p.getFullYear(), p.getMonth(), p.getDate() + n));
  s.add(sem(-3)); s.add(sem(-2));   // Jueves y Viernes Santo
  s.add(sem(17)); s.add(sem(60));   // los dos locales de Sevilla: miércoles de Feria y Corpus
  // En Andalucía, el festivo que cae en domingo pasa al lunes
  for (const m of FESTIVOS_FIJOS) { const [mm, dd] = m.split('-').map(Number), f = new Date(y, mm - 1, dd); if (f.getDay() === 0) s.add(claveDia(new Date(y, mm - 1, dd + 1))); }
  return s;
}
function tipoDia(d = new Date()) {
  if (festivosDe(d.getFullYear()).has(claveDia(d))) return 'festivo';
  const wd = d.getDay();
  return wd === 0 ? 'domingo' : wd === 6 ? 'sabado' : 'laborable';
}
/* Primer y último autobús de HOY (laborable, sábado, o domingo/festivo), del horario oficial de un día normal.
   La madrugada cuenta como el día anterior (como hace TUSSAM: el búho de las 2:00 del sábado es del viernes). */
const DIAS_HORARIO = ['dom', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab'];   // como getDay(): 0 = domingo
const DIAS_LARGOS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const NOMBRE_TIPO = { lun: '', mar: '', mie: '', jue: '', vie: '', lab: '', sab: 'Sábados', dom: 'Domingos y festivos' };
/* Qué horario toca un día: 'lun'…'dom', o una ficha de día especial ('e1', 'v2'…) si el calendario oficial dice que ese
   día circula otra cosa. D es quien trae el calendario: los datos de TUSSAM, los horarios por parada, el metro o Cercanías.
   El de TUSSAM no marca los festivos (en diciembre de 2026 daba el 8 y el 25 como días normales): si una fecha no viene
   marcada, vale la regla de siempre, festivo = domingo. */
const diaServicio = (d) => new Date(d.getTime() - 4 * 3600_000);
function tipoHorarioHoy(d = new Date(), D = window.BUSSEV_DATA) {
  const dia = diaServicio(d);
  return D?.esp?.[claveDia(dia)] || (tipoDia(dia) === 'festivo' ? 'dom' : DIAS_HORARIO[dia.getDay()]);
}
/* Lo que TUSSAM anuncia cada año para Navidad y no pone en su archivo de horarios (aviso «Servicio especial Navidad»):
   el 24 y el 31 la última salida es entre las 21:00 y las 21:30 (la 3, entre las 20:45 y las 21:00) y las nocturnas
   empiezan a las 22:00; el 25 y el 1 se empieza a las 9:00. El metro (M1), el 24 y el 31: último tren a las 21:15. Minutos desde las 0:00. Para los cálculos se cuenta con la
   hora más temprana: mejor quedarse corto que mandarte a esperar un autobús que ya no sale. */
const REGLAS_DIA = {
  '12-24': { hasta: 1260, tope: 1290, por: { '03': [1245, 1260], T1: [1290, 1310], M1: [1275, 1275] }, noche: [1320, 1560], corto: 'Última salida, entre las 21:00 y las 21:30. Nocturnas hasta las 2:00', txt: 'Los autobuses terminan hacia las 22:00: última salida entre las 21:00 y las 21:30. Las líneas nocturnas, de 22:00 a 2:00' },
  '12-31': { hasta: 1260, tope: 1290, por: { '03': [1245, 1260], T1: [1560, 1560], M1: [1275, 1275] }, noche: [1320, 1740], nocheComo: 'vie', corto: 'Última salida, entre las 21:00 y las 21:30. Nocturnas hasta las 5:00', txt: 'Los autobuses terminan hacia las 22:00: última salida entre las 21:00 y las 21:30. Las líneas nocturnas, de 22:00 a 5:00' },
  '12-25': { desde: 540, corto: 'Primer autobús a las 9:00. Horario de festivo', txt: 'Los autobuses empiezan a las 9:00 y van con horario de festivo: pasan menos' },
  '01-01': { desde: 540, corto: 'Primer autobús a las 9:00. Horario de festivo', txt: 'Los autobuses empiezan a las 9:00 y van con horario de festivo: pasan menos' },
};
/* La regla de ese día para una línea (o la general, sin línea): null si no hay o si el calendario oficial ya lo trae */
function reglaDia(d = new Date(), linea = null, D = window.BUSSEV_DATA) {
  const f = claveDia(diaServicio(d)), r = REGLAS_DIA[f.slice(5)];
  if (!r || D?.esp?.[f]) return null;
  if (linea == null) return r;
  if (/^A\d/.test(linea)) return r.noche ? { desde: r.noche[0], hasta: r.noche[1], como: r.nocheComo, nocturna: true } : null;   // el 25 y el 1, las nocturnas van como siempre
  if (linea === 'M1' && !r.por?.M1) return null;
  const [hasta, tope] = r.por?.[linea] || [r.hasta, r.tope];
  return { desde: r.desde, hasta, tope };
}
const esEspecial = (t) => /^e\d|^regla$/.test(t || '');   // las 'v…' solo cambian algún viaje: no merece avisar
const DIAS_CON_NOMBRE = { '12-24': 'Nochebuena', '12-25': 'Navidad', '12-31': 'Nochevieja', '01-01': 'Año Nuevo', '01-05': 'víspera de Reyes', '01-06': 'Reyes' };
const nombreDelDia = (d) => DIAS_CON_NOMBRE[claveDia(d).slice(5)] || '';
function nombreTipo(t, d = new Date()) {
  if (!esEspecial(t)) return NOMBRE_TIPO[t] || '';
  return `Horario especial de ${nombreDelDia(diaServicio(d)) || 'hoy'}`;
}
function horasHoy(l, sentido = 1, d = new Date()) {
  const R = l?.numero ? reglaDia(d, l.numero) : null;
  if (R?.nocturna) return { ini: hhmmDe(R.desde), fin: hhmmDe(R.hasta), tipo: 'regla', ult: `última salida del Prado a las ${hhmmDe(R.hasta)}` };
  const h = horasNormales(l, sentido, d);
  if (!R || !h.ini || !h.fin) return h;
  const m = (t) => { const x = Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)); return x < 240 ? x + 1440 : x; };
  if (R.desde && m(h.ini) < R.desde) return { ...h, ini: hhmmDe(R.desde), tipo: 'regla' };
  if (R.hasta && m(h.fin) > R.hasta) return { ...h, fin: hhmmDe(R.tope), tipo: 'regla', ult: R.tope > R.hasta ? `última salida entre las ${hhmmDe(R.hasta)} y las ${hhmmDe(R.tope)}` : `última salida sobre las ${hhmmDe(R.tope)}` };
  return h;
}
function horasNormales(l, sentido, d) {
  const t = tipoHorarioHoy(d), par = l?.horario?.[t]?.[sentido - 1];
  if (par) return { ini: par[0], fin: par[1], tipo: t };
  if (l?.horario && !l.horario[t] && Object.keys(l.horario).length) return { ini: null, fin: null, tipo: t, noHoy: true };
  const ini = sentido === 2 ? l?.hora_inicio_vuelta : l?.hora_inicio_ida, fin = sentido === 2 ? l?.hora_fin_vuelta : l?.hora_fin_ida;
  return { ini, fin, tipo: 'lab' };
}
/* Primer y último bus de hoy de TODA la línea (los dos sentidos): no tienen por qué acabar a la vez (la 60 deja de
   salir de un extremo a las 21:08 y del otro a las 22:00). Lo que sale de madrugada (antes de las 4) cuenta como tarde. */
function horasLinea(l, d = new Date()) {
  const hs = [1, 2].map((n) => horasHoy(l, n, d));
  const ok = hs.filter((h) => h.ini && h.fin);
  if (!ok.length) return hs.find((h) => h.noHoy) || hs[0];
  const noche = ok.find((h) => textoUltimo(h)?.todaNoche);
  if (noche) return noche;
  const m = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const tarde = (t) => (m(t) < 240 ? m(t) + 1440 : m(t));
  const ultima = [...ok].sort((a, b) => tarde(b.fin) - tarde(a.fin))[0], especial = ok.find((h) => h.tipo === 'regla');
  return { ini: ok.map((h) => h.ini).sort((a, b) => m(a) - m(b))[0], fin: ultima.fin, tipo: (especial || ok[0]).tipo, ...(ultima.ult ? { ult: ultima.ult } : {}) };
}
/* Cómo decir el último autobús: si pasa de medianoche y casi enlaza con el primero del día siguiente, es que
   circula toda la noche (la 29 los viernes y sábados); si pasa de la 1 de la madrugada, se dice «de madrugada». */
function textoUltimo(h) {
  if (!h?.ini || !h?.fin) return null;
  if (h.ult) return { txt: h.ult };
  const m = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const ini = m(h.ini), fin = m(h.fin);
  if (fin < ini && fin + 1440 - ini >= 1440 - 45) return { todaNoche: true, txt: 'circula toda la noche' };
  if (fin < ini && fin >= 60) return { txt: `último ${h.fin} (de madrugada)` };
  return { txt: `último ${h.fin}` };
}
/* ---------- Horario de cada parada (www/horarios.js) ----------
   El GTFS oficial dice a qué hora sale cada viaje de cabecera y cuánto tarda hasta cada parada: con eso se sabe
   a qué hora pasa por TU parada (no solo a qué hora sale de cabecera). El archivo se carga solo cuando hace falta. */
let _horP = null, _recIdx = null, _recVer = 0;
function cargarHorarios() {
  if (window.BUSSEV_HORARIOS) return Promise.resolve(window.BUSSEV_HORARIOS);
  if (_horP) return _horP;
  _horP = new Promise((ok) => {
    const sc = document.createElement('script');
    sc.src = 'horarios.js'; sc.async = true;
    setTimeout(() => ok(window.BUSSEV_HORARIOS || null), 6000);   // si tarda o no llega, se sigue sin él
    sc.onload = () => ok(window.BUSSEV_HORARIOS || null);
    sc.onerror = () => { _horP = null; ok(null); };   // versión sin horarios todavía: no pasa nada
    document.head.appendChild(sc);
  });
  return _horP;
}
/* Metro de Sevilla (www/metro.js): estaciones, recorrido y horario. Se carga solo cuando hace falta. */
let _metroP = null;
function cargarMetro() {
  if (window.BUSSEV_METRO) return Promise.resolve(window.BUSSEV_METRO);
  if (_metroP) return _metroP;
  _metroP = new Promise((ok) => {
    const sc = document.createElement('script');
    sc.src = 'metro.js'; sc.async = true;
    setTimeout(() => ok(window.BUSSEV_METRO || null), 6000);   // si tarda o no llega, se sigue sin él
    sc.onload = () => ok(window.BUSSEV_METRO || null);
    sc.onerror = () => { _metroP = null; ok(null); };
    document.head.appendChild(sc);
  });
  return _metroP;
}
/* Cercanías Renfe de Sevilla (www/cercanias.js): igual que el metro, se carga solo cuando hace falta */
let _cercP = null;
function cargarCercanias() {
  if (window.BUSSEV_CERCANIAS) return Promise.resolve(window.BUSSEV_CERCANIAS);
  if (_cercP) return _cercP;
  _cercP = new Promise((ok) => {
    const sc = document.createElement('script');
    sc.src = 'cercanias.js'; sc.async = true;
    setTimeout(() => ok(window.BUSSEV_CERCANIAS || null), 6000);
    sc.onload = () => ok(window.BUSSEV_CERCANIAS || null);
    sc.onerror = () => { _cercP = null; ok(null); };
    document.head.appendChild(sc);
  });
  return _cercP;
}
const esMetro = (k) => /^M1(\||$)/.test(String(k || ''));
const esCercanias = (k) => /^R[A-Z0-9]+(\||$)/.test(String(k || ''));
const esTren = (k) => esMetro(k) || esCercanias(k);
/* Paradas de una línea|sentido, en orden, como están hoy (también metro y Cercanías) */
function secuenciaDe(k) {
  if (!esTren(k)) return indiceRecorridos().seqs.get(k) || [];
  return ((esMetro(k) ? window.BUSSEV_METRO : window.BUSSEV_CERCANIAS)?.recorridos || []).filter((r) => `${r[1]}|${r[2]}` === k).sort((a, b) => a[3] - b[3]).map((r) => r[0]);
}
/* Horario de una línea|sentido (bus, metro o Cercanías) para un día: { m: minutos hasta cada parada, viajes: [[sale de
   cabecera, primera parada que hace, última]] }. null si no hay horario de esa línea o no encaja con sus paradas de hoy. */
const _horCache = new Map();
function horarioDe(k, d = new Date()) {
  const H = esMetro(k) ? window.BUSSEV_METRO?.horarios : esCercanias(k) ? window.BUSSEV_CERCANIAS?.horarios : window.BUSSEV_HORARIOS;
  const e = H?.l?.[k];
  if (!e?.m) return null;
  const R = esCercanias(k) ? null : reglaDia(d, k.split('|')[0], H);
  let t = R?.como || tipoHorarioHoy(d, H);
  if (H.dias?.[t] == null) t = tipoHorarioHoy(d, null);
  const g = H.dias?.[t];
  if (g == null) return null;
  const ck = `${k}#${g}#${R ? `${R.desde}-${R.hasta}` : ''}`, c = _horCache.get(ck);
  if (c && c.e === e) return c.r;
  let v = e.v?.[g];
  if (typeof v === 'number') v = e.v[v];   // igual que otro día: solo se guarda su número
  const ult = e.m.length - 1;
  let s0 = 0;
  let viajes = (v || []).map((x) => { const [dd, a, b] = Array.isArray(x) ? x : [x, 0, ult]; s0 += dd; return [s0, a, b]; });
  // Días con regla (24, 25 y 31 de diciembre, 1 de enero): solo los viajes que salen dentro del horario de ese día
  if (R) viajes = viajes.filter(([x, a]) => { const sale = x + (e.m[a] || 0); return (R.desde == null || sale >= R.desde) && (R.hasta == null || sale <= R.hasta); });
  const r = esTren(k) ? { m: e.m, viajes } : ajustarHorario(k, { m: e.m, viajes });
  _horCache.set(ck, { e, r });
  return r;
}
/* El horario oficial va con las paradas de siempre. Si TUSSAM ha dado hoy otras (desvío, recorrido nuevo), se pasa a las
   de hoy: las que siguen conservan su minuto y a las nuevas se les calcula el suyo entre la de antes y la de después. */
function ajustarHorario(k, h) {
  const hoy = secuenciaDe(k), base = basesRecorrido().get(k) || [];
  if (!hoy.length || hoy === base || (hoy.length === base.length && hoy.every((c, i) => c === base[i]))) return h;
  if (base.length !== h.m.length) return null;
  // Emparejar las dos listas sin perder el orden (la subsecuencia común más larga)
  const n = hoy.length, m = base.length, L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = hoy[i] === base[j] && h.m[j] != null ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  if (L[0][0] < 2 || L[0][0] < n * 0.4) return null;   // recorrido demasiado distinto: mejor sin horario que con uno inventado
  const map = new Array(n).fill(-1);
  for (let i = 0, j = 0; i < n && j < m;) {
    if (hoy[i] === base[j] && h.m[j] != null) { map[i] = j; i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++;
  }
  const min = map.map((j) => (j >= 0 ? h.m[j] : null)), con = map.map((j, i) => (j >= 0 ? i : -1)).filter((i) => i >= 0);
  for (let q = 0; q + 1 < con.length; q++) for (let i = con[q] + 1; i < con[q + 1]; i++) min[i] = min[con[q]] + (min[con[q + 1]] - min[con[q]]) * (i - con[q]) / (con[q + 1] - con[q]);
  for (let i = con[0] - 1; i >= 0; i--) min[i] = min[i + 1] - 1.6;
  for (let i = con[con.length - 1] + 1; i < n; i++) min[i] = min[i - 1] + 1.6;
  const viajes = [];
  for (const [s0, a, b] of h.viajes) {
    const a2 = a === 0 ? 0 : map.findIndex((j) => j >= a), b2 = b === m - 1 ? n - 1 : map.reduce((r, j, i) => (j >= 0 && j <= b ? i : r), -1);
    if (a2 >= 0 && b2 > a2) viajes.push([s0, a2, b2]);
  }
  return { m: min.map((x) => Math.round(x)), viajes };
}
/* Datos de una línea, también del metro */
const lineaInfo = (n) => (esCercanias(n) ? (window.BUSSEV_CERCANIAS?.lineas || []).find((l) => l.numero === String(n)) : null)
  || lineaFor(n) || (String(n) === 'M1' ? window.BUSSEV_METRO?.linea : null) || null;
/* Estación de metro o de Cercanías por su código (MLxx / Rxxxx) */
const estacionMetro = (c) => (/^M/.test(c) ? window.BUSSEV_METRO?.estaciones : /^R/.test(c) ? window.BUSSEV_CERCANIAS?.estaciones : null)?.find((e) => e.codigo === c) || null;
const nombreLinea = (n) => (String(n) === 'M1' ? 'Metro (línea 1)' : esCercanias(n) ? `Cercanías ${lineaInfo(n)?.etiqueta || n}` : `línea ${n}`);
/* Próximos trenes en una estación (según horario), en los dos sentidos */
function pasosMetro(codigo, d = new Date()) {
  const M = /^R/.test(codigo) ? window.BUSSEV_CERCANIAS : window.BUSSEV_METRO;
  if (!M) return [];
  const ahora = minutoServicio(d), out = [];
  const claves = [...new Set(M.recorridos.filter((r) => r[0] === codigo).map((r) => `${r[1]}|${r[2]}`))];
  for (const k of claves) {
    const [lin, sen] = [k.split('|')[0], Number(k.split('|')[1])];
    const seq = M.recorridos.filter((r) => r[1] === lin && r[2] === sen).sort((a, b) => a[3] - b[3]).map((r) => r[0]);
    const o = seq.indexOf(codigo), h = horarioDe(k, d);
    if (o < 0 || o === seq.length - 1 || !h || h.m[o] == null) continue;
    const mins = h.viajes.filter(([, a, b]) => o >= a && o < b).map(([s0]) => s0 + h.m[o]);
    const prox = mins.filter((m) => m >= ahora).slice(0, 3);
    out.push({ linea: lin, sentido: sen, destino: estacionMetro(seq[seq.length - 1])?.nombre || '', prox, ultimo: mins[mins.length - 1] });
  }
  return out;
}
/* Paradas de cada línea|sentido tal y como vienen en los datos oficiales (sin desvíos): el horario va con estas */
let _recBase = null, _recBaseDe = null;
function basesRecorrido() {
  const filas = window.BUSSEV_DATA?.recorridos;
  if (_recBase && _recBaseDe === filas) return _recBase;
  _recBase = new Map(); _recBaseDe = filas;
  for (const [c, l, s, o] of filas || []) { const k = `${l}|${s}`; if (!_recBase.has(k)) _recBase.set(k, []); _recBase.get(k)[o] = c; }
  return _recBase;
}
/* Recorridos de HOY: los oficiales, cambiando las líneas de las que TUSSAM ya ha dado sus paradas de ahora (desvíos y
   recorridos nuevos). Los usan Cómo llegar, el horario de cada parada, «¿Dónde te bajas?» y los avisos por parada. */
function recorridosHoy() {
  const base = window.BUSSEV_DATA?.recorridos || [], vivas = window.BusSevBackend?.lineasVivas?.();
  if (!vivas?.size) return base;
  const out = base.filter((r) => !vivas.has(r[1]));
  for (const filas of vivas.values()) for (const f of filas) out.push(f);
  return out;
}
/* codigo -> [[línea, sentido, posición]] y "línea|sentido" -> [códigos en orden] */
function indiceRecorridos() {
  if (_recIdx) return _recIdx;
  const porParada = new Map(), seqs = new Map();
  for (const [c, l, s, o] of recorridosHoy()) {
    const k = `${l}|${s}`;
    if (!seqs.has(k)) seqs.set(k, []);
    seqs.get(k)[o] = c;
    if (!porParada.has(c)) porParada.set(c, []);
    porParada.get(c).push([l, s, o]);
  }
  _recIdx = { porParada, seqs };
  return _recIdx;
}
/* Minutos del «día de servicio» (de 4:00 a 4:00): la 1:30 de la madrugada del sábado cuenta como viernes, 25:30 */
function minutoServicio(d = new Date()) {
  const m = d.getHours() * 60 + d.getMinutes();
  return d.getHours() < 4 ? m + 1440 : m;
}
const hhmmDe = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.round(m) % 60).padStart(2, '0')}`;
/* Horas a las que pasa cada línea por una parada en un día (según el horario oficial). null si no hay horarios. */
function pasosParada(codigo, d = new Date()) {
  if (!window.BUSSEV_HORARIOS?.l) return null;
  const { porParada, seqs } = indiceRecorridos();
  const out = [];
  for (const [lin, sen, o] of porParada.get(String(codigo)) || []) {
    const e = horarioDe(`${lin}|${sen}`, d), seq = seqs.get(`${lin}|${sen}`) || [];
    if (!e || e.m[o] == null) continue;
    const ultimoIdx = e.m.length - 1;
    if (o === ultimoIdx && seq[0] !== seq[ultimoIdx]) continue;   // última parada: ahí se baja, no se coge
    const mins = [];
    for (const [s0, a, b] of e.viajes) if (o >= a && o < b || (o === b && b === ultimoIdx && o === 0)) mins.push(s0 + e.m[o]);
    if (!mins.length) continue;
    mins.sort((a, b) => a - b);
    const fin = cache.paradaByCode?.get?.(seq[ultimoIdx]) || (window.BUSSEV_DATA?.paradas || []).find((p) => p.codigo === seq[ultimoIdx]);
    out.push({ linea: lin, sentido: Number(sen), destino: fin ? fin.nombre : '', mins });
  }
  return out.sort((a, b) => ordenLineas(a.linea, b.linea) || a.sentido - b.sentido);
}
/* Resumen de una línea en una parada a una hora: primero, último, siguiente y cada cuánto pasa ahora */
function resumenPasos(p, ahora) {
  const sig = p.mins.find((m) => m >= ahora - 1);
  const cerca = p.mins.filter((m) => m >= ahora - 45 && m <= ahora + 75);
  let cada = null;
  if (cerca.length >= 3) {
    const difs = cerca.slice(1).map((m, i) => m - cerca[i]).sort((a, b) => a - b);
    cada = difs[Math.floor(difs.length / 2)];
  }
  return { primero: p.mins[0], ultimo: p.mins[p.mins.length - 1], sig, cada, acabado: sig == null };
}
/* «Hacia» pequeño y apagado, y el destino aparte (en todas las listas) */
const haciaHTML = (destino) => `<span class="dest">${esc(limpiaDestino(destino) || 'Sin destino')}</span>`;   // sin la palabra «Hacia»
/* Próximos autobuses según el horario (para cuando TUSSAM no da tiempos): «29 a las 06:12» */
function proximosProgramados(codigo, d = new Date(), n = 3) {
  const pasos = pasosParada(codigo, d);
  if (!pasos) return null;
  const ahora = minutoServicio(d);
  let lista = pasos.map((p) => ({ ...p, m: p.mins.find((m) => m >= ahora) })).filter((p) => p.m != null);
  let manana = false;
  if (!lista.length) {
    // Ya no pasa nada hoy: los primeros de mañana
    const d2 = new Date(d.getTime() - 4 * 3600_000 + 24 * 3600_000); d2.setHours(6, 0, 0, 0);   // el día de servicio siguiente
    lista = (pasosParada(codigo, d2) || []).map((p) => ({ ...p, m: p.mins[0] })).filter((p) => p.m != null);
    manana = true;
  }
  return { manana, lista: lista.sort((a, b) => a.m - b.m).slice(0, n) };
}
/* Sección «Horario en esta parada» */
function horarioParadaHTML(codigo, d = new Date()) {
  const pasos = pasosParada(codigo, d);
  if (!pasos || !pasos.length) return '';
  const ahora = minutoServicio(d);
  const R = reglaDia(d, null, window.BUSSEV_HORARIOS), tipoHoy = R ? 'regla' : tipoHorarioHoy(d, window.BUSSEV_HORARIOS);
  const nombreDia = { lun: 'lunes', mar: 'martes', mie: 'miércoles', jue: 'jueves', vie: 'viernes', sab: 'sábado', dom: 'domingo y festivo' }[tipoHoy] || (esEspecial(tipoHoy) ? nombreTipo(tipoHoy, d).replace(/^H/, 'h') : DIAS_LARGOS[diaServicio(d).getDay()]);
  const filas = pasos.map((p) => {
    const r = resumenPasos(p, ahora), l = lineaFor(p.linea);
    const ult = r.ultimo >= 1440 ? `${hhmmDe(r.ultimo)} (de madrugada)` : hhmmDe(r.ultimo);
    const estado = r.acabado ? '<span class="h-fin">Ya no pasa más hoy</span>'
      : r.sig - ahora > 60 ? `<span>Próximo a las ${hhmmDe(r.sig)}</span>`
        : r.cada ? `<span>Ahora pasa cada ${r.cada} min</span>` : `<span>Próximo a las ${hhmmDe(r.sig)}</span>`;
    return `<li>${badge(etiquetaLinea(l?.numero || p.linea), l?.color, { href: `#linea-${encodeURIComponent(l?.numero || p.linea)}` })}<div><b>${haciaHTML(p.destino)}</b><span>Primero ${hhmmDe(r.primero)} · último ${ult}</span>${estado}</div></li>`;
  }).join('');
  return `<details class="card p-horario"><summary><span class="p-hor-t">${VACIO_IC.reloj}Horario en esta parada</span><small>hoy, ${nombreDia}</small></summary>
    ${R ? `<p class="small"><b>${esc(R.txt)}.</b></p>` : ''}<ul class="h-lista">${filas}</ul>
    <p class="small muted">Horas a las que pasa por aquí según el horario oficial (aproximadas: con tráfico puede variar unos minutos).</p></details>`;
}
/* Lo mismo en una línea, para meterlo dentro del cuadro de la fiesta. '' si es un día corriente. */
function servicioEnLinea(d = new Date()) {
  const medio = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12), dia = tipoDia(medio), R = reglaDia(medio), t = tipoHorarioHoy(medio);
  if (R) return R.corto;
  if (esEspecial(t)) return 'Horario especial: mira la última hora de tu línea';
  return t === 'dom' ? `Horario de ${dia === 'festivo' ? 'festivo' : 'domingo'}: pasan menos autobuses` : t === 'sab' ? 'Horario de sábado' : '';
}
function servicioHoyHTML(d = new Date()) {
  const medio = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12), dia = tipoDia(medio), R = reglaDia(medio), tipo = R ? 'regla' : tipoHorarioHoy(medio), nombre = nombreDelDia(medio);
  const esp = esEspecial(tipo);
  if (dia === 'laborable' && !esp && tipo !== 'dom' && tipo !== 'sab') return '';
  const cab = (n) => n.charAt(0).toUpperCase() + n.slice(1);
  // Mismo formato que el botón «Ver avisos de TUSSAM»: icono en un círculo, título y una línea debajo
  const [tit, sub] = esp ? [nombre ? `${cab(nombre)}: horario especial` : dia === 'festivo' ? 'Hoy es festivo: horario especial' : 'Hoy hay horario especial', R ? R.txt : 'TUSSAM cambia las horas: mira el primer y el último autobús de tu línea']
    : dia === 'festivo' ? ['Hoy es festivo', tipo === 'dom' ? 'TUSSAM va con horario de domingos y festivos: pasan menos autobuses' : tipo === 'sab' ? 'TUSSAM va con horario de sábado' : 'TUSSAM va con su horario normal']
      : dia === 'domingo' ? ['Horario de domingo', 'Horario reducido: pasan menos autobuses que entre semana']
        : dia === 'sabado' && tipo === 'dom' || dia === 'laborable' && tipo === 'dom' ? ['Hoy, horario de domingo', 'TUSSAM va con horario de domingos y festivos: pasan menos autobuses']
          : dia === 'laborable' ? ['Hoy, horario de sábado', 'TUSSAM va hoy con el horario de los sábados']
            : ['Horario de sábado', 'Distinto al de diario: algunas líneas pasan menos'];
  const t = esp ? 'festivo' : dia === 'laborable' ? (tipo === 'dom' ? 'domingo' : 'sabado') : dia;
  const ico = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/></svg>';
  return `<div class="av-boton dia-aviso-v2 dia-${t}"><span class="av-ico av-ico-info">${ico}</span><span class="av-txt"><b>${tit}</b><small>${sub}</small></span></div>`;
}
/* Tarjetas con saldo bajo: se enseñan también en Favoritas (debajo de los avisos), no solo como notificación. */
function tarjetasBajasHTML() {
  try {
    if (typeof tarjeta === 'undefined' || !tarjeta.list) return '';
    const bajas = tarjeta.list().filter((c) => c.avisoSaldo?.on && c.ultimo && c.ultimo.saldo != null && c.ultimo.saldo < Number(c.avisoSaldo.importe));
    if (!bajas.length) return '';
    return `<div class="set-group sb-group"><h3>⚠️ Saldo bajo</h3>${bajas.map((c) => {
      const nombre = esc(c.name || `Tarjeta ${tarjeta.fmt(c.num)}`);
      return `<a class="row-flat sb-row" href="#tarjeta"><span class="sb-punto"></span><div style="flex:1;min-width:0"><b>${nombre}</b><p class="help">Le quedan ${fmtEuro(c.ultimo.saldo)} · recárgala pronto</p></div>${ICON.chev}</a>`;
    }).join('')}</div>`;
  } catch { return ''; }
}
/* Tarjetas que caducan pronto (o ya caducadas): se avisan también en Favoritas, como el saldo bajo. */
function tarjetasCaducanHTML() {
  try {
    if (typeof tarjeta === 'undefined' || !tarjeta.list) return '';
    const hoy = Date.now();
    const cad = tarjeta.list().filter((c) => {
      const a = c.avisoCaducidad, u = c.ultimo;
      const fin = tarjeta.fin?.(u);
      if (!a?.on || !fin) return false;
      const dias = Math.max(...((a.dias && a.dias.length) ? a.dias : [15]));
      return fin.el - hoy <= dias * 86400000;
    });
    if (!cad.length) return '';
    return `<div class="set-group sb-group"><h3>⚠️ Caducidad</h3>${cad.map((c) => {
      const nombre = esc(c.name || `Tarjeta ${tarjeta.fmt(c.num)}`);
      const fin = tarjeta.fin(c.ultimo);
      const d = Math.ceil((fin.el - hoy) / 86400000);
      const txt = fin.valida
        ? (d < 0 ? 'Tu título ya no vale · renuévalo' : d === 0 ? 'Tu título vale hasta hoy · renuévalo' : `Tu título vale ${d} día${d === 1 ? '' : 's'} más · renuévalo`)
        : (d < 0 ? 'Ya caducada · renuévala' : d === 0 ? 'Caduca hoy · renuévala' : `Caduca en ${d} día${d === 1 ? '' : 's'} · renuévala`);
      return `<a class="row-flat sb-row" href="#tarjeta"><span class="sb-punto"></span><div style="flex:1;min-width:0"><b>${nombre}</b><p class="help">${txt}</p></div>${ICON.chev}</a>`;
    }).join('')}</div>`;
  } catch { return ''; }
}
/* Vehículos de fiesta (opcional en Ajustes): cada autobús elige uno al azar, siempre el mismo para ese autobús */
/* izq: dibujos que miran a la izquierda (se giran al revés que el autobús para que vayan de frente) */
const VEHICULOS_FIESTA = {
  normal: { n: 1, nombre: 'el «Butano», el autobús naranja de TUSSAM de toda la vida', clase: 'veh-butano' },
  semanasanta: { n: 8, nombre: 'pasos de Semana Santa', clase: 'veh-paso' },
  feria: { n: 8, nombre: 'coches de caballos', clase: 'veh-coche', izq: [1, 2, 3, 4, 5, 6, 7, 8] },   // los caballos van a la izquierda
  halloween: { n: 5, nombre: 'coches de miedo', clase: 'veh-carroza', izq: [3, 4, 5] },
  navidad: { n: 11, nombre: 'carrozas', clase: 'veh-carroza' },
};
const vehiculoFiesta = () => (settings.vehiculosFiesta ? VEHICULOS_FIESTA[tematicaActiva()] || null : null);
const hashTexto = (t) => { let h = 2166136261; for (const ch of String(t)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const numVehiculo = (v, clave) => (clave == null ? 0 : hashTexto(clave) % v.n) + 1;
const busImg = (clave) => {
  const tem = tematicaActiva();
  const v = vehiculoFiesta();
  if (v) return `/img/fiesta/${tem}-${numVehiculo(v, clave)}.webp`;
  return `/img/buses/${TEMATICAS[tem].bus}.webp`;
};
const busMiraIzq = (clave) => { const v = vehiculoFiesta(); return !!(v && v.izq && v.izq.includes(numVehiculo(v, clave))); };
// Iconito del autobús bueno (el de la leyenda del mapa), para usar en textos en vez del emoji 🚌
const busIco = () => `<img class="lg-busimg" src="${busImg()}" alt="autobús" style="height:1.05em;vertical-align:-2px">`;
// Colores para personalizar favoritas y tarjetas
const TAGS = ['#e5303c', '#f08c00', '#f2c400', '#2fb36d', '#1fa3c9', '#3d6bff', '#8a5cf6', '#e0479e', '#7a7f8a'];

/* ================================================================== */
/* Batería y datos. «Automático» sigue al móvil: ahorro de batería de Android (o un 15 % o menos sin cargar) y
   ahorro de datos de Android. Mientras se ahorra: los tiempos como mucho cada minuto (45 s con datos), el cielo
   de la barra y el brillo que se mueve al inclinar la tarjeta se quedan quietos, el tiempo del cielo y Sevici
   se piden menos, y la búsqueda de versión nueva espera al wifi. Las animaciones normales NO se quitan.
   También se cuenta lo que gasta la app al mes (Android lo sabe por app, incluidos el widget y los avisos). */
const energia = {
  est: store.get('energia', { ahorroSistema: false, bateria: -1, cargando: false, datosRestringidos: false, medida: false }),
  bajaBateria() { const e = this.est; return e.bateria >= 0 && e.bateria <= 15 && !e.cargando; },
  bateria() { const m = settings.ahorroBateria || 'auto'; return m === 'siempre' || (m === 'auto' && (!!this.est.ahorroSistema || this.bajaBateria())); },
  datos() { const m = settings.ahorroDatos || 'auto'; return m === 'siempre' || (m === 'auto' && (!!this.est.datosRestringidos || !!navigator.connection?.saveData)); },
  motivo() {
    if ((settings.ahorroBateria || 'auto') === 'siempre') return 'lo tienes siempre puesto';
    if (this.est.ahorroSistema) return 'el móvil está en ahorro de batería';
    if (this.bajaBateria()) return `queda un ${this.est.bateria} % de batería`;
    return '';
  },
  async leer() {
    try {
      if (!window.Capacitor?.isPluginAvailable?.('BusSevApariencia')) { this.aplicar(); return; }
      const r = await window.Capacitor.nativePromise('BusSevApariencia', 'energia', {});
      if (!r || typeof r !== 'object') return;
      const antes = JSON.stringify([this.bateria(), this.datos()]);
      this.est = { ahorroSistema: !!r.ahorroSistema, bateria: Number.isFinite(r.bateria) ? r.bateria : -1, cargando: !!r.cargando, datosRestringidos: !!r.datosRestringidos, medida: !!r.medida };
      store.set('energia', this.est);
      if (Number(r.bytes) >= 0) this.contar(Number(r.bytes), Number(r.arranque) || 0);
      this.aplicar();
      if (antes !== JSON.stringify([this.bateria(), this.datos()]) && active?.name === 'ajustes') active.rerender?.();
    } catch { /* sin plugin: navegador o versión vieja */ }
  },
  aplicar() { document.documentElement.classList.toggle('ahorro', this.bateria()); },
  /* Datos del mes: Android da lo que ha movido la app desde que se encendió el móvil; se suma la diferencia */
  contar(bytes, arranque, ahora = new Date()) {
    const mes = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}`;
    const d = store.get('datosMes', { mes, bytes: 0, previos: {}, ult: null });
    const mismo = d.ult && Math.abs(arranque - d.ult.arranque) < 120_000 && bytes >= d.ult.bytes;
    const delta = !d.ult ? 0 : mismo ? bytes - d.ult.bytes : bytes;   // reiniciado: todo lo de este arranque es nuevo
    if (d.mes !== mes) { d.previos = { ...(d.previos || {}), [d.mes]: d.bytes }; d.mes = mes; d.bytes = 0; const ks = Object.keys(d.previos).sort(); for (const k of ks.slice(0, -6)) delete d.previos[k]; }
    d.bytes += delta; d.ult = { arranque, bytes };
    store.set('datosMes', d);
    return d;
  },
  mb(b) { return b < 1e6 ? `${Math.max(1, Math.round(b / 1e3))} kB` : `${(b / 1e6).toLocaleString('es-ES', { maximumFractionDigits: b < 1e7 ? 1 : 0 })} MB`; },
  resumenDatos() {
    const d = store.get('datosMes', null);
    if (!d?.ult) return '';
    const meses = Object.keys(d.previos || {}).sort();
    const pasado = meses.length ? d.previos[meses.at(-1)] : null;
    return `Este mes, BusSev ha gastado unos <b>${this.mb(d.bytes)}</b>${pasado != null ? ` (el mes pasado, ${this.mb(pasado)})` : ''}. Cuenta todo: la app, el widget, los avisos y el mapa.`;
  },
};
window.energia = energia;
window.ahorrando = () => energia.bateria();
window.ahorrandoDatos = () => energia.datos();
setTimeout(() => energia.leer(), 1200);
setInterval(() => { if (document.visibilityState === 'visible') energia.leer(); }, 3 * 60_000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(() => energia.leer(), 300); });

const darkMQ = matchMedia('(prefers-color-scheme: dark)');
/* ¿Sin animaciones? Lo decide SOLO el interruptor «Reducir animaciones» de Ajustes (o el Modo sencillo).
   Antes también se apagaban solas, sin avisar, si el móvil tenía quitadas las animaciones del sistema (pasa
   con el ahorro de batería de algunas marcas o en Accesibilidad): en ese móvil la app salía «muerta» aunque el
   interruptor estuviera apagado, y no había forma de encenderlas. */
const quieto = () => !!settings.menosAnimaciones;
let resolvedTheme = 'dark';
/* El color de la app, usado en LETRAS: si no se lee bien (los pasteles en modo claro), se oscurece o aclara lo justo */
function acentoLegible(hex, fondos, oscuro) {
  const rgb = (h) => { const x = safeColor(h, '#808080').slice(1), f = x.length === 3 ? x.replace(/./g, '$&$&') : x; return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16)); };
  const lum = (c) => { const [r, g, b] = c.map((v) => { const k = v / 255; return k <= 0.03928 ? k / 12.92 : ((k + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const contraste = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
  const fs = fondos.filter(Boolean).map(rgb), meta = oscuro ? 255 : 0;
  let c = rgb(hex);
  for (let i = 0; i < 24 && fs.some((f) => contraste(c, f) < 4.5); i++) c = c.map((v) => Math.round(v + (meta - v) * 0.08));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
}
/* Color propio de una favorita: el que eliges (--fc) y el mismo, legible, para su número (--fct) */
let superficie = '#1c1d21';
const mezcla20 = (hex) => { const n = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const a = n(hex), b = n(superficie); return '#' + a.map((v, i) => Math.round(v * 0.2 + b[i] * 0.8).toString(16).padStart(2, '0')).join(''); };
const legibleEnTarjeta = (c) => (/^#[0-9a-f]{6}$/i.test(c || '') ? acentoLegible(c, [superficie, mezcla20(c)], resolvedTheme === 'dark') : c);
const estiloFc = (c) => `style="--fc:${c};--fct:${legibleEnTarjeta(c)}"`;
function applyTheme() {
  if (!PALETTES.movil) { const cm = store.get('colorMovil', null); if (cm?.light && cm?.dark) PALETTES.movil = cm; }
  resolvedTheme = settings.theme === 'auto' ? (darkMQ.matches ? 'dark' : 'light') : settings.theme;
  const F = FONDOS[settings.fondo];
  if (F) resolvedTheme = F.base;          // un fondo de color fija si es claro u oscuro
  const root = document.documentElement;
  root.dataset.theme = resolvedTheme;
  const props = { '--bg': F?.bg, '--surface': F?.surface, '--surface-2': F?.s2, '--line': F?.line, '--muted': F?.muted, '--top-bg': F && F.base === 'dark' ? F.surface : null };
  for (const [k, v] of Object.entries(props)) { if (v) root.style.setProperty(k, v); else root.style.removeProperty(k); }
  root.dataset.fondo = settings.fondo || '';
  const tem = tematicaActiva();
  root.dataset.tematica = tem;
  const dia = diaEspecial();
  if (dia) root.dataset.dia = dia; else delete root.dataset.dia;
  const fuente = COLOR_DIA[dia] || (TEMATICAS[tem][resolvedTheme] ? TEMATICAS[tem] : (PALETTES[settings.color] || PALETTES.rojo));
  const pal = fuente[resolvedTheme];
  root.style.setProperty('--accent', pal[0]);
  root.style.setProperty('--accent-soft', pal[1]);
  root.style.setProperty('--on-accent', pal[2]);
  const osc = resolvedTheme === 'dark';
  superficie = F?.surface || (osc ? '#1c1d21' : '#ffffff');
  root.style.setProperty('--accent-txt', acentoLegible(pal[0], [superficie, mezcla20(pal[0]), F?.bg || (osc ? '#111214' : '#f3f3f6'), pal[1]], osc));
  root.classList.toggle('a-letra', !!settings.letraGrande);
  if (settings.letra && settings.letra !== 'atkinson') root.dataset.letra = settings.letra; else delete root.dataset.letra;
  root.style.setProperty('--escala-texto', settings.escalaTexto || 1.22);
  root.classList.toggle('a-contraste', !!settings.altoContraste);
  root.classList.toggle('a-quieto', quieto());
  root.classList.toggle('ahorro', energia.bateria());
  root.classList.toggle('a-botones', !!settings.botonesGrandes);
  root.classList.toggle('a-sencillo', !!settings.modoSencillo);
  const v = vehiculoFiesta();
  document.querySelectorAll('img.busmk-img').forEach((i) => {
    i.src = busImg(i.dataset.k);
    i.toggleAttribute('data-izq', busMiraIzq(i.dataset.k));
    const mk = i.closest('.busmk');
    if (mk) { mk.classList.remove('veh-paso', 'veh-coche', 'veh-carroza', 'veh-butano'); if (v) mk.classList.add(v.clase); }
  });
  document.querySelectorAll('img.lg-busimg').forEach((i) => { i.src = busImg(); });
  pintarLogo();
  cielo.pintar();
  updateMapStyles();
  fiesta(tem, dia);
  // El saludo de Favoritas se cambia al momento (antes se quedaba el de la temática anterior hasta reabrir la app)
  pintarFiesta();
}
/* Barra de abajo: si con la letra del móvil muy grande los nombres de las pestañas no caben, solo iconos */
function ajustarPestanas() {
  const tb = document.querySelector('.tabbar'); if (!tb) return;
  const corta = () => [...tb.querySelectorAll('a span')].some((s) => s.scrollWidth > s.clientWidth + 1);
  tb.classList.remove('solo-iconos', 'apretada');
  if (!corta()) return;
  tb.classList.add('apretada');           // primero, letra un poco más pequeña
  if (corta()) { tb.classList.remove('apretada'); tb.classList.add('solo-iconos'); }   // y si ni así: solo iconos
}
addEventListener('resize', () => requestAnimationFrame(ajustarPestanas));
document.fonts?.ready?.then(ajustarPestanas);
setTimeout(ajustarPestanas, 300);
/* A medianoche (o al volver a la app otro día) puede tocar otra temática u otro día especial */
let firmaFiesta = '';
setInterval(() => { if (document.visibilityState === 'visible') revisarFiesta(); }, 60_000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') revisarFiesta(); });
// Al volver de los permisos del móvil, Ajustes se repinta (por si has dado la ubicación «todo el tiempo»)
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && active?.name === 'ajustes') setTimeout(() => active?.rerender?.(), 400); });
/* ================================================================== */
/* El cielo de Sevilla en la barra de arriba (opción en Ajustes)       */
/* Amanecer, día, atardecer y noche según la posición real del sol en  */
/* Sevilla (calculada aquí, sin internet), con la luna en su fase, y   */
/* nubes o lluvia según Open-Meteo (gratis, sin cuenta; cada 30 min).  */
/* ================================================================== */
const cielo = {
  LAT: 37.389, LON: -5.984,
  tiempo: null, pedido: 0, timer: null,
  activo() { return settings.cieloSevilla === true && tematicaActiva() === 'normal' && !settings.altoContraste; },
  // Altura del sol (grados) en Sevilla en un momento dado
  alturaSol(t) {
    const rad = Math.PI / 180, d = t / 86400000 - 10957.5;      // días desde J2000
    const g = (357.529 + 0.98560028 * d) * rad, q = 280.459 + 0.98564736 * d;
    const L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * rad, e = (23.439 - 0.00000036 * d) * rad;
    const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
    const gmst = (18.697374558 + 24.06570982441908 * d) % 24;
    const ha = ((gmst + this.LON / 15) * 15) * rad - ra;
    return Math.asin(Math.sin(this.LAT * rad) * Math.sin(dec) + Math.cos(this.LAT * rad) * Math.cos(dec) * Math.cos(ha)) / rad;
  },
  // Salida y puesta del sol de hoy (se buscan cada 5 min)
  diaSol(ahora) {
    const ini = new Date(ahora); ini.setHours(0, 0, 0, 0);
    const k = ini.getTime();
    if (this._dia?.k === k) return this._dia;
    let sale = null, pone = null, antes = this.alturaSol(k);
    for (let t = k + 300000; t <= k + 86400000; t += 300000) {
      const h = this.alturaSol(t);
      if (antes < -0.83 && h >= -0.83 && sale == null) sale = t;
      if (antes >= -0.83 && h < -0.83 && sale != null) pone = t;
      antes = h;
    }
    this._dia = { k, sale: sale ?? k + 8 * 3600000, pone: pone ?? k + 19 * 3600000 };
    return this._dia;
  },
  faseLuna(t) { const s = 29.530588853; return (((t / 86400000 - 10962.2625) % s) + s) % s / s; },   // 0 nueva · 0,5 llena
  async pedirTiempo() {
    if (!navigator.onLine || Date.now() - this.pedido < (energia.datos() || energia.bateria() ? 2 * 3600000 : 30 * 60000)) return;
    this.pedido = Date.now();
    try {
      const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${this.LAT}&longitude=${this.LON}&current=cloud_cover,precipitation,weather_code&timezone=Europe%2FMadrid`, { signal: AbortSignal.timeout?.(8000) });
      const j = await r.json();
      if (j?.current) { this.tiempo = { nubes: j.current.cloud_cover ?? 0, lluvia: j.current.precipitation ?? 0, codigo: j.current.weather_code ?? 0 }; store.set('cielo', { ...this.tiempo, t: Date.now() }); this.pintar(); }
    } catch { /* sin conexión: se queda el último */ }
  },
  pintar() {
    const box = document.getElementById('cielo');
    const root = document.documentElement;
    if (!box) return;
    if (!this.activo()) { delete root.dataset.cielo; box.innerHTML = ''; delete box.dataset.h; clearInterval(this.timer); this.timer = null; return; }
    if (!this.tiempo) { const c = store.get('cielo', null); if (c && Date.now() - c.t < 3 * 3600000) this.tiempo = c; }
    this.pedirTiempo();
    if (!this.timer) this.timer = setInterval(() => { if (document.visibilityState === 'visible') this.pintar(); }, 5 * 60000);
    const ahora = Date.now(), alt = this.alturaSol(ahora), { sale, pone } = this.diaSol(ahora);
    const tarde = new Date(ahora).getHours() >= 12;
    const fase = alt < -7 ? 'noche' : alt < 1 ? (tarde ? 'ocaso' : 'alba') : alt < 12 ? (tarde ? 'tarde' : 'manana') : 'dia';
    const t = this.tiempo || { nubes: 10, lluvia: 0, codigo: 0 };
    const llueve = t.lluvia > 0.05 || [51, 53, 55, 61, 63, 65, 80, 81, 82, 95, 96, 99].includes(t.codigo);
    const cubierto = t.nubes >= 80 || llueve;
    const COL = { noche: ['#08112b', '#1b2c5c'], alba: ['#2c3e74', '#e98a7f'], manana: ['#3e7fc9', '#f3c38f'], dia: ['#2f78c8', '#86bdea'], tarde: ['#3a69b4', '#f0a660'], ocaso: ['#2a2b66', '#e2637a'] };
    let [c1, c2] = COL[fase];
    if (cubierto) { c1 = fase === 'noche' ? '#121a2c' : '#55657d'; c2 = fase === 'noche' ? '#27324a' : '#8b9ab0'; }
    root.dataset.cielo = fase;
    const caja = box.getBoundingClientRect();
    const W = 400, H = Math.max(40, Math.min(220, Math.round(W * ((caja.height || 120) / (caja.width || 400)))));
    if (!this.ro && window.ResizeObserver) { let alto = caja.height; this.ro = new ResizeObserver(() => { const h = box.getBoundingClientRect().height; if (Math.abs(h - alto) > 2) { alto = h; this.pintar(); } }); this.ro.observe(box); }
    let sol = '', luna = '', estrellas = '';
    if (alt > -3 && !cubierto) {
      const f = Math.min(1, Math.max(0, (ahora - sale) / (pone - sale)));
      const x = 30 + 340 * f, y = H - 8 - (H - 28) * Math.sin(Math.PI * f);
      const col = fase === 'dia' ? '#fff3c4' : '#ffd08a';
      sol = `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="34" fill="${col}" opacity=".25"/><circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="13" fill="${col}"/>`;
    }
    if (fase === 'noche' || fase === 'ocaso' || fase === 'alba') {
      const fl = this.faseLuna(ahora), ilum = 1 - Math.abs(fl - 0.5) * 2;    // 0 nueva, 1 llena
      if (ilum > 0.05 && !cubierto) {
        const x = 236, y = Math.min(30, H * 0.42), r = Math.min(11, H * 0.2), dx = (fl < 0.5 ? -1 : 1) * r * 2 * (1 - ilum);
        luna = `<defs><mask id="cl-m"><circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${(x + dx).toFixed(1)}" cy="${y}" r="${r}" fill="#000"/></mask></defs>
          <circle cx="${x}" cy="${y}" r="${r + 10}" fill="#fff6d8" opacity=".12"/><circle cx="${x}" cy="${y}" r="${r}" fill="#fff6d8" mask="url(#cl-m)"/>`;
      }
      if (!cubierto) {
        let sem = 7;
        const rnd = () => (sem = (sem * 9301 + 49297) % 233280) / 233280;
        for (let i = 0; i < 34; i++) estrellas += `<circle class="cl-est" style="animation-delay:${(rnd() * 4).toFixed(1)}s" cx="${(rnd() * W).toFixed(0)}" cy="${(rnd() * H * 0.8).toFixed(0)}" r="${(0.5 + rnd() * 0.9).toFixed(1)}" fill="#fff" opacity="${fase === 'noche' ? 0.85 : 0.35}"/>`;
      }
    }
    // Nubes: más cuantas más haya en el cielo de verdad
    const n = Math.min(6, Math.round(t.nubes / 18));
    const colNube = fase === 'noche' ? '#3a4766' : cubierto ? '#c7cfdb' : '#ffffff';
    const nube = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 14c0-6 5-10 11-9 2-6 9-9 15-6 3-4 11-4 14 2 6 0 10 4 9 10z" fill="${colNube}"/></g>`;
    let nubes = '';
    for (let i = 0; i < n; i++) nubes += `<g class="cl-nube" style="animation-duration:${150 + i * 37}s;animation-delay:-${i * 41}s">${nube(-60, 4 + (i * 23) % Math.max(10, H - 30), Math.min(1, H / 120) * (0.9 + (i % 3) * 0.35))}</g>`;
    let gotas = '';
    if (llueve) for (let i = 0; i < 46; i++) gotas += `<line class="cl-gota" style="animation-delay:-${((i * 0.37) % 1.1).toFixed(2)}s" x1="${(i * 8.9) % W}" y1="-10" x2="${((i * 8.9) % W) - 3}" y2="2" stroke="#d6e6ff" stroke-opacity=".55" stroke-width="1.1"/>`;
    const html = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice"><defs><linearGradient id="cl-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>
      <rect width="${W}" height="${H}" fill="url(#cl-g)"/>${estrellas}${sol}${luna}${nubes}${gotas}<rect width="${W}" height="${H}" fill="#000" opacity="${fase === 'dia' || fase === 'manana' ? 0.12 : 0.05}"/></svg>`;
    if (box.dataset.h !== html) { box.innerHTML = html; box.dataset.h = html; }
  },
};
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') cielo.pintar(); });

/* El logo de arriba a la izquierda es el mismo icono que tiene la app en el móvil (el clásico sigue el color de la app) */
let logoClasico = null;
function pintarLogo() {
  const svg = document.querySelector('.brand svg');
  if (!svg) return;
  if (logoClasico == null) logoClasico = svg.outerHTML;
  const k0 = settings.iconoApp === 'Estaciones' ? estacionActual() : settings.iconoApp;
  const k = k0 && k0 !== 'Clasico' ? k0 : '';
  if ((svg.dataset.icono || '') === k) return;
  svg.outerHTML = k && typeof ICONOS_APP_ARTE !== 'undefined' && ICONOS_APP_ARTE[k] ? iconoAppSVG(k).replace('<svg ', `<svg class="logo-alt" data-icono="${k}" `) : logoClasico;
}
function revisarFiesta() { const f = `${tematicaActiva()}|${diaEspecial() || ''}`; if (firmaFiesta && f !== firmaFiesta) applyTheme(); firmaFiesta = f; }
/* Decoración festiva: unos pocos elementos que caen o flotan (solo CSS, se paran en segundo plano
   y con «Reducir animaciones»). Nada de imágenes externas ni bucles en JavaScript. */
/* Dibujos propios (SVG) para cada fiesta. Escudos e insignias genéricos, no de ninguna hermandad concreta. */
const PIEZAS = {"escudo": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 40 40\"><path d=\"M14 5l3 3 3-4 3 4 3-3v4H14z\" fill=\"#e2b74a\"/><path d=\"M8 10h24v11q0 11-12 16Q8 32 8 21z\" fill=\"#6d1a2a\" stroke=\"#e2b74a\" stroke-width=\"2\"/><path d=\"M20 14v18M14 20h12\" stroke=\"#e2b74a\" stroke-width=\"3\" stroke-linecap=\"round\"/><circle cx=\"20\" cy=\"20\" r=\"2\" fill=\"#6d1a2a\" stroke=\"#e2b74a\"/></svg>", "capirote": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 40 40\"><path d=\"M20 1 29 25H11z\" fill=\"#4b1f6f\"/><path d=\"M11 25q9 4 18 0l4 14H7z\" fill=\"#4b1f6f\"/><path d=\"M11 25q9 4 18 0\" fill=\"none\" stroke=\"#3a1557\" stroke-width=\"1\"/><ellipse cx=\"17\" cy=\"19\" rx=\"1.5\" ry=\"1\" fill=\"#120818\"/><ellipse cx=\"23\" cy=\"19\" rx=\"1.5\" ry=\"1\" fill=\"#120818\"/><circle cx=\"20\" cy=\"32\" r=\"2.6\" fill=\"#e2b74a\"/><path d=\"M7 39h26\" stroke=\"#f4efe1\" stroke-width=\"1.5\"/></svg>", "cirial": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 40 40\"><path d=\"M19.2 14h1.6v25h-1.6z\" fill=\"#c99a2e\"/><circle cx=\"20\" cy=\"22\" r=\"1.6\" fill=\"#e2b74a\"/><circle cx=\"20\" cy=\"30\" r=\"1.6\" fill=\"#e2b74a\"/><path d=\"M13 13h14l-3 4h-8z\" fill=\"#e2b74a\"/><path d=\"M15 11h10v2H15z\" fill=\"#c99a2e\"/><path d=\"M18 5h4v6h-4z\" fill=\"#f6f1e2\"/><path d=\"M20 .5q3 2.6 0 4.5-3-1.9 0-4.5z\" fill=\"#ffb02e\"/></svg>", "candelabro": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 40 40\"><path d=\"M20 38V14M20 31 8 19M20 31l12-12M20 25l-7-10M20 25l7-10\" stroke=\"#e2b74a\" stroke-width=\"1.8\" fill=\"none\" stroke-linecap=\"round\"/><path d=\"M15 38h10\" stroke=\"#c99a2e\" stroke-width=\"3\"/><rect x=\"18.8\" y=\"8\" width=\"2.4\" height=\"6\" fill=\"#f6f1e2\"/><path d=\"M20 4.5q2 1.8 0 3.3-2-1.5 0-3.3z\" fill=\"#ffb02e\"/><rect x=\"6.8\" y=\"13\" width=\"2.4\" height=\"6\" fill=\"#f6f1e2\"/><path d=\"M8 9.5q2 1.8 0 3.3-2-1.5 0-3.3z\" fill=\"#ffb02e\"/><rect x=\"30.8\" y=\"13\" width=\"2.4\" height=\"6\" fill=\"#f6f1e2\"/><path d=\"M32 9.5q2 1.8 0 3.3-2-1.5 0-3.3z\" fill=\"#ffb02e\"/><rect x=\"11.8\" y=\"9\" width=\"2.4\" height=\"6\" fill=\"#f6f1e2\"/><path d=\"M13 5.5q2 1.8 0 3.3-2-1.5 0-3.3z\" fill=\"#ffb02e\"/><rect x=\"25.8\" y=\"9\" width=\"2.4\" height=\"6\" fill=\"#f6f1e2\"/><path d=\"M27 5.5q2 1.8 0 3.3-2-1.5 0-3.3z\" fill=\"#ffb02e\"/></svg>", "incensario": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 40 40\"><path d=\"M20 1v8M13 2l4 10M27 2l-4 10\" stroke=\"#c99a2e\" stroke-width=\"1.1\"/><circle cx=\"20\" cy=\"2\" r=\"1.6\" fill=\"#e2b74a\"/><path d=\"M12 14q8-6 16 0z\" fill=\"#e2b74a\"/><path d=\"M11 15h18q0 11-9 13-9-2-9-13z\" fill=\"#d9a93a\"/><path d=\"M14 18h12M15 22h10\" stroke=\"#a87b1e\" stroke-width=\"1\"/><path d=\"M17 28h6v3h-6zM13 33h14v2H13z\" fill=\"#c99a2e\"/><path d=\"M31 10q4-3 1-7M34 13q4-4 1-9\" stroke=\"#d8d2c4\" stroke-width=\"1.3\" fill=\"none\" opacity=\".8\"/></svg>", "naveta": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 40 40\"><path d=\"M4 18q16 13 32 0-16 4-32 0z\" fill=\"#e2b74a\"/><path d=\"M6 18q14 3 28 0\" stroke=\"#a87b1e\" fill=\"none\"/><path d=\"M8 15q12-5 24 0\" fill=\"#d9a93a\"/><circle cx=\"20\" cy=\"12\" r=\"1.8\" fill=\"#e2b74a\"/><path d=\"M18 26h4l2 7h-8z\" fill=\"#c99a2e\"/><path d=\"M13 34h14\" stroke=\"#c99a2e\" stroke-width=\"2.5\"/></svg>", "regalo": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 40 40\"><rect x=\"7\" y=\"17\" width=\"26\" height=\"20\" rx=\"2\" fill=\"#d42a3c\"/><rect x=\"5\" y=\"12\" width=\"30\" height=\"7\" rx=\"2\" fill=\"#ef4655\"/><rect x=\"18\" y=\"12\" width=\"4\" height=\"25\" fill=\"#f5c518\"/><path d=\"M20 12C14 3 7 9 20 12 33 9 26 3 20 12z\" fill=\"none\" stroke=\"#f5c518\" stroke-width=\"2.4\"/></svg>", "arbol": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 40 40\"><path d=\"M20 4l9 12h-4l8 10h-6l8 9H5l8-9H7l8-10h-4z\" fill=\"#1d7a3a\"/><rect x=\"17\" y=\"35\" width=\"6\" height=\"4\" fill=\"#7a4a1f\"/><circle cx=\"15\" cy=\"22\" r=\"1.8\" fill=\"#ff3b3b\"/><circle cx=\"25\" cy=\"29\" r=\"1.8\" fill=\"#ffd23b\"/><circle cx=\"23\" cy=\"17\" r=\"1.6\" fill=\"#3bb8ff\"/><circle cx=\"13\" cy=\"31\" r=\"1.6\" fill=\"#ffd23b\"/><path d=\"M20 0l1.4 2.9 3.2.4-2.3 2.2.6 3.1L20 7l-2.9 1.6.6-3.1-2.3-2.2 3.2-.4z\" fill=\"#f5c518\"/></svg>", "estrella": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 40 40\"><path d=\"M20 3l4.7 10.2 11.1 1.2-8.3 7.5 2.4 11L20 27.3 10.1 33l2.4-11-8.3-7.5 11.1-1.2z\" fill=\"#f5c518\"/></svg>", "copo": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 40 40\"><g stroke=\"#fff\" stroke-width=\"2.2\" stroke-linecap=\"round\" fill=\"none\"><path d=\"M20 3v34M5.3 11.5l29.4 17M5.3 28.5l29.4-17\"/><path d=\"M15 6l5 4 5-4M15 34l5-4 5 4M5 17l6 1-1-6M35 23l-6-1 1 6M5 23l6-1-1 6M35 17l-6 1 1-6\"/></g></svg>", "abanico": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 40 40\"><path d=\"M20 34 3 17a24 24 0 0 1 34 0z\" fill=\"#e5303c\"/><g stroke=\"#9c1420\" stroke-width=\".8\"><path d=\"M20 34 32.0 21.9\"/><path d=\"M20 34 29.4 19.8\"/><path d=\"M20 34 26.4 18.3\"/><path d=\"M20 34 23.3 17.3\"/><path d=\"M20 34 19.9 17.0\"/><path d=\"M20 34 16.6 17.3\"/><path d=\"M20 34 13.5 18.3\"/><path d=\"M20 34 10.5 19.9\"/><path d=\"M20 34 8.0 22.0\"/></g><g fill=\"#fff\"><circle cx=\"10\" cy=\"19\" r=\"1.6\"/><circle cx=\"16\" cy=\"14\" r=\"1.6\"/><circle cx=\"24\" cy=\"14\" r=\"1.6\"/><circle cx=\"30\" cy=\"19\" r=\"1.6\"/><circle cx=\"13\" cy=\"24\" r=\"1.6\"/><circle cx=\"20\" cy=\"19\" r=\"1.6\"/><circle cx=\"27\" cy=\"24\" r=\"1.6\"/></g><path d=\"M3 17a24 24 0 0 1 34 0\" fill=\"none\" stroke=\"#f7f3e8\" stroke-width=\"1.5\"/><rect x=\"18\" y=\"33\" width=\"4\" height=\"6\" rx=\"1\" fill=\"#6b3b1f\"/></svg>", "sombrero": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 40 40\"><ellipse cx=\"20\" cy=\"28\" rx=\"18\" ry=\"5\" fill=\"#1d1d1d\"/><path d=\"M11 27V16q0-4 9-4t9 4v11z\" fill=\"#262626\"/><rect x=\"11\" y=\"22\" width=\"18\" height=\"3\" fill=\"#7a1f2b\"/><ellipse cx=\"20\" cy=\"16\" rx=\"9\" ry=\"2.4\" fill=\"#333\"/></svg>", "castanuelas": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 40 40\"><path d=\"M14 8q8 0 8 12t-8 12q-8 0-8-12t8-12z\" fill=\"#8a4a1f\"/><path d=\"M26 10q8 0 8 12t-8 12q-6 0-7.5-6\" fill=\"#a85d28\"/><path d=\"M14 8q2-5 6-4 4-1 6 6\" stroke=\"#e5303c\" stroke-width=\"2\" fill=\"none\"/><circle cx=\"14\" cy=\"20\" r=\"2\" fill=\"#5e2f12\"/></svg>", "farolillo": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 40 40\"><path d=\"M20 0v5\" stroke=\"#5b4a2a\"/><rect x=\"15\" y=\"5\" width=\"10\" height=\"3\" rx=\"1\" fill=\"#2b2b2b\"/><ellipse cx=\"20\" cy=\"21\" rx=\"13\" ry=\"13\" fill=\"#0f8a3c\"/><path d=\"M20 8q-12 13 0 26M20 8q12 13 0 26M20 8q-6 13 0 26M20 8q6 13 0 26\" stroke=\"#0a6129\" fill=\"none\" stroke-width=\".9\"/><g fill=\"#fff\"><circle cx=\"13\" cy=\"17\" r=\"1.6\"/><circle cx=\"20\" cy=\"14\" r=\"1.6\"/><circle cx=\"27\" cy=\"17\" r=\"1.6\"/><circle cx=\"16\" cy=\"25\" r=\"1.6\"/><circle cx=\"24\" cy=\"25\" r=\"1.6\"/></g><rect x=\"16\" y=\"33\" width=\"8\" height=\"3\" rx=\"1\" fill=\"#2b2b2b\"/></svg>", "murcielago": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 40 40\"><path d=\"M20 17c-3-4-5-4-6-2-2-4-7-5-12-2 4 1 5 4 5 7 2-2 5-2 6 1 2-2 4-1 7 2 3-3 5-4 7-2 1-3 4-3 6-1 0-3 1-6 5-7-5-3-10-2-12 2-1-2-3-2-6 2z\" fill=\"#1b0d24\"/><path d=\"M17 13l1 3M23 13l-1 3\" stroke=\"#1b0d24\" stroke-width=\"2\"/><circle cx=\"18.6\" cy=\"17\" r=\".9\" fill=\"#ffb02e\"/><circle cx=\"21.4\" cy=\"17\" r=\".9\" fill=\"#ffb02e\"/></svg>", "calabaza": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 40 40\"><ellipse cx=\"20\" cy=\"24\" rx=\"16\" ry=\"12\" fill=\"#ff8a1f\"/><path d=\"M20 12q-9 12 0 24M20 12q9 12 0 24M20 12q-15 12 0 24M20 12q15 12 0 24\" stroke=\"#d9650a\" fill=\"none\" stroke-width=\"1.2\"/><path d=\"M19 13q0-6 4-9\" stroke=\"#3c7a2a\" stroke-width=\"3\" fill=\"none\" stroke-linecap=\"round\"/><path d=\"M11 20l5 3-5 2zM29 20l-5 3 5 2z\" fill=\"#3a1500\"/><path d=\"M11 28q9 7 18 0l-3 1-2-2-2 2-2-2-2 2-2-2-2 2z\" fill=\"#3a1500\"/></svg>", "fantasma": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 40 40\"><path d=\"M8 37V18Q8 5 20 5t12 13v19l-4-3-4 3-4-3-4 3-4-3z\" fill=\"#f4f1ff\"/><ellipse cx=\"16\" cy=\"18\" rx=\"2\" ry=\"3\" fill=\"#222\"/><ellipse cx=\"24\" cy=\"18\" rx=\"2\" ry=\"3\" fill=\"#222\"/><ellipse cx=\"20\" cy=\"26\" rx=\"2.4\" ry=\"2\" fill=\"#222\"/></svg>", "arana": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 40 40\"><path d=\"M20 0v14\" stroke=\"#ddd\" stroke-width=\".7\"/><g stroke=\"#111\" stroke-width=\"1.4\" fill=\"none\"><path d=\"M17 18l-7-4-3 5M17 21l-9 0-2 5M17 23l-7 4-1 6M23 18l7-4 3 5M23 21l9 0 2 5M23 23l7 4 1 6\"/></g><ellipse cx=\"20\" cy=\"21\" rx=\"5\" ry=\"6\" fill=\"#111\"/><circle cx=\"20\" cy=\"15\" r=\"3\" fill=\"#111\"/><circle cx=\"19\" cy=\"14.5\" r=\".7\" fill=\"#ff3b3b\"/><circle cx=\"21\" cy=\"14.5\" r=\".7\" fill=\"#ff3b3b\"/></svg>", "gorro": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 40 40\"><path d=\"M7 31C9 17 17 7 28 8c4 .4 6 4 4 8-2-2-4-2-5 0 0 6-1 11-1 15z\" fill=\"#d42a3c\"/><path d=\"M14 14c4-5 9-6 13-5\" stroke=\"#ef4655\" stroke-width=\"2\" fill=\"none\" stroke-linecap=\"round\"/><rect x=\"4\" y=\"28\" width=\"26\" height=\"8\" rx=\"4\" fill=\"#fff\"/><circle cx=\"33\" cy=\"17\" r=\"4.5\" fill=\"#fff\"/></svg>", "uvas": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 40 40\"><path d=\"M20 9V4M20 7c3-4 8-4 10-2-3 3-7 3-10 2z\" stroke=\"#3c7a2a\" stroke-width=\"2\" fill=\"#5aa63a\" stroke-linecap=\"round\"/><g fill=\"#8bc34a\" stroke=\"#4e7f21\" stroke-width=\"1\"><circle cx=\"13\" cy=\"13\" r=\"4.3\"/><circle cx=\"21.5\" cy=\"12\" r=\"4.3\"/><circle cx=\"29\" cy=\"14\" r=\"4.3\"/><circle cx=\"17\" cy=\"20\" r=\"4.3\"/><circle cx=\"25.5\" cy=\"20.5\" r=\"4.3\"/><circle cx=\"12\" cy=\"22\" r=\"4\"/><circle cx=\"21\" cy=\"27.5\" r=\"4.2\"/><circle cx=\"29\" cy=\"26\" r=\"3.8\"/><circle cx=\"16\" cy=\"30\" r=\"3.8\"/><circle cx=\"22\" cy=\"35\" r=\"3.6\"/></g><g fill=\"#fff\" opacity=\".55\"><circle cx=\"11.5\" cy=\"11.5\" r=\"1.2\"/><circle cx=\"20\" cy=\"10.5\" r=\"1.2\"/><circle cx=\"15.5\" cy=\"18.5\" r=\"1.2\"/><circle cx=\"24\" cy=\"19\" r=\"1.2\"/><circle cx=\"19.5\" cy=\"26\" r=\"1.2\"/></g></svg>", "copa": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 40 40\"><path d=\"M13 4h14l-1 11c-.5 5-3 8-6 8s-5.500-3-6-8z\" fill=\"#f5c518\" fill-opacity=\".35\" stroke=\"#f1e3b0\" stroke-width=\"1.8\" stroke-linejoin=\"round\"/><path d=\"M13.6 11h12.8l-.4 4c-.5 4.500-2.800 7-6 7s-5.500-2.500-6-7z\" fill=\"#f5c518\"/><path d=\"M20 23v11M14 36h12\" stroke=\"#f1e3b0\" stroke-width=\"2.2\" stroke-linecap=\"round\"/><g fill=\"#fff\"><circle cx=\"18\" cy=\"16\" r=\".9\"/><circle cx=\"21.5\" cy=\"13.5\" r=\".8\"/><circle cx=\"20\" cy=\"19\" r=\".7\"/></g><g stroke=\"#f5c518\" stroke-width=\"1.6\" stroke-linecap=\"round\"><path d=\"M30 6l3-2M31 10h4M29 2l1-1\"/></g></svg>", "reloj": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 40 40\"><circle cx=\"20\" cy=\"21\" r=\"15\" fill=\"#fff7e0\" stroke=\"#e2b74a\" stroke-width=\"3\"/><g stroke=\"#7a5a12\" stroke-width=\"1.6\" stroke-linecap=\"round\"><path d=\"M20 8.5v3M20 30.5v3M7.5 21h3M29.5 21h3\"/></g><path d=\"M20 21V11.5M20 21l-.8-6\" stroke=\"#1a1a1a\" stroke-width=\"2.4\" stroke-linecap=\"round\"/><circle cx=\"20\" cy=\"21\" r=\"1.8\" fill=\"#d42a3c\"/><path d=\"M14 5.500l-3-2.500M26 5.500l3-2.500\" stroke=\"#e2b74a\" stroke-width=\"2.4\" stroke-linecap=\"round\"/></svg>", "serpentina": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 40 40\"><path d=\"M1.4 3.6L1.4 5.1L6.2 5.8L6.6 4.4zM1.4 5.2L1.8 6.6L5.4 7.1L6.2 5.7zM1.8 6.7L2.5 8.1L4.5 8.3L5.5 7zM2.5 8.2L3.2 9.5L3.8 9.5L4.5 8.2zM9.1 14.5L10.5 15.2L10.5 13.2L9.1 13.9zM10.5 15.2L12 16L11.8 12.3L10.4 13.2zM12.1 15.9L13.6 16.4L13.2 11.6L11.8 12.3zM13.6 16.4L15 16.5L14.6 11.3L13.2 11.6zM15 16.5L16.4 16.2L16.1 11.4L14.7 11.3zM16.3 16.2L17.6 15.6L17.6 12L16.2 11.4zM17.5 15.6L18.8 14.9L18.9 12.9L17.7 12zM18.7 14.8L19.9 14.4L20 13.8L19 12.9zM22.8 21.1L22 22.4L23.9 22.7L23.4 21.2zM22 22.4L20.9 23.7L24.6 24.3L23.9 22.7zM20.9 23.7L20.2 25.1L24.9 25.8L24.6 24.3zM20.2 25.2L19.8 26.5L24.9 27.2L24.9 25.7zM19.8 26.7L19.9 28L24.7 28.4L25 27.1zM19.9 28.2L20.4 29.5L24.1 29.5L24.7 28.2zM20.4 29.7L21.4 30.7L23.4 30.5L24.1 29.2zM21.4 30.9L22.4 31.7L23 31.5L23.4 30.3zM30.7 34.4L32.2 35L32 33L30.6 33.8zM32.2 35L33.7 35.7L33.4 32.1L32 33zM33.7 35.7L35.1 36.2L34.9 31.4L33.5 32zM35 36.2L36.4 36.4L36.3 31.2L35 31.4z\" fill=\"#ffd23f\" stroke=\"#ffd23f\" stroke-width=\".3\" stroke-linejoin=\"round\"/><path d=\"M3.2 9.5L2.7 10.7L4.6 10.5L3.8 9.4zM2.7 10.9L2.2 12.1L5.7 11.1L4.6 10.3zM2.3 12.5L2.3 13.6L6.5 11.3L5.5 10.7zM2.6 14.1L3.1 14.9L6.9 11.3L6.1 10.8zM3.6 15.3L4.5 15.6L7.1 11.5L6.4 10.9zM5 15.8L6.2 15.7L7.4 12.2L6.6 11.3zM6.4 15.7L7.7 15.1L8.1 13.2L7.1 12.1zM7.8 15.1L9.1 14.5L9.2 13.9L8 13.1zM19.9 14.4L20.6 15.4L21.3 13.5L20.1 13.8zM20.4 15.3L20.8 16.5L22.7 13.4L21.5 13.6zM20.4 16.2L20.6 17.2L24.1 13.9L23.1 13.7zM20.3 16.7L20.5 17.7L25.1 15.2L24.5 14.4zM20.3 17.1L20.8 18.1L25.4 16.7L25.3 15.7zM20.7 17.7L21.4 18.8L25.1 18.3L25.5 17.1zM21.4 18.5L22.2 19.8L24.2 19.8L25.1 18.5zM22.2 19.7L22.8 21.1L23.4 21.2L24.2 19.9zM22.4 31.7L22.3 32.9L24 31.9L23 31.4zM22.4 33.1L22.4 34.3L25.1 31.8L23.9 31.7zM22.8 34.6L23.3 35.6L25.8 31.5L24.7 31.5zM23.7 35.8L24.6 36.4L26.4 31.5L25.4 31.3zM25.1 36.5L26.2 36.5L27.1 31.8L26 31.4zM26.5 36.5L27.8 36L28 32.4L26.8 31.7zM27.9 36L29.3 35.2L29.2 33.2L27.9 32.4zM29.3 35.2L30.7 34.4L30.6 33.8L29.2 33.2z\" fill=\"#d9a300\" stroke=\"#d9a300\" stroke-width=\".3\" stroke-linejoin=\"round\"/><path d=\"M20.1 2.8L20.1 3.7L23.7 4.1L23.9 3.2zM20.1 3.8L20.4 4.7L23.3 5L23.7 4.1zM20.4 4.8L20.8 5.7L22.7 5.8L23.3 4.9zM20.8 5.8L21.5 6.6L22.1 6.6L22.7 5.7zM21.5 6.6L21.6 7.4L22.2 7.3L22.1 6.5zM27.3 11.1L28.1 11.9L28.4 10L27.4 10.5zM28.1 11.9L29 12.5L29.4 9.6L28.4 10zM29 12.5L29.8 12.9L30.4 9.4L29.4 9.6zM29.8 12.9L30.6 13.2L31.3 9.5L30.4 9.4zM30.5 13.2L31.3 13.3L32.3 9.8L31.5 9.5zM31.1 13.2L32 13.2L33 10.5L32.4 9.9zM31.8 13.1L32.7 13L33.6 11.4L33.2 10.6zM32.5 12.9L33.5 12.9L33.9 12.4L33.7 11.5zM33.4 12.8L33.8 13.4L34.3 13L33.9 12.4zM34 20.7L33.3 21.5L35.2 21.6L34.6 20.7zM33.3 21.6L32.8 22.5L35.8 22.4L35.2 21.6zM32.9 22.6L32.6 23.4L36.2 22.9L35.7 22.2zM32.7 23.7L32.8 24.4L36.4 23.4L36.1 22.7z\" fill=\"#ff6f9b\" stroke=\"#ff6f9b\" stroke-width=\".3\" stroke-linejoin=\"round\"/><path d=\"M21.6 7.4L21.2 8.3L23 7.8L22.2 7.3zM21.3 8.5L21.1 9.3L23.7 8L23 7.6zM21.3 9.6L21.4 10.3L24.2 8.1L23.6 7.8zM21.7 10.6L22.1 11.1L24.6 8.2L24 7.8zM22.4 11.3L23.1 11.5L24.9 8.4L24.3 8zM23.3 11.7L24.2 11.6L25.2 8.9L24.6 8.3zM24.3 11.7L25.3 11.4L25.8 9.6L25.1 8.9zM25.3 11.4L26.3 11L26.5 10.3L25.7 9.6zM26.3 11L27.3 11.1L27.4 10.5L26.4 10.3zM33.8 13.3L33.5 14.2L35.2 13.4L34.4 13zM33.5 14L33.2 14.9L36 14.1L35.3 13.5zM33.2 14.7L32.9 15.5L36.5 15L36 14.3zM32.9 15.3L32.8 16.1L36.6 16L36.5 15.2zM32.8 16L32.9 16.9L36.5 17L36.6 16.2zM32.9 16.8L33.2 17.8L36.1 18L36.5 17.1zM33.2 17.7L33.6 18.7L35.4 18.9L36.1 18.1zM33.6 18.7L34.1 19.7L34.7 19.8L35.4 18.9zM34.1 19.7L34 20.7L34.6 20.7L34.7 19.8z\" fill=\"#c93a68\" stroke=\"#c93a68\" stroke-width=\".3\" stroke-linejoin=\"round\"/></svg>", "confeti": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 40 40\"><rect x=\"6\" y=\"8\" width=\"7\" height=\"4\" rx=\"1\" fill=\"#f5c518\" transform=\"rotate(-25 9 10)\"/><rect x=\"24\" y=\"5\" width=\"7\" height=\"4\" rx=\"1\" fill=\"#ef4655\" transform=\"rotate(30 27 7)\"/><circle cx=\"31\" cy=\"22\" r=\"2.6\" fill=\"#3dbbf0\"/><rect x=\"12\" y=\"24\" width=\"7\" height=\"4\" rx=\"1\" fill=\"#8a5cf6\" transform=\"rotate(55 15 26)\"/><circle cx=\"20\" cy=\"15\" r=\"2.2\" fill=\"#2fb36d\"/><rect x=\"22\" y=\"31\" width=\"7\" height=\"4\" rx=\"1\" fill=\"#f08c00\" transform=\"rotate(-40 25 33)\"/><circle cx=\"8\" cy=\"33\" r=\"2.2\" fill=\"#e0479e\"/></svg>", "fuego": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 40 40\"><g stroke-linecap=\"round\" stroke-width=\"2.2\"><g stroke=\"#ffd54a\"><path d=\"M20 15V5M20 25v10M15 20H5M25 20h10\"/></g><g stroke=\"#ff6f91\"><path d=\"M16.5 16.5l-7-7M23.5 23.5l7 7M23.5 16.5l7-7M16.5 23.5l-7 7\"/></g></g><g fill=\"#fff\"><circle cx=\"20\" cy=\"3.5\" r=\"1.6\"/><circle cx=\"20\" cy=\"36.5\" r=\"1.6\"/><circle cx=\"3.5\" cy=\"20\" r=\"1.6\"/><circle cx=\"36.5\" cy=\"20\" r=\"1.6\"/></g><g fill=\"#ffd54a\"><circle cx=\"8.3\" cy=\"8.3\" r=\"1.4\"/><circle cx=\"31.7\" cy=\"31.7\" r=\"1.4\"/><circle cx=\"31.7\" cy=\"8.3\" r=\"1.4\"/><circle cx=\"8.3\" cy=\"31.7\" r=\"1.4\"/></g><circle cx=\"20\" cy=\"20\" r=\"2.5\" fill=\"#fff\"/></svg>", "corona": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 40 40\"><path d=\"M5 14l7 7 8-12 8 12 7-7-3 18H8z\" fill=\"#f5c518\" stroke=\"#b8860b\" stroke-width=\"1.6\" stroke-linejoin=\"round\"/><rect x=\"8\" y=\"30\" width=\"24\" height=\"5\" rx=\"1.5\" fill=\"#e2a90c\" stroke=\"#b8860b\" stroke-width=\"1.4\"/><circle cx=\"20\" cy=\"24\" r=\"2.6\" fill=\"#d42a3c\"/><circle cx=\"13\" cy=\"26\" r=\"1.8\" fill=\"#2f7de0\"/><circle cx=\"27\" cy=\"26\" r=\"1.8\" fill=\"#2fb36d\"/><g fill=\"#f5c518\" stroke=\"#b8860b\" stroke-width=\"1.2\"><circle cx=\"5\" cy=\"13\" r=\"2.2\"/><circle cx=\"20\" cy=\"8\" r=\"2.4\"/><circle cx=\"35\" cy=\"13\" r=\"2.2\"/></g></svg>", "caramelo": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 40 40\"><path d=\"M11 20L3 13v14zM29 20l8-7v14z\" fill=\"#e0479e\"/><ellipse cx=\"20\" cy=\"20\" rx=\"10\" ry=\"8\" fill=\"#ff7ab8\"/><path d=\"M14 14l6 12M20 13l6 12\" stroke=\"#fff\" stroke-width=\"2.2\" opacity=\".8\"/></svg>", "trineo": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 72\"><path d=\"M24 33q26 6 52 0q26 8 52 13\" stroke=\"#e2b74a\" stroke-width=\"1.8\" fill=\"none\" stroke-linecap=\"round\"/><g transform=\"translate(0 0)\"><path d=\"M47 37l7-3\" stroke=\"#6b3b1f\" stroke-width=\"2.2\" stroke-linecap=\"round\"/><g stroke=\"#6b3b1f\" stroke-width=\"3.2\" stroke-linecap=\"round\"><path d=\"M41 46l6 12M45 46l7 10\"/><path d=\"M22 46l-7 11M26 46l-5 12\"/></g><ellipse cx=\"33\" cy=\"41\" rx=\"16\" ry=\"8\" fill=\"#8b5a2b\"/><ellipse cx=\"33\" cy=\"45\" rx=\"11\" ry=\"3.2\" fill=\"#c79a63\"/><path d=\"M20 38L13 24l7-3 7 14z\" fill=\"#8b5a2b\"/><path d=\"M17.5 31.5l8.5-3.5 1.6 3.6-8.6 3.6z\" fill=\"#c8102e\"/><circle cx=\"22.6\" cy=\"33.6\" r=\"1.7\" fill=\"#f5c518\"/><ellipse cx=\"14\" cy=\"21\" rx=\"7\" ry=\"5\" fill=\"#8b5a2b\"/><ellipse cx=\"7.5\" cy=\"23\" rx=\"4.5\" ry=\"3.2\" fill=\"#a06c38\"/><circle cx=\"3.5\" cy=\"23\" r=\"2.6\" fill=\"#ff2d2d\"/><circle cx=\"12.5\" cy=\"19.5\" r=\"1.1\" fill=\"#1a1a1a\"/><path d=\"M19 17l5-3-1 5z\" fill=\"#6b3b1f\"/><g stroke=\"#5a3418\" stroke-width=\"1.8\" stroke-linecap=\"round\" fill=\"none\"><path d=\"M15 16l-3-9M13 11l-5-3M12.5 9l1-5\"/><path d=\"M18 16l3-9M20 11l5-2M21 9l-1-5\"/></g></g><g transform=\"translate(54 0)\"><path d=\"M47 37l7-3\" stroke=\"#6b3b1f\" stroke-width=\"2.2\" stroke-linecap=\"round\"/><g stroke=\"#6b3b1f\" stroke-width=\"3.2\" stroke-linecap=\"round\"><path d=\"M41 46l6 12M45 46l7 10\"/><path d=\"M22 46l-7 11M26 46l-5 12\"/></g><ellipse cx=\"33\" cy=\"41\" rx=\"16\" ry=\"8\" fill=\"#8b5a2b\"/><ellipse cx=\"33\" cy=\"45\" rx=\"11\" ry=\"3.2\" fill=\"#c79a63\"/><path d=\"M20 38L13 24l7-3 7 14z\" fill=\"#8b5a2b\"/><path d=\"M17.5 31.5l8.5-3.5 1.6 3.6-8.6 3.6z\" fill=\"#c8102e\"/><circle cx=\"22.6\" cy=\"33.6\" r=\"1.7\" fill=\"#f5c518\"/><ellipse cx=\"14\" cy=\"21\" rx=\"7\" ry=\"5\" fill=\"#8b5a2b\"/><ellipse cx=\"7.5\" cy=\"23\" rx=\"4.5\" ry=\"3.2\" fill=\"#a06c38\"/><circle cx=\"3.5\" cy=\"23\" r=\"2.6\" fill=\"#3a2210\"/><circle cx=\"12.5\" cy=\"19.5\" r=\"1.1\" fill=\"#1a1a1a\"/><path d=\"M19 17l5-3-1 5z\" fill=\"#6b3b1f\"/><g stroke=\"#5a3418\" stroke-width=\"1.8\" stroke-linecap=\"round\" fill=\"none\"><path d=\"M15 16l-3-9M13 11l-5-3M12.5 9l1-5\"/><path d=\"M18 16l3-9M20 11l5-2M21 9l-1-5\"/></g></g><rect x=\"190\" y=\"14\" width=\"16\" height=\"16\" rx=\"2\" fill=\"#2fb36d\"/><path d=\"M198 14v16M190 22h16\" stroke=\"#f5c518\" stroke-width=\"2.2\"/><rect x=\"203\" y=\"20\" width=\"14\" height=\"12\" rx=\"2\" fill=\"#3d6bff\"/><path d=\"M210 20v12\" stroke=\"#ff6f91\" stroke-width=\"2\"/><ellipse cx=\"200\" cy=\"34\" rx=\"14\" ry=\"9\" fill=\"#8a6a3b\"/><path d=\"M164 46v-10q0-8 9-8t9 8v10z\" fill=\"#d42a3c\"/><path d=\"M166 35l-8-2\" stroke=\"#d42a3c\" stroke-width=\"5\" stroke-linecap=\"round\"/><path d=\"M157 33q-40-14-87-11\" stroke=\"#6b3b1f\" stroke-width=\"1.2\" fill=\"none\" stroke-linecap=\"round\"/><circle cx=\"157\" cy=\"33\" r=\"2.8\" fill=\"#1a1a1a\"/><circle cx=\"173\" cy=\"21\" r=\"7.5\" fill=\"#ffd7b5\"/><circle cx=\"168.6\" cy=\"22.6\" r=\"1.7\" fill=\"#ff9e9e\" opacity=\".7\"/><circle cx=\"177.4\" cy=\"22.6\" r=\"1.7\" fill=\"#ff9e9e\" opacity=\".7\"/><path d=\"M165.5 21q0 12.5 7.5 13.5q7.5-1 7.5-13.5q-3 5-7.5 5t-7.5-5z\" fill=\"#fff\"/><ellipse cx=\"170.8\" cy=\"25\" rx=\"2.7\" ry=\"1.5\" fill=\"#fff\"/><ellipse cx=\"175.2\" cy=\"25\" rx=\"2.7\" ry=\"1.5\" fill=\"#fff\"/><circle cx=\"173\" cy=\"23.2\" r=\"1.5\" fill=\"#f28b82\"/><circle cx=\"170.4\" cy=\"19.6\" r=\"1\" fill=\"#1a1a1a\"/><circle cx=\"175.6\" cy=\"19.6\" r=\"1\" fill=\"#1a1a1a\"/><path d=\"M165.5 15q1-10 11-9.5q8 .5 11 9.5z\" fill=\"#d42a3c\"/><circle cx=\"188\" cy=\"15\" r=\"3.2\" fill=\"#fff\"/><rect x=\"164\" y=\"13\" width=\"18\" height=\"4.5\" rx=\"2.2\" fill=\"#fff\"/><path d=\"M136 40q-12-1-10 8q2 6 10 4h76q8 0 8-8V30q0-6-6-6h-4v20H140z\" fill=\"#c8102e\"/><path d=\"M142 44h66\" stroke=\"#e2b74a\" stroke-width=\"1.6\"/><path d=\"M140 55v9M206 55v9\" stroke=\"#e2b74a\" stroke-width=\"2.6\"/><path d=\"M120 58q-6 0-6 5t7 5h100q8 0 10-8\" stroke=\"#e2b74a\" stroke-width=\"3\" fill=\"none\" stroke-linecap=\"round\"/></svg>", "camellos": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 78\"><g transform=\"translate(0 0)\"><path d=\"M11 42q-4 5-3 11\" stroke=\"#a87b45\" stroke-width=\"1.6\" fill=\"none\" stroke-linecap=\"round\"/><ellipse cx=\"8\" cy=\"54\" rx=\"1.6\" ry=\"2.4\" fill=\"#8a5f30\"/><g stroke=\"#b98a52\" stroke-width=\"3.6\" stroke-linecap=\"round\" fill=\"none\"><path d=\"M17 48l-1 12 2 13\"/><path d=\"M24 49l1 12-1 12\"/><path d=\"M48 49l1 12-2 12\"/><path d=\"M54 48l2 12-1 13\"/></g><g fill=\"#7a5328\"><ellipse cx=\"18\" cy=\"74\" rx=\"2.6\" ry=\"1.2\"/><ellipse cx=\"24\" cy=\"74\" rx=\"2.6\" ry=\"1.2\"/><ellipse cx=\"47\" cy=\"74\" rx=\"2.6\" ry=\"1.2\"/><ellipse cx=\"55\" cy=\"74\" rx=\"2.6\" ry=\"1.2\"/></g><path d=\"M10 43c0-7 6-10 12-10 3-11 19-12 22 0 7 0 14 4 14 11s-6 9-12 9H18c-5 0-8-4-8-10z\" fill=\"#d2a26a\"/><path d=\"M16 49q16 5 34 0\" stroke=\"#e6c08c\" stroke-width=\"3\" fill=\"none\" stroke-linecap=\"round\"/><path d=\"M52 39c7-2 9-9 10-17l7-1c0 10-3 21-13 26z\" fill=\"#d2a26a\"/><path d=\"M61 22c0-5 4-8 9-7l7 2c2.5 1 2.5 4.500 0 5.500l-7 2.500c-4 1.200-9 .500-9-3z\" fill=\"#d2a26a\"/><circle cx=\"68\" cy=\"18.5\" r=\"1.2\" fill=\"#2a1a0a\"/><path d=\"M66.5 16.8q1.5-1 3-.3\" stroke=\"#2a1a0a\" stroke-width=\".8\" fill=\"none\"/><path d=\"M64 15.5l-1.5-4 3.5 2.500z\" fill=\"#b98a52\"/><circle cx=\"76.5\" cy=\"19.5\" r=\".8\" fill=\"#5a3a18\"/><path d=\"M71 23.5q3 .8 6-.5\" stroke=\"#8a5f30\" stroke-width=\".9\" fill=\"none\" stroke-linecap=\"round\"/><path d=\"M20 34q14-11 28 0l-2 10H22z\" fill=\"#3d6bff\"/><path d=\"M22 44h24\" stroke=\"#f5c518\" stroke-width=\"2.2\" stroke-dasharray=\"1.6 1.6\"/><path d=\"M24 37q10-4 20 0\" stroke=\"#f5c518\" stroke-width=\"1.2\" fill=\"none\"/><path d=\"M27 37l2-13q5-3 10 0l2 13z\" fill=\"#c8102e\"/><path d=\"M34 24.5v12.5\" stroke=\"#f5c518\" stroke-width=\"1.2\"/><path d=\"M38 27q5 1 7 .5\" stroke=\"#c8102e\" stroke-width=\"3.6\" stroke-linecap=\"round\"/><rect x=\"43\" y=\"23\" width=\"6.500\" height=\"6\" rx=\"1\" fill=\"#f5c518\" stroke=\"#b8860b\" stroke-width=\".6\"/><path d=\"M46.2 23v6\" stroke=\"#d42a3c\" stroke-width=\"1\"/><circle cx=\"34\" cy=\"13.5\" r=\"6\" fill=\"#ffd7b5\"/><path d=\"M28.2 12q-.6-5.500 5.800-6.200q6.400.7 5.800 6.200q-1-2-1.800-2.500v3h-8v-3q-.8.5-1.800 2.500z\" fill=\"#f2f2f2\"/><circle cx=\"30.6\" cy=\"15.6\" r=\"1.4\" fill=\"#ff9e9e\" opacity=\".55\"/><circle cx=\"37.4\" cy=\"15.6\" r=\"1.4\" fill=\"#ff9e9e\" opacity=\".55\"/><path d=\"M28 15.5q0 11 6 12q6-1 6-12q-2.5 4-6 4t-6-4z\" fill=\"#ffffff\"/><circle cx=\"31.8\" cy=\"13\" r=\".95\" fill=\"#1a1a1a\"/><circle cx=\"36.2\" cy=\"13\" r=\".95\" fill=\"#1a1a1a\"/><path d=\"M32.4 17.4q1.6.9 3.2 0\" stroke=\"#5a2a1a\" stroke-width=\".7\" fill=\"none\" stroke-linecap=\"round\" opacity=\".6\"/><path d=\"M28.5 8.5l1.2-6 2.4 3 1.9-4.200 1.9 4.200 2.4-3 1.2 6z\" fill=\"#f5c518\" stroke=\"#b8860b\" stroke-width=\".6\" stroke-linejoin=\"round\"/><rect x=\"28.3\" y=\"7.6\" width=\"11.4\" height=\"2.4\" rx=\".8\" fill=\"#e2a90c\"/><circle cx=\"34\" cy=\"8.8\" r=\".9\" fill=\"#d42a3c\"/></g><g transform=\"translate(80 0)\"><path d=\"M11 42q-4 5-3 11\" stroke=\"#a87b45\" stroke-width=\"1.6\" fill=\"none\" stroke-linecap=\"round\"/><ellipse cx=\"8\" cy=\"54\" rx=\"1.6\" ry=\"2.4\" fill=\"#8a5f30\"/><g stroke=\"#b98a52\" stroke-width=\"3.6\" stroke-linecap=\"round\" fill=\"none\"><path d=\"M17 48l-1 12 2 13\"/><path d=\"M24 49l1 12-1 12\"/><path d=\"M48 49l1 12-2 12\"/><path d=\"M54 48l2 12-1 13\"/></g><g fill=\"#7a5328\"><ellipse cx=\"18\" cy=\"74\" rx=\"2.6\" ry=\"1.2\"/><ellipse cx=\"24\" cy=\"74\" rx=\"2.6\" ry=\"1.2\"/><ellipse cx=\"47\" cy=\"74\" rx=\"2.6\" ry=\"1.2\"/><ellipse cx=\"55\" cy=\"74\" rx=\"2.6\" ry=\"1.2\"/></g><path d=\"M10 43c0-7 6-10 12-10 3-11 19-12 22 0 7 0 14 4 14 11s-6 9-12 9H18c-5 0-8-4-8-10z\" fill=\"#d2a26a\"/><path d=\"M16 49q16 5 34 0\" stroke=\"#e6c08c\" stroke-width=\"3\" fill=\"none\" stroke-linecap=\"round\"/><path d=\"M52 39c7-2 9-9 10-17l7-1c0 10-3 21-13 26z\" fill=\"#d2a26a\"/><path d=\"M61 22c0-5 4-8 9-7l7 2c2.5 1 2.5 4.500 0 5.500l-7 2.500c-4 1.200-9 .500-9-3z\" fill=\"#d2a26a\"/><circle cx=\"68\" cy=\"18.5\" r=\"1.2\" fill=\"#2a1a0a\"/><path d=\"M66.5 16.8q1.5-1 3-.3\" stroke=\"#2a1a0a\" stroke-width=\".8\" fill=\"none\"/><path d=\"M64 15.5l-1.5-4 3.5 2.500z\" fill=\"#b98a52\"/><circle cx=\"76.5\" cy=\"19.5\" r=\".8\" fill=\"#5a3a18\"/><path d=\"M71 23.5q3 .8 6-.5\" stroke=\"#8a5f30\" stroke-width=\".9\" fill=\"none\" stroke-linecap=\"round\"/><path d=\"M20 34q14-11 28 0l-2 10H22z\" fill=\"#d42a3c\"/><path d=\"M22 44h24\" stroke=\"#f5c518\" stroke-width=\"2.2\" stroke-dasharray=\"1.6 1.6\"/><path d=\"M24 37q10-4 20 0\" stroke=\"#f5c518\" stroke-width=\"1.2\" fill=\"none\"/><path d=\"M27 37l2-13q5-3 10 0l2 13z\" fill=\"#2fb36d\"/><path d=\"M34 24.5v12.5\" stroke=\"#f5c518\" stroke-width=\"1.2\"/><path d=\"M38 27q5 1 7 .5\" stroke=\"#2fb36d\" stroke-width=\"3.6\" stroke-linecap=\"round\"/><path d=\"M43.500 29h6l-.8-4.500h-4.400z\" fill=\"#e2b74a\" stroke=\"#9a6a10\" stroke-width=\".6\"/><path d=\"M44.700 24.500q1.500-2.500 3.600 0\" fill=\"#e2b74a\" stroke=\"#9a6a10\" stroke-width=\".6\"/><path d=\"M46.500 21q1-1.500 0-3\" stroke=\"#ddd\" stroke-width=\".8\" fill=\"none\" stroke-linecap=\"round\"/><circle cx=\"34\" cy=\"13.5\" r=\"6\" fill=\"#f6c9a0\"/><path d=\"M28.2 12q-.6-5.500 5.800-6.200q6.400.7 5.800 6.200q-1-2-1.800-2.500v3h-8v-3q-.8.5-1.800 2.500z\" fill=\"#9a6a3a\"/><circle cx=\"30.6\" cy=\"15.6\" r=\"1.4\" fill=\"#ff9e9e\" opacity=\".55\"/><circle cx=\"37.4\" cy=\"15.6\" r=\"1.4\" fill=\"#ff9e9e\" opacity=\".55\"/><path d=\"M28.5 16q.5 6.5 5.5 7q5-.5 5.5-7q-2.5 3.2-5.5 3.2t-5.5-3.2z\" fill=\"#9a6a3a\"/><circle cx=\"31.8\" cy=\"13\" r=\".95\" fill=\"#1a1a1a\"/><circle cx=\"36.2\" cy=\"13\" r=\".95\" fill=\"#1a1a1a\"/><path d=\"M32.4 17.4q1.6.9 3.2 0\" stroke=\"#1a1a1a\" stroke-width=\".7\" fill=\"none\" stroke-linecap=\"round\" opacity=\".6\"/><path d=\"M28.5 8.5l1.2-6 2.4 3 1.9-4.200 1.9 4.200 2.4-3 1.2 6z\" fill=\"#f5c518\" stroke=\"#b8860b\" stroke-width=\".6\" stroke-linejoin=\"round\"/><rect x=\"28.3\" y=\"7.6\" width=\"11.4\" height=\"2.4\" rx=\".8\" fill=\"#e2a90c\"/><circle cx=\"34\" cy=\"8.8\" r=\".9\" fill=\"#d42a3c\"/></g><g transform=\"translate(160 0)\"><path d=\"M11 42q-4 5-3 11\" stroke=\"#a87b45\" stroke-width=\"1.6\" fill=\"none\" stroke-linecap=\"round\"/><ellipse cx=\"8\" cy=\"54\" rx=\"1.6\" ry=\"2.4\" fill=\"#8a5f30\"/><g stroke=\"#b98a52\" stroke-width=\"3.6\" stroke-linecap=\"round\" fill=\"none\"><path d=\"M17 48l-1 12 2 13\"/><path d=\"M24 49l1 12-1 12\"/><path d=\"M48 49l1 12-2 12\"/><path d=\"M54 48l2 12-1 13\"/></g><g fill=\"#7a5328\"><ellipse cx=\"18\" cy=\"74\" rx=\"2.6\" ry=\"1.2\"/><ellipse cx=\"24\" cy=\"74\" rx=\"2.6\" ry=\"1.2\"/><ellipse cx=\"47\" cy=\"74\" rx=\"2.6\" ry=\"1.2\"/><ellipse cx=\"55\" cy=\"74\" rx=\"2.6\" ry=\"1.2\"/></g><path d=\"M10 43c0-7 6-10 12-10 3-11 19-12 22 0 7 0 14 4 14 11s-6 9-12 9H18c-5 0-8-4-8-10z\" fill=\"#d2a26a\"/><path d=\"M16 49q16 5 34 0\" stroke=\"#e6c08c\" stroke-width=\"3\" fill=\"none\" stroke-linecap=\"round\"/><path d=\"M52 39c7-2 9-9 10-17l7-1c0 10-3 21-13 26z\" fill=\"#d2a26a\"/><path d=\"M61 22c0-5 4-8 9-7l7 2c2.5 1 2.5 4.500 0 5.500l-7 2.500c-4 1.200-9 .500-9-3z\" fill=\"#d2a26a\"/><circle cx=\"68\" cy=\"18.5\" r=\"1.2\" fill=\"#2a1a0a\"/><path d=\"M66.5 16.8q1.5-1 3-.3\" stroke=\"#2a1a0a\" stroke-width=\".8\" fill=\"none\"/><path d=\"M64 15.5l-1.5-4 3.5 2.500z\" fill=\"#b98a52\"/><circle cx=\"76.5\" cy=\"19.5\" r=\".8\" fill=\"#5a3a18\"/><path d=\"M71 23.5q3 .8 6-.5\" stroke=\"#8a5f30\" stroke-width=\".9\" fill=\"none\" stroke-linecap=\"round\"/><path d=\"M20 34q14-11 28 0l-2 10H22z\" fill=\"#f08c00\"/><path d=\"M22 44h24\" stroke=\"#f5c518\" stroke-width=\"2.2\" stroke-dasharray=\"1.6 1.6\"/><path d=\"M24 37q10-4 20 0\" stroke=\"#f5c518\" stroke-width=\"1.2\" fill=\"none\"/><path d=\"M27 37l2-13q5-3 10 0l2 13z\" fill=\"#7a2a8e\"/><path d=\"M34 24.5v12.5\" stroke=\"#f5c518\" stroke-width=\"1.2\"/><path d=\"M38 27q5 1 7 .5\" stroke=\"#7a2a8e\" stroke-width=\"3.6\" stroke-linecap=\"round\"/><path d=\"M44 28.500q-.500-4 2.700-4.500q3.200.500 2.700 4.500z\" fill=\"#b48ad8\" stroke=\"#6b3f8a\" stroke-width=\".6\"/><rect x=\"45.300\" y=\"22.300\" width=\"2.800\" height=\"2\" rx=\".5\" fill=\"#f5c518\"/><circle cx=\"34\" cy=\"13.5\" r=\"6\" fill=\"#7a4a2a\"/><path d=\"M28.2 12q-.6-5.500 5.800-6.200q6.400.7 5.800 6.200q-1-2-1.800-2.500v3h-8v-3q-.8.5-1.800 2.500z\" fill=\"#1a1a1a\"/><circle cx=\"30.6\" cy=\"15.6\" r=\"1.4\" fill=\"#ff9e9e\" opacity=\".55\"/><circle cx=\"37.4\" cy=\"15.6\" r=\"1.4\" fill=\"#ff9e9e\" opacity=\".55\"/><path d=\"M28.5 16q.5 6.5 5.5 7q5-.5 5.5-7q-2.5 3.2-5.5 3.2t-5.5-3.2z\" fill=\"#1a1a1a\"/><circle cx=\"31.8\" cy=\"13\" r=\".95\" fill=\"#1a1a1a\"/><circle cx=\"36.2\" cy=\"13\" r=\".95\" fill=\"#1a1a1a\"/><path d=\"M32.4 17.4q1.6.9 3.2 0\" stroke=\"#1a1a1a\" stroke-width=\".7\" fill=\"none\" stroke-linecap=\"round\" opacity=\".6\"/><path d=\"M28.5 8.5l1.2-6 2.4 3 1.9-4.200 1.9 4.200 2.4-3 1.2 6z\" fill=\"#f5c518\" stroke=\"#b8860b\" stroke-width=\".6\" stroke-linejoin=\"round\"/><rect x=\"28.3\" y=\"7.6\" width=\"11.4\" height=\"2.4\" rx=\".8\" fill=\"#e2a90c\"/><circle cx=\"34\" cy=\"8.8\" r=\".9\" fill=\"#d42a3c\"/></g></svg>"};
const FIESTA = {
  navidad: { cosas: ['copo', 'regalo', 'copo', 'arbol', 'estrella', 'copo'], modo: 'caer', giro: 360, saludo: '¡Feliz Navidad!', sub: 'BusSev se viste de fiesta hasta Reyes', dib: 'arbol', borde: 'nieve' },
  semanasanta: { cosas: ['escudo1', 'escudo2', 'escudo3', 'escudo4', 'escudo5'], img: 'escudos', modo: 'caer', giro: 20, saludo: 'Semana Santa en Sevilla', sub: 'Muchas líneas cambian de recorrido', dib: 'cirial', borde: 'fleco', boton: 'Ver servicios de Semana Santa' },
  feria: { cosas: ['💃', 'abanico', 'sombrero', '💃', 'castanuelas', 'farolillo'], modo: 'mecer', giro: 30, saludo: '¡Feliz Feria de Abril!', sub: 'Las lanzaderas al Real, en los avisos', dib: 'abanico', borde: 'volante', boton: 'Ver servicios de Feria' },
  halloween: { cosas: ['murcielago', 'calabaza', 'fantasma', 'murcielago', 'arana', 'calabaza'], modo: 'volar', giro: 20, saludo: '¡Feliz Halloween!', sub: 'Cuidado con los murciélagos', dib: 'calabaza', borde: 'goteo' },
  // Expo 92: los dibujos son del usuario (carpeta /img/expo); no lleva vehículos de fiesta, siempre su autobús
  expo: { cosas: ['Expo1', 'Expo2', 'Expo3', 'Expo4', 'Expo5', 'Expo6'], img: 'expo', modo: 'caer', giro: 25, monorrail: true, saludo: 'Sevilla, Expo 92', sub: 'Vuelve el aire de la Cartuja. La C2 de Cercanías te deja allí.', dib: '<img src="/img/expo/Expo2.webp" alt="">' },
};
/* Días especiales de Navidad. «cruza»: un dibujo grande que cruza la pantalla de vez en cuando (el trineo de
   Papá Noel, los camellos de los Reyes); «fuegos»: fuegos artificiales que estallan aquí y allá. */
const FIESTA_DIAS = {
  papanoel: { cosas: ['copo', 'regalo', 'gorro', 'copo', 'estrella', 'regalo'], modo: 'caer', giro: 360, cruza: 'trineo', haciaIzq: true,
    saludo: '¡Feliz Navidad!', sub: 'Papá Noel ya ha pasado en su trineo', dib: 'gorro', borde: 'nieve' },
  nochevieja: { cosas: ['uvas', 'copa', 'reloj', 'serpentina', 'uvas', 'confeti'], modo: 'caer', giro: 40, fuegos: true,
    saludo: '¡Feliz Nochevieja!', sub: 'Ten preparadas las doce uvas', dib: 'uvas', borde: 'dorado' },
  anonuevo: { cosas: ['confeti', 'serpentina', 'estrella', 'confeti', 'copa', 'fuego'], modo: 'caer', giro: 360, fuegos: true,
    saludo: () => `¡Feliz Año Nuevo ${new Date().getMonth() === 0 ? new Date().getFullYear() : new Date().getFullYear() + 1}!`, sub: 'Que el bus llegue siempre a su hora', dib: 'copa', borde: 'dorado' },
  reyes: { cosas: ['corona', 'estrella', 'regalo', 'caramelo', 'corona', 'regalo'], modo: 'caer', giro: 30, cruza: 'camellos',
    saludo: '¡Felices Reyes!', sub: 'Muchos regalos y poco carbón', dib: 'corona', borde: 'dorado' },
};
function fiesta(tem, dia = null) {
  let capa = document.getElementById('fiesta');
  const f = (dia && FIESTA_DIAS[dia]) || FIESTA[tem];
  const clave = `${tem}|${dia || ''}`;
  const cielo = document.getElementById('fiesta-cielo');
  if (!f || quieto()) { capa?.remove(); cielo?.remove(); return; }
  if (capa?.dataset.t === clave) return;
  capa?.remove(); cielo?.remove();
  capa = document.createElement('div');
  capa.id = 'fiesta'; capa.className = `fiesta f-${f.modo}`; capa.dataset.t = clave; capa.setAttribute('aria-hidden', 'true');
  const n = tem === 'expo' ? 11 : 8, lados = tem !== 'expo';   // por los lados: así no pasa por detrás de los títulos
  let h = '';
  for (let i = 0; i < n; i++) {
    const c = f.cosas[i % f.cosas.length];
    const x = lados ? (i % 2 ? 93 + Math.random() * 3 : -4 + Math.random() * 3).toFixed(1) : Math.round((i + Math.random() * 0.8) * (100 / n));
    const dur = (11 + Math.random() * 9).toFixed(1), del = (-Math.random() * 20).toFixed(1), tam = Math.round(22 + Math.random() * 16);
    const dx = Math.round((Math.random() - 0.5) * (lados ? 8 : 80)), r = Math.round((Math.random() * 2 - 1) * f.giro);
    const dentro = f.img ? `<img class="fiesta-img" src="/img/${f.img}/${c}.webp" alt="" loading="lazy">` : (PIEZAS[c] || c);
    h += `<span style="left:${x}%;font-size:${Math.round(tam * 0.8)}px;width:${tam}px;height:${tam}px;animation-duration:${dur}s;animation-delay:${del}s;--dx:${dx}px;--r:${r}deg">${dentro}</span>`;
  }
  if (f.fuegos) for (let i = 0; i < 5; i++) {
    h += `<i class="f-fuego" style="left:${i % 2 ? 96 : 4}%;top:${Math.round(20 + i * 14 + Math.random() * 8)}%;animation-delay:${(i * 1.3 + Math.random()).toFixed(1)}s;--c:${['#ffd54a', '#ff6f91', '#7fe0ff', '#b7ff6a', '#ffffff'][i]}">${PIEZAS.fuego}</i>`;
  }
  capa.innerHTML = h;
  // Detrás del contenido: se ve en los huecos, no tapa los textos
  (document.querySelector('main') || document.body).prepend(capa);
  // El trineo de Papá Noel y los camellos de los Reyes cruzan por la barra de arriba, por DELANTE (para que se
  // vean bien) pero sin tapar nunca los tiempos ni las paradas; los toques pasan a través.
  const barra = document.querySelector('.topbar');
  // Expo 92: el monorraíl (el autobús de la Expo) cruza la barra sobre un carril que aparece y se borra con él
  if (f.monorrail && barra) {
    const c = document.createElement('div');
    c.id = 'fiesta-cielo'; c.setAttribute('aria-hidden', 'true');
    c.innerHTML = '<i class="mono-via"></i><img class="mono-tren" src="/img/buses/Expo.webp" alt="">';
    barra.append(c);
  }
  if (f.cruza && barra) {
    const c = document.createElement('div');
    c.id = 'fiesta-cielo'; c.setAttribute('aria-hidden', 'true');
    c.innerHTML = `<div class="f-cruza${f.haciaIzq ? ' izq' : ''}">${PIEZAS[f.cruza]}</div>`;
    barra.append(c);
  }
}
/* El cuadro de la fiesta en Favoritas: felicitación, dibujo y, si hoy no es un día corriente, el horario. Se apaga en
   Ajustes → Apariencia → «Felicitación en Favoritas» (viene encendido); entonces el horario sale en su aviso de siempre. */
function saludoFiestaHTML(hoy = new Date()) {
  const tem = tematicaActiva(), dia = diaEspecial();
  const f = (dia && FIESTA_DIAS[dia]) || FIESTA[tem];
  if (!f || settings.felicitaciones === false) return '';
  const nochebuena = !dia && tem === 'navidad' && claveDia(hoy).endsWith('-12-24');
  const texto = nochebuena ? '¡Feliz Nochebuena!' : typeof f.saludo === 'function' ? f.saludo() : f.saludo, sub = nochebuena ? 'Que la cena os siente de maravilla' : f.sub;
  const horario = servicioEnLinea(hoy);
  return `<div class="saludo-fiesta" data-k="${dia || tem}"${f.borde ? ` data-borde="${f.borde}"` : ''}><div><b>${texto}</b><span>${sub}</span></div><i class="sf-dib" aria-hidden="true">${PIEZAS[f.dib] || f.dib}</i>
    ${horario ? `<p class="sf-hora"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/></svg>${horario}</p>` : ''}
    ${f.boton ? `<a class="sf-btn" href="#avisos">${busIco()} ${f.boton}</a>` : ''}</div>`;
}
/* El cuadro y, debajo, el aviso del horario de hoy (solo si no va ya dentro del cuadro) */
function pintarFiesta() {
  const f = document.getElementById('fav-fiesta'), d = document.getElementById('fav-dia');
  if (!f) return;
  const h = saludoFiestaHTML();
  setHTML(f, h);
  if (d) setHTML(d, h ? '' : servicioHoyHTML());
}
darkMQ.addEventListener?.('change', () => { if (settings.theme === 'auto') applyTheme(); });
const animMs = (ms) => (quieto() ? 0 : ms);
document.addEventListener('click', (e) => { const a = e.target.closest('a[data-fam]'); if (a) store.set('fam', a.dataset.fam); }, true);
const vibrar = (ms) => { if (settings.vibrar) navigator.vibrate?.(ms); };
/* Un toque muy suave al pulsar pestañas y botones (solo con «Vibración» activada en Ajustes) */
document.addEventListener('click', (e) => {
  if (e.target.closest('.tabbar a, .btn, .seg button, .chip, .back-btn, .icon-btn')) vibrar(6);
}, true);
/* Cambia el contenido solo si ha cambiado (evita parpadeos y trabajo de más) */
/* Solo cambia la pantalla si el contenido es otro. Quien vacíe el elemento por su cuenta tiene que borrar también __h. */
function setHTML(el, html) { if (el && el.__h !== html) { el.innerHTML = html; el.__h = html; } }

const REFRESH_LINE_MIN = 30_000;
/* Al actualizar (sola o con ⟳) se piden tiempos nuevos de verdad; solo se reaprovecha lo de hace unos segundos */
const EDAD_REFRESCO = 5_000, EDAD_BOTON = 2_000;
const SEVILLA = [37.3891, -5.9845];

/* ================================================================== */
/* Utilidades                                                          */
/* ================================================================== */
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
/* El azul marino de TUSSAM (líneas 10 a 52, entre otras) es tan oscuro que casi no se distingue del fondo
   oscuro ni en el mapa: en toda la app se pinta con un azul algo más claro. Todo color de línea pasa por aquí. */
const AZUL_LINEAS = '#1c38a8';
const safeColor = (c, d = '#d41c2b') => (/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(String(c || '')) ? (/^#000d6f$/i.test(c) ? AZUL_LINEAS : c) : d);
function fmtDist(m) {
  if (m == null || Number.isNaN(m)) return '';
  if (m < 1000) return `${Math.max(10, Math.round(m / 10) * 10)} m`;
  return `${(m / 1000).toFixed(1).replace('.', ',')} km`;
}
const fmtClock = (d = new Date()) => d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const fmtEuro = (n) => `${n.toFixed(2).replace('.', ',')} €`;
function textOn(hex) {
  const h = safeColor(hex, '#000000').replace('#', '');
  const f = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45 ? '#111111' : '#ffffff';
}
function haversine(a, b) {
  const R = 6371000, toR = Math.PI / 180;
  const dLat = (b[0] - a[0]) * toR, dLon = (b[1] - a[1]) * toR;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * toR) * Math.cos(b[0] * toR) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 3200);
}
const isNative = () => !!window.Capacitor?.isNativePlatform?.();
function openWeb(url) {
  // Por seguridad solo se abren páginas web cifradas (https): nunca otro tipo de enlace, venga de donde venga.
  try { if (new URL(String(url)).protocol !== 'https:') return; } catch { return; }
  // Dentro de la app (pestaña del navegador encima de BusSev); si no se puede, en el navegador.
  if (window.Capacitor?.isPluginAvailable?.('Browser')) {
    window.Capacitor.nativePromise('Browser', 'open', { url, toolbarColor: '#1c1d21' }).catch(() => { location.href = url; });
  } else location.href = url;
}

/* Descargar la actualización: abre GitHub y, al volver a la app (tras bajar/instalar el APK),
   cierra esa pestaña del navegador para que no se quede abierta y vuelva a descargar al reabrirla. */
function descargarApp(url) {
  // La descarga por la API (repositorio privado) no se puede abrir en el navegador: se abre la página de versiones
  if (/^https:\/\/api\.github\.com\//.test(String(url))) url = actualizaciones.paginaVersiones() || url;
  openWeb(url);
  const onVis = () => {
    if (document.visibilityState !== 'visible') return;
    document.removeEventListener('visibilitychange', onVis);
    setTimeout(() => { try { window.Capacitor?.nativePromise?.('Browser', 'close', {}); } catch { /* */ } }, 300);
  };
  document.addEventListener('visibilitychange', onVis);
}

const ICON = {
  lupa: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="m16 16 4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  chev: '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5 8 12l7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  arriba: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  abajo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  mas: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="12" cy="19" r="2.2"/></svg>',
  expand: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0C18.5 14.8 12 21 12 21Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="10" r="2.3" fill="currentColor"/></svg>',
  bus: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="3" width="16" height="15" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M4 11h16M8 21v-3M16 21v-3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="8" cy="14.5" r="1.1" fill="currentColor"/><circle cx="16" cy="14.5" r="1.1" fill="currentColor"/></svg>',
  off: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 8.5a15 15 0 0 1 20 0M5.5 12a10 10 0 0 1 13 0M9 15.5a5 5 0 0 1 6 0M3 3l18 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="19" r="1.3" fill="currentColor"/></svg>',
  nfc: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 7.5a6.5 6.5 0 0 1 0 9M9.8 5a10 10 0 0 1 0 14M13 2.8a13 13 0 0 1 0 18.4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><rect x="15.5" y="6" width="6" height="12" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
  actualizar: '<svg class="ico-upd" viewBox="0 0 24 24" aria-hidden="true"><path d="M19.8 13.4A8 8 0 0 1 5.6 16.8M4.2 10.6A8 8 0 0 1 18.4 7.2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M18.9 3v4.4h-4.4M5.1 21v-4.4h4.4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  route: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="6" r="2.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="18" cy="18" r="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8.5 6H15a3.5 3.5 0 0 1 0 7H9a3.5 3.5 0 0 0 0 7h6.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  silla: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="4" r="2" fill="currentColor"/><path d="M10 6.5v4.5h4.5l2.5 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M14.8 15.5A5 5 0 1 1 9 11.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
};

/* ================================================================== */
/* Datos                                                               */
/* ================================================================== */
class ApiError extends Error { constructor(msg, status) { super(msg); this.status = status; } }
async function api(path, { timeout, prioridad, maxEdad } = {}) {
  // Las consultas de tiempos esperan su turno en la fila (ver backend.js): el límite es más largo
  timeout ??= /\/tiempos$/.test(path) ? 50000 : 12000;
  let t;
  try {
    return await Promise.race([
      window.BusSevBackend.get(path, { prioridad, maxEdad }),
      new Promise((_, rej) => { t = setTimeout(() => rej(Object.assign(new Error('timeout'), { name: 'AbortError' })), timeout + 3000); }),
    ]);
  } catch (e) {
    if (e.status === 429) throw new ApiError('TUSSAM va saturado ahora mismo. BusSev lo vuelve a intentar solo en unos segundos.', 429);
    if (e.status === 404) throw new ApiError('No se ha encontrado.', 404);
    if (e.status === 408) throw new ApiError('Hay muchas consultas en cola. Se actualizará en un momento.', 408);
    if (e.status === 499) throw new ApiError('Cancelado', 499);
    if (e.name === 'AbortError') throw new ApiError('La conexión está tardando demasiado. Comprueba tu cobertura.');
    throw new ApiError('No hay conexión con TUSSAM. Comprueba tu conexión a internet.');
  } finally { clearTimeout(t); }
}
/* Los nombres de TUSSAM vienen sin tildes («Fundacion Once», «Hosp. V. Rocio»): se ponen al cargar.
   La búsqueda no distingue tildes (norm), así que se sigue encontrando todo igual. */
const TILDES = { Fundacion: 'Fundación', Rocio: 'Rocío', Jeronimo: 'Jerónimo', Heliopolis: 'Heliópolis', Principes: 'Príncipes', Hercules: 'Hércules',
  Rio: 'Río', Leon: 'León', Estacion: 'Estación', Jose: 'José', Maria: 'María', Ramon: 'Ramón', Sebastian: 'Sebastián', Republica: 'República',
  Gomez: 'Gómez', Lopez: 'López', Sanchez: 'Sánchez', Fernandez: 'Fernández', Gonzalez: 'González', Rodriguez: 'Rodríguez', Jimenez: 'Jiménez',
  Diaz: 'Díaz', Dominguez: 'Domínguez', Benitez: 'Benítez', Colon: 'Colón', Quimica: 'Química', Biologia: 'Biología',
  Hiperion: 'Hiperión', Andalucia: 'Andalucía', Dario: 'Darío', Martinez: 'Martínez', Tomas: 'Tomás', Policia: 'Policía', Pabellon: 'Pabellón',
  Encarnacion: 'Encarnación', Ingenieria: 'Ingeniería', Lazaro: 'Lázaro', Japon: 'Japón', Economia: 'Economía', Olimpico: 'Olímpico', Jesus: 'Jesús',
  Aeronautica: 'Aeronáutica', Aguila: 'Águila', Gutierrez: 'Gutiérrez', Alarcon: 'Alarcón' };
const RE_TILDES = new RegExp(`\\b(${Object.keys(TILDES).join('|')})\\b`, 'g');
const conTildes = (t) => (typeof t === 'string' ? t.replace(RE_TILDES, (w) => TILDES[w]) : t);
const cache = { paradasP: null, paradaByCode: new Map(), lineasP: null, lineaByNum: new Map(), rutas: new Map(), shapes: new Map() };
function getParadas() {
  cache.paradasP ??= api('/paradas').then((list) => { for (const p of list) { p.nombre = conTildes(p.nombre); cache.paradaByCode.set(p.codigo, p); } return list; })
    .catch((e) => { cache.paradasP = null; throw e; });
  return cache.paradasP;
}
function getLineas() {
  cache.lineasP ??= api('/lineas').then((list) => { for (const l of list) { l.nombre = conTildes(l.nombre); cache.lineaByNum.set(l.numero, l); } return list; })
    .catch((e) => { cache.lineasP = null; throw e; });
  return cache.lineasP;
}
function lineaFor(label) {
  const s = String(label ?? '');
  return cache.lineaByNum.get(s) || cache.lineaByNum.get(s.padStart(2, '0')) || cache.lineaByNum.get(s.replace(/^0+(?=\w)/, '')) || null;
}
/* #52 Widget de inicio: la app guarda en el widget nativo las paradas favoritas (con su nombre), para elegir
   parada al añadirlo. Las credenciales de TUSSAM ya van cifradas dentro de Android. */
function actualizarWidget() {
  try {
    if (!window.Capacitor?.isPluginAvailable?.('BusSevWidget')) return;
    const favoritas = (favs.list() || []).map((f) => ({
      codigo: String(f.codigo),
      nombre: f.alias || cache.paradaByCode.get(String(f.codigo))?.nombre || ('Parada ' + f.codigo),
      lineas: Array.isArray(f.lineas) ? f.lineas.map(String) : [],
    }));
    window.Capacitor.nativePromise('BusSevWidget', 'setConfig', {
      favoritas,   // las credenciales ya no pasan por aquí: van cifradas en Android
      tarjetas: window.datosWidgetTarjetas?.() || [],   // widget de saldo
    }).catch(() => { /* */ });
  } catch { /* */ }
}
function getRuta(numero) {
  if (!cache.rutas.has(numero)) {
    cache.rutas.set(numero, api(`/lineas/${encodeURIComponent(numero)}/paradas`).then((stops) => {
      const by = {};
      for (const p of stops) { p.nombre = conTildes(p.nombre); (by[p.sentido] ??= []).push(p); }
      for (const k of Object.keys(by)) by[k].sort((a, b) => a.orden - b.orden);
      return by;
    }).catch((e) => { cache.rutas.delete(numero); throw e; }));
  }
  return cache.rutas.get(numero);
}
/* TUSSAM ha dado las paradas actuales de una línea y no son las que había: se olvidan las viejas en toda la app */
window.addEventListener('bussev-linea', (e) => {
  const n = e.detail?.numero;
  if (n == null) return;
  _recIdx = null; _recVer++; _horCache.clear();   // Cómo llegar y los horarios se rehacen con las paradas de hoy
  cache.rutas.delete(n);
  getRuta(n).then((ruta) => { for (const p of Object.values(ruta).flat()) if (!cache.paradaByCode.has(p.codigo)) cache.paradaByCode.set(p.codigo, p); }).catch(() => null);
});
getParadas().catch(() => null);
getLineas().catch(() => null);

/* ---------- Tramos de desvío por calle ----------
   Los recorridos guardados (GTFS y trazado del Ayuntamiento) no traen los desvíos temporales por obras. Cuando TUSSAM
   da hoy una parada que no está en el recorrido guardado y cae lejos de su trazado (o un aviso dice dónde está la
   provisional), ese tramo se vuelve a dibujar pasando por ella: primero en recta y, en cuanto llega, por las calles
   (OSRM, rutas de OpenStreetMap; solo se envían las coordenadas de las paradas). Se guarda 30 días en el móvil. */
const OSRM_URL = 'https://router.project-osrm.org';
const FUERA_M = 80;           // a más de esto del trazado guardado, la parada no está en ese camino
const CALLE_TTL = 30 * 86400_000;
const caminosEnCurso = new Map();
function distAPolilinea(p, pts) {
  let mn = Infinity;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], kx = 111320 * Math.cos(a[0] * Math.PI / 180), ky = 110540;
    const bx = (b[1] - a[1]) * kx, by = (b[0] - a[0]) * ky, px = (p[1] - a[1]) * kx, py = (p[0] - a[0]) * ky;
    const L2 = bx * bx + by * by, t = L2 ? Math.max(0, Math.min(1, (px * bx + py * by) / L2)) : 0;
    mn = Math.min(mn, Math.hypot(px - t * bx, py - t * by));
  }
  return pts.length === 1 ? haversine(p, pts[0]) : mn;
}
const largoDe = (pts) => { let d = 0; for (let i = 1; i < pts.length; i++) d += haversine(pts[i - 1], pts[i]); return d; };
const claveCamino = (pts) => 'bussev.calle.' + pts.map((q) => `${q[0].toFixed(5)},${q[1].toFixed(5)}`).join(';');
function caminoGuardado(pts) {
  try { const v = JSON.parse(localStorage.getItem(claveCamino(pts)) || 'null'); return v && Date.now() - v.at < CALLE_TTL && Array.isArray(v.pts) ? v.pts : null; } catch { return null; }
}
/* Camino por calle que pasa por estos puntos [[lat, lon], …]. Devuelve una promesa con los puntos o null. */
function pedirCamino(pts) {
  const k = claveCamino(pts);
  if (caminosEnCurso.has(k)) return caminosEnCurso.get(k);
  const coords = pts.map((q) => `${q[1].toFixed(6)},${q[0].toFixed(6)}`).join(';');
  const pr = fetch(`${OSRM_URL}/route/v1/driving/${coords}?overview=full&geometries=geojson`)
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => {
      const c = j?.routes?.[0]?.geometry?.coordinates;
      if (!Array.isArray(c) || c.length < 2) return null;
      const out = c.map(([lo, la]) => [Math.round(la * 1e5) / 1e5, Math.round(lo * 1e5) / 1e5]);
      const recta = largoDe(pts);
      if (largoDe(out) > Math.max(recta * 3, recta + 1500)) return null;   // un rodeo absurdo: mejor la recta
      try { localStorage.setItem(k, JSON.stringify({ at: Date.now(), pts: out })); } catch { /* sin espacio */ }
      return out;
    })
    .catch(() => null)
    .finally(() => caminosEnCurso.delete(k));
  caminosEnCurso.set(k, pr);
  return pr;
}
/* Tramo que pasa por estos puntos: el guardado por calle si ya lo hay; si no, en recta y se pide por calle. */
function tramoPor(puntos, pendientes) {
  const g = caminoGuardado(puntos);
  if (g) return g;
  if (navigator.onLine !== false) pendientes.push(pedirCamino(puntos));
  return puntos;
}
const pendienteDe = (pendientes) => (pendientes.length ? Promise.all(pendientes).then((r) => r.some(Boolean)) : null);
/* Paradas guardadas de fábrica para una línea y sentido */
const guardadasCache = new Map();
function codigosGuardados(numero, sentido) {
  const k = `${numero}|${sentido}`;
  if (!guardadasCache.has(k)) guardadasCache.set(k, new Set((window.BUSSEV_DATA?.recorridos || []).filter((r) => String(r[1]) === String(numero) && String(r[2]) === String(sentido)).map((r) => String(r[0]))));
  return guardadasCache.get(k);
}
/* Cambia en el trazado pts los tramos donde hay paradas nuevas fuera de él por un tramo que pasa por ellas */
function coserDesvios(pts, stops, fuera, pendientes) {
  const cerca = (p, desde) => { let best = -1, bd = Infinity; for (let j = desde; j < pts.length; j++) { const d = haversine([p.latitud, p.longitud], pts[j]); if (d < bd) { bd = d; best = j; } } return best; };
  // Índice en el trazado de cada parada que sí está en él (siempre hacia delante)
  const en = []; let desde = 0;
  stops.forEach((p, i) => { if (!fuera[i]) { const j = cerca(p, desde); en[i] = j; if (j >= 0) desde = j; } });
  const out = []; let cursor = 0, hay = false;
  for (let i = 0; i < stops.length; i++) {
    if (!fuera[i] || (i > 0 && fuera[i - 1])) continue;
    let f = i; while (f + 1 < stops.length && fuera[f + 1]) f++;
    const a = i > 0 ? en[i - 1] : -1, b = f + 1 < stops.length ? en[f + 1] : -1;
    if ((a >= 0 && b >= 0 && b < a) || a < cursor && a >= 0) continue;
    const via = stops.slice(i, f + 1).map((p) => [p.latitud, p.longitud]);
    const puntos = [...(a >= 0 ? [pts[a]] : []), ...via, ...(b >= 0 ? [pts[b]] : [])];
    const tramo = tramoPor(puntos, pendientes);
    if (a >= 0) out.push(...pts.slice(cursor, a));
    out.push(...tramo);
    cursor = b >= 0 ? b + 1 : pts.length;
    hay = true;
  }
  if (!hay) return pts;
  out.push(...pts.slice(cursor));
  return out;
}

/* Recorrido por calles (si está calculado) o en recta entre paradas. */
function getShape(numero, sentido, stops, vivo = false) {
  const key = `${numero}|${sentido}`;
  vivo = vivo || stops.some((s) => s.vivo);   // paradas puestas al día con las de TUSSAM: no valen las posiciones guardadas
  const kc = vivo ? `${key}|v|${stops.map((s) => s.codigo).join(',')}` : key;
  if (cache.shapes.has(kc)) return cache.shapes.get(kc);
  let pts, idx, desviado = false;
  const pendientes = [];
  const r = window.BUSSEV_RECORRIDOS?.[key];
  const tieneTrazado = r && Array.isArray(r.d) && r.d.length >= 4;
  if (tieneTrazado) {
    // Siempre se usa la geometría real por calle si existe.
    pts = []; let la = 0, lo = 0;
    for (let i = 0; i + 1 < r.d.length; i += 2) { la += r.d[i]; lo += r.d[i + 1]; pts.push([la / 1e5, lo / 1e5]); }
    // Desvío: TUSSAM da hoy paradas que no estaban y que no caen en el trazado guardado → ese tramo pasa por ellas
    if (vivo) {
      const guard = codigosGuardados(numero, sentido);
      const fuera = stops.map((p) => !guard.has(String(p.codigo)) && distAPolilinea([p.latitud, p.longitud], pts) > FUERA_M);
      // Un desvío son unas pocas paradas: solo se cambia ese tramo (los sentidos cruzados ya los arregla backend.js)
      const nFuera = fuera.filter(Boolean).length;
      if (nFuera && nFuera <= Math.max(3, stops.length * 0.25)) { pts = coserDesvios(pts, stops, fuera, pendientes); desviado = true; }
      // Recorrido nuevo de verdad (la app aún no tiene su dibujo): se hace entero por las calles, de parada en parada
      else if (nFuera) { pts = tramoPor(stops.map((p) => [p.latitud, p.longitud]), pendientes); desviado = true; }
    }
    if (!vivo && Array.isArray(r.s) && r.s.length === stops.length) {
      idx = r.s;   // las paradas cuadran con las guardadas: se usan tal cual (con las paradas en vivo nunca: pueden ser otras aunque haya las mismas)
    } else {
      // El nº de paradas en vivo no coincide con el guardado: se recoloca cada parada sobre el trazado real
      // (antes, al no coincidir, se tiraba el trazado y se dibujaban líneas rectas).
      idx = []; let desde = 0;
      for (const p of stops) {
        let best = desde, bd = Infinity;
        for (let j = desde; j < pts.length; j++) { const dd = haversine([p.latitud, p.longitud], pts[j]); if (dd < bd) { bd = dd; best = j; } }
        idx.push(best); desde = best;
      }
    }
    // Con las paradas actuales de TUSSAM, la línea empieza en la primera y acaba en la última: si el recorrido de la app
    // llegaba más lejos (la línea se ha acortado por obras o cambio de cabecera), se corta ahí en vez de dejar la cola vieja.
    if (vivo && idx.length >= 2) {
      const a = idx[0], b = idx[idx.length - 1];
      const cerca = (p, k) => haversine([p.latitud, p.longitud], pts[k]) <= 150;
      if (b > a && (a > 0 || b < pts.length - 1) && cerca(stops[0], a) && cerca(stops[stops.length - 1], b)) {
        pts = pts.slice(a, b + 1); idx = idx.map((i) => i - a);
      }
    }
  } else {
    pts = stops.map((p) => [p.latitud, p.longitud]);
    idx = stops.map((_, i) => i);
  }
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + haversine(pts[i - 1], pts[i]));
  const shape = { pts, idx, cum, porCalle: tieneTrazado, desviado };
  // Cuando llegue el tramo por calle, se olvida esta versión (en recta) para que el siguiente dibujo lo use
  shape.pendiente = pendienteDe(pendientes)?.then((ok) => { if (ok) cache.shapes.delete(kc); return ok; }) || null;
  cache.shapes.set(kc, shape);
  return shape;
}

/* Líneas que seguramente han cambiado: alguna parada guardada queda lejos del trazado oficial de hoy (el Ayuntamiento
   publica el dibujo nuevo antes que TUSSAM sus horarios) o tienen un aviso de desvío y pasan por tus favoritas.
   Un rato después de abrir la app se piden sus paradas actuales, para que Cómo llegar, Cerca y el mapa salgan bien. */
function lineasSospechosas() {
  const D = window.BUSSEV_DATA, R = window.BUSSEV_RECORRIDOS;
  if (!D || !R) return [];
  const pos = new Map(D.paradas.map((p) => [p.codigo, [p.latitud, p.longitud]])), formas = new Map(), out = new Set();
  for (const [cod, lin, s] of D.recorridos) {
    const k = `${lin}|${s}`, r = R[k], p = pos.get(cod);
    if (!p || !r?.d || out.has(lin)) continue;
    if (!formas.has(k)) { const pts = []; let la = 0, lo = 0; for (let i = 0; i + 1 < r.d.length; i += 2) { la += r.d[i]; lo += r.d[i + 1]; pts.push([la / 1e5, lo / 1e5]); } formas.set(k, pts); }
    if (distAPolilinea(p, formas.get(k)) > 150) out.add(lin);
  }
  return [...out];
}
let lineasMiradas = 0;
async function revisarLineasCambiadas() {
  if (navigator.onLine === false || document.visibilityState !== 'visible' || Date.now() - lineasMiradas < 3 * 3600_000) return;
  lineasMiradas = Date.now();
  await cargarMapa().catch(() => null);
  const mias = [];
  for (const f of favs.list()) for (const n of await api(`/paradas/${encodeURIComponent(f.codigo)}/lineas`).catch(() => [])) if (window.avisosTussam?.avisosDeLinea?.(n)?.length) mias.push(String(n));
  await window.BusSevBackend?.refrescarLineas?.([...new Set([...mias, ...lineasSospechosas()])].slice(0, 14));
}
setTimeout(() => revisarLineasCambiadas().catch(() => null), 20_000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(() => revisarLineasCambiadas().catch(() => null), 8000); });

/* ================================================================== */
/* Favoritas (con nombre, color y líneas a mostrar)                    */
/* ================================================================== */
/* Al cambiar las favoritas se avisa al widget, al botón de ajustes rápidos y a los accesos directos (con un poco de calma) */
let avisoFavsT = 0;
const tocadasFavs = () => { clearTimeout(avisoFavsT); avisoFavsT = setTimeout(() => actualizarWidget(), 400); };
const favs = {
  list() { return store.get('favs', []); },
  get(c) { return this.list().find((f) => f.codigo === c) || null; },
  has(c) { return !!this.get(c); },
  add(p) { const l = this.list(); if (!l.some((f) => f.codigo === p.codigo)) l.push({ codigo: p.codigo, nombre: p.nombre }); store.set('favs', l); tocadasFavs(); },
  remove(c) { store.set('favs', this.list().filter((f) => f.codigo !== c)); tocadasFavs(); },
  update(c, patch) { store.set('favs', this.list().map((f) => (f.codigo === c ? { ...f, ...patch } : f))); tocadasFavs(); },
  move(c, d) {
    const l = this.list(); const i = l.findIndex((f) => f.codigo === c); const j = i + d;
    if (i < 0 || j < 0 || j >= l.length) return;
    [l[i], l[j]] = [l[j], l[i]]; store.set('favs', l); tocadasFavs();
  },
};
function filtrarLineas(tiempos, fav) {
  if (!fav?.lineas?.length) return tiempos;
  const set = new Set(fav.lineas.map((n) => lineaFor(n)?.numero || n));
  return (tiempos || []).filter((t) => set.has(lineaFor(t.linea)?.numero || t.linea));
}

/* ================================================================== */
/* Piezas de interfaz                                                  */
/* ================================================================== */
/* ---------- Actualizaciones de la app (las publica GitHub en «Releases») ---------- */
/* Novedades de los datos de TUSSAM (líneas, paradas, recorridos y horarios que han cambiado). Las calcula
   GitHub al compilar (scripts/novedades.mjs) y llegan por dos sitios: dentro de la app (/novedades.json) y,
   escondidas, en la descripción de la versión publicada (para enseñarlas ANTES de actualizar). */
const novedades = {
  valida(n) { return n && typeof n === 'object' && Array.isArray(n.grupos) && n.grupos.length ? n : null; },
  deTexto(body) {
    try {
      const b64 = String(body || '').match(/bussev-novedades:([A-Za-z0-9+/=]+)/)?.[1];
      if (!b64) return null;
      const bin = atob(b64), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return this.valida(JSON.parse(new TextDecoder('utf-8').decode(bytes)));
    } catch { return null; }
  },
  /* Solo las que aún no has visto */
  pendientes(n) { n = this.valida(n); return n && String(n.id) !== String(store.get('novedadesVistas', '')) ? n : null; },
  html(n) {
    return `<div class="nov">${n.grupos.slice(0, 12).map((g) => `<h4>${esc(g.t)}</h4><ul>${(g.i || []).slice(0, 14).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`).join('')}</div>`;
  },
  /* Al abrir la app recién actualizada: enseña una vez lo que ha cambiado en esta versión */
  async alArrancar() {
    const build = Number(window.BUSSEV_VERSION?.build) || 0;
    if (!build) return;
    const antes = store.get('buildVisto', 0);
    let n = null;
    try { const r = await fetch('/novedades.json', { cache: 'no-store' }); if (r.ok) n = this.valida(await r.json()); } catch { /* esta versión no trae novedades */ }
    if (!antes) {   // primera vez que se abre la app: no hay nada «nuevo» que contar
      store.set('buildVisto', build); if (n) store.set('novedadesVistas', String(n.id)); return;
    }
    if (antes === build) return;
    store.set('buildVisto', build);
    const pend = this.pendientes(n);
    if (!pend) return;
    store.set('novedadesVistas', String(pend.id));
    for (let i = 0; i < 20 && document.querySelector('.modal-bg'); i++) await new Promise((ok) => setTimeout(ok, 500));
    openModal(`<h2>🚌 Novedades de esta versión</h2>
      <p class="help">BusSev se ha actualizado con los datos nuevos de TUSSAM. Esto es lo que cambia:</p>
      <div class="nov-caja">${this.html(pend)}</div>
      <div class="actions"><button class="btn" type="button" id="nov-ok">Entendido</button></div>`, (m, close) => { $('#nov-ok', m).onclick = close; });
  },
};

/* Actualizar SIN salir de la app: descarga el APK dentro de BusSev (con su barra de progreso), abre el
   instalador de Android y, al volver a abrir la app, borra lo descargado. Si el móvil no lo permite (o es la
   versión web), se hace como antes: se abre la descarga en el navegador. */
const actualizador = {
  nativo(metodo, datos = {}) { return window.Capacitor.nativePromise('Actualizador', metodo, datos); },
  /* Borra descargas antiguas (se llama al abrir la app: ahí ya está instalada la versión nueva) */
  limpiar() { if (isNative()) { try { this.nativo('limpiar').catch(() => null); } catch { /* versión sin este componente */ } } },
};
async function instalarActualizacion(url) {
  if (!isNative()) { descargarApp(url); return; }
  let cerrado = false, cerrar = () => {};
  openModal(`<h2>Actualizando BusSev</h2>
    <p class="help" id="upd-txt">Descargando la versión nueva…</p>
    <div class="upd-barra" role="progressbar" aria-valuemin="0" aria-valuemax="100"><i id="upd-prog"></i></div>
    <div class="actions"><button class="btn ghost" type="button" id="upd-cancel">Cancelar</button><button class="btn" type="button" id="upd-inst" hidden>Instalar</button></div>`, (m, close) => {
    cerrar = () => { cerrado = true; close(); };
    $('#upd-cancel', m).onclick = () => { cerrar(); actualizador.limpiar(); };
  });
  const txt = (t) => { const e = document.getElementById('upd-txt'); if (e) e.textContent = t; };
  const barra = (pc) => { const e = document.getElementById('upd-prog'); if (e) { e.style.width = `${pc}%`; e.parentElement.setAttribute('aria-valuenow', String(Math.round(pc))); } };
  const instalar = async () => {
    const r = await actualizador.nativo('instalar');
    const b = document.getElementById('upd-inst');
    if (r && r.permiso === false) {
      txt('Android pide tu permiso: activa «Permitir de esta fuente» para BusSev, vuelve atrás y pulsa Instalar.');
      if (b) { b.hidden = false; b.onclick = () => instalar().catch((e) => txt(e.message || 'No se ha podido abrir el instalador.')); }
    } else {
      txt('Se ha abierto el instalador de Android. Pulsa «Actualizar» y, al terminar, abre BusSev: lo descargado se borra solo.');
      if (b) { b.hidden = false; b.textContent = 'Instalar otra vez'; b.onclick = () => instalar().catch(() => null); }
    }
  };
  try {
    await actualizador.nativo('descargar', { url, ...(/^https:\/\/api\.github\.com\//.test(url) ? { token: actualizaciones.token() } : {}) });
    for (;;) {
      await new Promise((ok) => setTimeout(ok, 350));
      if (cerrado || !document.getElementById('upd-prog')) { actualizador.limpiar(); return; }   // cancelado o ventana cerrada
      const e = await actualizador.nativo('estado');
      if (e.error) throw new Error(e.error);
      if (e.total > 0) { barra(Math.min(100, (e.bajado / e.total) * 100)); txt(`Descargando la versión nueva… ${Math.round((e.bajado / e.total) * 100)} % (${(e.bajado / 1048576).toFixed(1)} de ${(e.total / 1048576).toFixed(1)} MB)`); }
      else if (e.bajado > 0) txt(`Descargando la versión nueva… ${(e.bajado / 1048576).toFixed(1)} MB`);
      if (e.hecho) break;
    }
    barra(100);
    await instalar();
  } catch (e) {
    // Sin el componente de instalación (versión antigua) o si falla la descarga: como antes, por el navegador
    cerrar();
    toast(`${e?.message && !/not implemented|UNIMPLEMENTED|no implement/i.test(e.message) ? e.message + '. ' : ''}Se abre la descarga en el navegador.`);
    descargarApp(url);
  }
}

const actualizaciones = {
  version: () => window.BUSSEV_VERSION || { build: 0, fecha: '', repo: '' },
  token: () => (typeof window.BUSSEV_GH?.token === 'string' && /^[\w-]{20,255}$/.test(window.BUSSEV_GH.token) ? window.BUSSEV_GH.token : ''),
  paginaVersiones() { const r = this.version().repo; return r ? `https://github.com/${r}/releases/latest` : ''; },
  /* Solo se abren enlaces de GitHub (por seguridad) */
  enlaceSeguro(u) { try { const x = new URL(u); return x.protocol === 'https:' && /(^|\.)github\.com$|(^|\.)githubusercontent\.com$/.test(x.hostname) ? x.href : ''; } catch { return ''; } },
  /* «v1.1.2» → [1,1,2] */
  partes(t) { const m = String(t || '').match(/(\d+)\.(\d+)\.(\d+)/); return m ? m.slice(1).map(Number) : null; },
  comparar(a, b) { for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; },
  nombre() { const v = this.version(); return v.version ? `v${v.version}` : 'de prueba'; },
  async buscar() {
    const v = this.version();
    if (!/^[\w.-]+\/[\w.-]+$/.test(v.repo || '')) return { estado: 'sin-repo' };
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 10000);
    try {
      // Repositorio privado: la app lleva un permiso de SOLO LECTURA de este repositorio (lo mete GitHub al compilar)
      const token = this.token();
      const r = await fetch(`https://api.github.com/repos/${v.repo}/releases/latest`, { headers: { Accept: 'application/vnd.github+json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, signal: ctrl.signal, credentials: 'omit' });
      if (!r.ok) {
        // La API de GitHub deja solo 60 consultas por hora a cada conexión (en datos móviles se comparte con mucha
        // gente), y entonces contesta 403 aunque el repositorio sea público. Se mira la página de la última versión.
        const web = await this.buscarEnWeb(v, ctrl.signal).catch(() => null);
        if (web) return web;
        if (r.status === 404 || r.status === 401) return { estado: 'privado' };   // de verdad privado: hay que entrar
        if (r.status === 403 || r.status === 429) throw new Error('GitHub ha recibido demasiadas consultas desde tu conexión. Prueba otra vez en un rato.');
        throw new Error(`GitHub ha respondido con un error (${r.status}).`);
      }
      const j = await r.json();
      const tag = String(j.tag_name || '');
      // Cada versión publicada lleva escondido su número de compilación: así se sabe si es más nueva
      // aunque tenga el mismo nombre (p. ej. la v1.1.2 recompilada con los horarios nuevos).
      const buildRemota = Number(String(j.body || '').match(/bussev-build:(\d+)/)?.[1]) || 0;
      const pr = this.partes(tag), pm = this.partes(v.version);
      let hay;
      if (buildRemota && v.build) hay = buildRemota > v.build;
      else if (pr && pm) hay = this.comparar(pr, pm) > 0;
      else hay = (Number(tag.replace(/\D/g, '')) || 0) > (v.build || 0);
      const mismoNombre = pr && pm && this.comparar(pr, pm) === 0;
      const asset = (j.assets || []).find((a) => /\.apk$/i.test(a.name || ''));
      // Privado: se descarga por la API (con el permiso); público: el enlace normal
      const apk = token && /^https:\/\/api\.github\.com\/repos\/[\w.-]+\/[\w.-]+\/releases\/assets\/\d+$/.test(asset?.url || '') ? asset.url : asset?.browser_download_url;
      const url = this.enlaceSeguro(apk || j.html_url || '') || this.paginaVersiones();
      store.set('ultimaRevisionVersion', Date.now());
      return { estado: hay ? 'nueva' : 'al-dia', nueva: pr ? `v${pr.join('.')}` : tag, mismoNombre, clave: `${tag}#${buildRemota}`, url, fecha: j.published_at || '', novedades: novedades.deTexto(j.body) };
    } finally { clearTimeout(t); }
  },
  /* Sin la API: la página pública de la última versión dice su nombre (v1.3.9) y su número de compilación */
  async buscarEnWeb(v, signal) {
    const r = await fetch(`https://github.com/${v.repo}/releases/latest`, { headers: { Accept: 'text/html' }, signal, credentials: 'omit' });
    if (!r.ok) return null;
    const html = await r.text();
    const tag = (String(r.url || '').match(/\/releases\/tag\/([\w.-]+)/) || html.match(/\/releases\/tag\/(v?\d+\.\d+\.\d+)/))?.[1] || '';
    const pr = this.partes(tag);
    if (!pr) return null;
    const buildRemota = Number(html.match(/Compilaci(?:ó|&oacute;|&#243;)n (\d+)/)?.[1]) || 0;
    const pm = this.partes(v.version);
    const hay = buildRemota && v.build ? buildRemota > v.build : pm ? this.comparar(pr, pm) > 0 : false;
    store.set('ultimaRevisionVersion', Date.now());
    return { estado: hay ? 'nueva' : 'al-dia', nueva: `v${pr.join('.')}`, mismoNombre: !!pm && this.comparar(pr, pm) === 0, clave: `${tag}#${buildRemota}`,
      url: this.enlaceSeguro(`https://github.com/${v.repo}/releases/latest/download/BusSev.apk`) || this.paginaVersiones(), fecha: '', novedades: null };
  },
  /* Al abrir la app y cada vez que vuelves a ella: si hay versión nueva, te avisa.
     - Se consulta a GitHub como mucho cada 15 minutos, y solo cuenta si ha contestado (sin conexión, se
       reintenta la próxima vez). Buscar a mano en Ajustes ya no retrasa este aviso.
     - Si dices «Ahora no», te lo recuerda pasado medio día; si sale otra compilación más nueva, avisa enseguida. */
  async revisarSola() {
    if (!settings.avisarVersion || !this.version().build || this.mirando) return;
    if (document.querySelector('.modal-bg')) return;   // hay otra ventana abierta: no se pisa
    if (Date.now() - store.get('ultimaRevisionAuto', 0) < 15 * 60_000) return;
    if (energia.datos() && energia.est.medida) return;   // ahorro de datos: se mira cuando haya wifi
    this.mirando = true;
    let r = null;
    try { r = await this.buscar(); } catch { /* sin conexión: se reintenta al volver a la app */ } finally { this.mirando = false; }
    if (!r || !['nueva', 'al-dia'].includes(r.estado)) return;
    store.set('ultimaRevisionAuto', Date.now());
    const av = store.get('versionAvisada', null);
    const previa = av && typeof av === 'object' ? av : { clave: String(av || ''), t: 0 };
    if (r.estado === 'nueva' && !(previa.clave === r.clave && Date.now() - previa.t < 12 * 3600_000) && !document.querySelector('.modal-bg')) {
      store.set('versionAvisada', { clave: r.clave, t: Date.now() });
      // Pop-up de versión nueva (se puede desactivar aquí mismo o en Ajustes → «Avisarme si hay una versión nueva»)
      const nov = novedades.pendientes(r.novedades);
      openModal(`<h2>✨ Hay una versión nueva</h2>
        <p class="help">${r.mismoNombre ? 'Hay una actualización de BusSev disponible.' : `BusSev ${esc(r.nueva)} ya está disponible.`} Se instala encima de la que tienes, sin perder tus favoritas ni tus tarjetas.</p>
        ${nov ? `<div class="nov-caja"><b>Qué cambia en las líneas y paradas</b>${novedades.html(nov)}</div>` : ''}
        <div class="actions"><button class="btn ghost" type="button" id="upd-no">Ahora no</button>${r.url ? '<button class="btn" type="button" id="upd-ok">Descargar e instalar</button>' : '<a class="btn" href="#ajustes" id="upd-aj">Ver en Ajustes</a>'}</div>
        <button class="link-btn" type="button" id="upd-never" style="margin:6px auto 0;display:block">No volver a avisarme de versiones</button>`, (m, close) => {
        $('#upd-no', m).onclick = close;
        $('#upd-ok', m)?.addEventListener('click', () => { close(); instalarActualizacion(r.url); });
        $('#upd-aj', m)?.addEventListener('click', close);
        $('#upd-never', m).onclick = () => { settings.avisarVersion = false; saveSettings(); close(); toast('No te avisaré de versiones. Puedes reactivarlo en Ajustes.'); };
      });
    }
  },
};
setTimeout(() => actualizaciones.revisarSola(), 4000);
setTimeout(() => { actualizador.limpiar(); novedades.alArrancar().catch(() => null); }, 2500);
// Android suele dejar la app abierta en segundo plano: se mira también al volver a ella, no solo al arrancarla
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(() => actualizaciones.revisarSola(), 1500); });

/* Datos por internet (www/ota.js): horarios, paradas y recorridos nuevos se bajan solos; se usan al abrir la app.
   Si sales de la app estando en Favoritas y hay datos nuevos descargados, se reinicia sola (sin que se vea) para usarlos. */
const datosNet = {
  fecha: (iso) => new Date(iso).toLocaleDateString('es-ES'),
  async mirar(forzar = false) {
    const o = window.BUSSEV_OTA; if (!o) return null;
    const r = await o.actualizar({ forzar }).catch(() => null);
    this.aplicarSiToca();
    return r;
  },
  /* La recarga se veía como un parpadeo negro a los pocos segundos de abrir (casi a diario: Cercanías publica datos
     nuevos cada día). Ahora solo se hace cuando la app deja de verse; si no, los datos se usan la próxima vez que abras. */
  aplicarSiToca() {
    const o = window.BUSSEV_OTA;
    if (document.visibilityState !== 'hidden' || !o?.pendiente() || settings.datosInternet === false) return;
    if (!/^#?\/?(favoritas)?$/.test(location.hash) || document.querySelector('.modal-bg')) return;
    // Como mucho cada 6 h: la app puede pasar días abierta de fondo, y si los datos fallaran no se quedaría en bucle
    try { if (Date.now() - Number(sessionStorage.getItem('bussev.ota.recargado') || 0) < 6 * 3600_000) return; sessionStorage.setItem('bussev.ota.recargado', String(Date.now())); } catch { return; }
    location.reload();
  },
};
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') setTimeout(() => datosNet.aplicarSiToca(), 1500); });
setTimeout(() => datosNet.mirar(), 9000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(() => datosNet.mirar(), 3000); });

/* Animación de carga: un autobús (o el vehículo de la fiesta) que avanza por una carretera */
function cargandoHTML(texto = 'Cargando…', sub = '') {
  return `<div class="cargando" role="status" aria-live="polite"><div class="cg-pista"><span class="cg-raya"></span><img class="cg-bus" src="${busImg()}"${busMiraIzq() ? ' data-izq' : ''} alt=""></div><p>${esc(texto)}</p>${sub ? `<small>${esc(sub)}</small>` : ''}</div>`;
}
const cargandoMini = () => '<span class="cg-mini" aria-hidden="true"></span>';
/* «3» → «03» (solo números de una cifra); el resto igual: «34», «A6», «C1» */
function etiquetaLinea(n) { const v = String(n).replace(/^0+(?=\d)/, ''); return /^\d$/.test(v) ? '0' + v : v; }
/* Orden: primero las numéricas por número (03, 06, 34), luego las demás (A6, C1, EA…) */
function ordenLineas(a, b) {
  const x = String(a).replace(/^0+(?=\d)/, ''), y = String(b).replace(/^0+(?=\d)/, '');
  const nx = /^\d+$/.test(x), ny = /^\d+$/.test(y);
  if (nx && ny) return Number(x) - Number(y);
  if (nx !== ny) return nx ? -1 : 1;
  return x.localeCompare(y, 'es', { numeric: true });
}
function badge(label, color, { sm = false, href = null } = {}) {
  const c = safeColor(color || lineaFor(label)?.color, '#555555');
  const tag = href ? 'a' : 'span';
  return `<${tag} class="badge${sm ? ' sm' : ''}" ${href ? `href="${esc(href)}"` : ''} style="background:${c};color:${textOn(c)}" aria-label="Línea ${esc(label)}">${esc(label)}</${tag}>`;
}
// Solo para enseñarlo: el dato se guarda tal cual (los avisos lo comparan, también en Android)
const limpiaDestino = (d) => String(d ?? '').replace(/\s*[.·,]+\s*$/, '').replace(/\s{2,}/g, ' ').trim();
function groupArrivals(tiempos) {
  const g = new Map();
  for (const t of tiempos || []) {
    const k = `${t.linea}|${t.destino}`;
    if (!g.has(k)) g.set(k, { linea: t.linea, color: t.color, destino: t.destino, sentido: t.sentido, buses: [] });
    g.get(k).buses.push(t);
  }
  const out = [...g.values()];
  for (const x of out) x.buses.sort((a, b) => a.tiempo_minutos - b.tiempo_minutos);
  return out.sort((a, b) => a.buses[0].tiempo_minutos - b.buses[0].tiempo_minutos);
}
const minTxt = (b) => (b.mas30 ? '+30' : b.tiempo_minutos);   // TUSSAM no afina más allá de media hora: solo dice «más de 30»
const minutesHTML = (m, acaba = false, mas30 = false) => (mas30 ? '<span class="t-main">+30<small>min</small></span>' : acaba ? '<span class="t-now">Acaba de llegar</span>' : m <= 0 ? '<span class="t-now">Llegando</span>' : `<span class="t-main">${m}<small>min</small></span>`);
const ARR_IC = {
  campana: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15Z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg>',
  sensor: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="3" width="8" height="18" rx="2"/><path d="M4.5 8.5v7M19.5 8.5v7"/></svg>',
};
const VACIO_IC = {
  luna: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/></svg>',
  reloj: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
  aviso: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 6.5v7"/><circle cx="12" cy="17.5" r=".6" fill="currentColor"/></svg>',
};
/* Cuando no sale ningún autobús. Se distingue:
   · tus líneas no vienen, pero otras sí (TUSSAM responde);
   · ya no hay servicio hoy (según el horario oficial): la luna y los primeros de mañana;
   · TUSSAM no responde de verdad (de día, con servicio);
   · TUSSAM responde, pero aún no hay ninguno en camino: cuándo sale el próximo según el horario.
   «detalle» (dentro de la parada) añade la lista; en Favoritas y en el mapa va en una sola fila. */
function vacioHTML({ status = 'ok', codigo = null, elegidas = [], otros = [], detalle = false } = {}) {
  // El horario oficial se carga solo cuando hace falta: la primera vez se pide y se repinta al llegar
  if (codigo && !window.BUSSEV_HORARIOS) cargarHorarios().then((H) => { if (H) active.rerender?.(); });
  const prog = codigo && window.BUSSEV_HORARIOS ? proximosProgramados(codigo, new Date(), 8) : null;
  const sel = new Set((elegidas || []).map((n) => lineaFor(n)?.numero || String(n)));
  const mias = prog ? (sel.size ? prog.lista.filter((p) => sel.has(p.linea)) : prog.lista).slice(0, 4) : [];
  const et = (n) => etiquetaLinea(lineaFor(n)?.numero || n);
  const fila = (icono, titulo, sub, extra = '') => `<div class="vacio"><span class="vacio-ic">${VACIO_IC[icono]}</span><div><b>${titulo}</b><span>${sub}</span></div></div>${extra}`;
  const lista = (titulo, items) => (items.length ? `<div class="vacio-lista"><p>${titulo}</p><ul>${items.join('')}</ul></div>` : '');
  const progFila = (p) => { const l = lineaFor(p.linea); return `<li>${badge(etiquetaLinea(l?.numero || p.linea), l?.color)}<span>${haciaHTML(p.destino)}</span><b>${hhmmDe(p.m)}</b></li>`; };
  const otrosG = groupArrivals(otros);
  if (otrosG.length) {
    const sub = mias[0] ? `La ${esc(et(mias[0].linea))} sale a las ${hhmmDe(mias[0].m)} según el horario` : 'Ahora mismo no hay ninguna en camino';
    if (!detalle) {
      const vienen = otrosG.slice(0, 3).map((g) => `la ${esc(g.linea)} (${g.buses[0].tiempo_minutos <= 0 ? 'llegando' : `${minTxt(g.buses[0])} min`})`);
      const txt = vienen.length > 1 ? `${vienen.slice(0, -1).join(', ')} y ${vienen[vienen.length - 1]}` : vienen[0];
      return fila('reloj', 'No viene ninguna de tus líneas', `Sí ${otrosG.length > 1 ? 'vienen' : 'viene'} ${txt}`);
    }
    return fila('reloj', 'No viene ninguna de las líneas elegidas', sub, lista('Sí vienen ahora', otrosG.slice(0, 6).map((g) =>
      `<li>${badge(g.linea, g.color)}<span>${haciaHTML(g.destino)}</span><b>${g.buses[0].tiempo_minutos <= 0 ? 'Llegando' : `${minTxt(g.buses[0])} min`}</b></li>`)));
  }
  if (prog?.manana && mias.length) {
    const primero = hhmmDe(mias[0].m);
    if (!detalle) return fila('luna', 'Sin servicio ahora', `Primero mañana · <b class="vacio-h">${primero}</b>`);
    const noct = esHoraNoche() && lineasNocturnas().length ? '<a class="vacio-noct" href="#lineas" data-fam="nocturnas">¿Necesitas moverte ahora? Mira los nocturnos' + ICON.chev + '</a>' : '';
    return fila('luna', 'Ya no pasan autobuses por aquí', `Hasta mañana. Los primeros salen a las ${primero}.`, lista('Primeros de la mañana', mias.map(progFila)) + noct);
  }
  if (status && status !== 'ok') {
    return fila('aviso', 'No hemos podido ver los tiempos', 'TUSSAM no responde. Se vuelve a intentar solo.', detalle ? lista('Según el horario oficial, los próximos', mias.map(progFila)) : '');
  }
  if (mias.length) {
    const sub = `Según el horario, la ${esc(et(mias[0].linea))} sale a las ${hhmmDe(mias[0].m)}`;
    return fila('reloj', 'Aún no hay ninguno en camino', sub, detalle ? lista('Según el horario oficial, los próximos', mias.map(progFila)) : '');
  }
  return fila('reloj', 'Aún no hay ninguno en camino', 'Ahora mismo no hay autobuses previstos en esta parada');
}
/* TUSSAM quita de la lista al autobús en cuanto llega a la parada. Si lo vimos «llegando» y desaparece, se deja
   un minuto como «Acaba de llegar» (en la lista y en el mapa) para que no parezca que el siguiente es el que está parado.
   Solo con el id del vehículo: sin él no se sabe si el que falta es ese o es otro de la misma línea. */
const recienLlegados = new Map();   // parada -> (vehículo -> último tiempo visto «llegando»)
const ACABA_MS = 60_000;
function conRecienLlegados(codigo, tiempos, ahora = Date.now()) {
  const mem = recienLlegados.get(codigo) || new Map();
  recienLlegados.set(codigo, mem);
  const lista = tiempos || [];
  const presentes = new Set(lista.filter((t) => t.vehiculo != null).map((t) => String(t.vehiculo)));
  for (const t of lista) {
    if (t.vehiculo == null || t.acaba) continue;
    if (t.tiempo_minutos <= 0) mem.set(String(t.vehiculo), { t, en: ahora }); else mem.delete(String(t.vehiculo));
  }
  const extra = [];
  for (const [v, m] of [...mem]) {
    if (presentes.has(v)) continue;
    if (ahora - m.en > ACABA_MS) { mem.delete(v); continue; }
    extra.push({ ...m.t, tiempo_minutos: 0, segundos: 0, distancia_metros: 0, acaba: true });
  }
  return extra.length ? [...extra, ...lista] : lista;
}
function boardHTML(tiempos, status, { limit = 99, codigo = null, fav = false, otros = [], elegidas = [], detalle = false, campana = false } = {}) {
  const groups = groupArrivals(tiempos);
  if (!groups.length) return `<div class="board-vacio">${vacioHTML({ status, codigo, elegidas, otros, detalle })}</div>`;
  const rows = groups.slice(0, limit).map((g) => {
    const first = g.buses[0];
    const next = g.buses[1];
    // #8 Si el bus está pegado a la parada (p. ej. 10 m) pero TUSSAM da varios minutos, suele estar
    //    parado en cabecera; no mostramos la distancia para que no parezca un error ("a 10 m · 6 min").
    const distIncoherente = first.distancia_metros != null && first.distancia_metros < 50 && first.tiempo_minutos >= 3;
    const sub = (!first.distancia_metros || distIncoherente) ? '' : `a ${fmtDist(first.distancia_metros)}`;
    const label = `Línea ${g.linea} hacia ${g.destino}: ${first.acaba ? 'acaba de llegar' : first.tiempo_minutos <= 0 ? 'llegando' : first.mas30 ? 'más de 30 minutos' : first.tiempo_minutos + ' minutos'}${next ? `, el siguiente en ${next.mas30 ? 'más de 30' : next.tiempo_minutos} minutos` : ''}`;
    const av = codigo && !first.acaba ? ` data-av="${esc(JSON.stringify([codigo, g.linea, g.destino, first.tiempo_minutos, safeColor(g.color, '#555555')]))}" role="button" tabindex="0"` : '';
    const conAviso = codigo && window.avisos?.find?.(codigo, g.linea, g.destino);
    const conSensor = codigo && window.sensorBus?.es?.(codigo, g.linea, g.destino);
    // Campana: encendida si ya hay aviso; en las favoritas sale siempre, para ponerlo de un toque
    const bell = first.acaba ? '' : conAviso ? `<span class="bell on" title="Aviso activo">${ARR_IC.campana}</span>` : (fav || campana) && codigo && !conSensor ? `<span class="bell" title="Poner aviso de llegada">${ARR_IC.campana}</span>` : '';
    const vib = conSensor ? `<span class="bell on sensor-mk" title="Modo sensor activo">${ARR_IC.sensor}</span>` : '';
    // Barrita que se llena según se acerca (llena = llegando; vacía = a 20 min o más)
    const lleno = Math.round(Math.max(0.05, Math.min(1, 1 - first.tiempo_minutos / 20)) * 100);
    const barra = fav ? `<i class="arr-bar${first.tiempo_minutos <= 1 ? ' ya' : ''}" aria-hidden="true"><b style="width:${lleno}%"></b></i>` : '';
    return `<li class="arr${codigo ? ' tappable' : ''}" aria-label="${esc(label)}${codigo ? '. Toca para crear un aviso de llegada' : ''}"${av}>
      ${badge(g.linea, g.color)}
      <div class="arr-dest"><b>${esc(limpiaDestino(g.destino) || 'Sin destino')}</b>${sub ? `<span>${sub}</span>` : ''}</div>
      <div class="arr-times" aria-hidden="true">${minutesHTML(first.tiempo_minutos, first.acaba, first.mas30)}${next ? `<span class="t-next">${next.mas30 ? '+30' : next.tiempo_minutos}′</span>` : ''}${vib}${bell}</div>${barra}
    </li>`;
  }).join('');
  const more = groups.length > limit ? `<div class="board-empty">y ${groups.length - limit} más…</div>` : '';
  return `<ul class="board">${rows}</ul>${more}`;
}
function freshnessPill(d) {
  if (d?.stale) {
    const when = d.cached_at ? new Date(d.cached_at) : null;
    const ok = when && !Number.isNaN(+when);
    const hoy = ok && when.toDateString() === new Date().toDateString();
    const hora = ok ? when.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) : '';
    const cuando = ok ? (hoy ? 'de las ' + hora : 'del ' + when.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) + ', ' + hora) : '';
    const prefijo = navigator.onLine === false ? 'Sin conexión' : 'Últimos datos';
    return `<span class="pill stale">${prefijo}${cuando ? ' · ' + cuando : ''}</span>`;
  }
  return '<span class="pill live">En directo</span>';
}
/* Estilos de tarjeta de las favoritas (Personalizar → Estilo) */
const ESTILOS_FAV = [
  ['clasico', 'Clásico'], ['tenido', 'Teñido'], ['degradado', 'Degradado'], ['contorno', 'Contorno'], ['neon', 'Neón'],
  ['cristal', 'Cristal'], ['panel', 'Panel de parada'], ['azulejo', 'Azulejo'], ['retro', 'Retro'],
  ['semanasanta', 'Semana Santa'], ['feria', 'Feria'],
];
/* Iconos de sitio (dibujados, todos con el mismo trazo): para las paradas favoritas y las tarjetas */
const ICONOS_SITIO = {
  casa: ['Casa', '<path d="M3 11l9-7 9 7"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/>'],
  trabajo: ['Trabajo', '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8.5 7V5.5A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5V7"/><path d="M3 12.5h18"/>'],
  cole: ['Cole', '<path d="M12 7c-2-1.6-5-2-8-1.5V19c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5.5C17 5 14 5.4 12 7z"/><path d="M12 7v13.5"/>'],
  uni: ['Universidad', '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3.5 2.5 8.5 2.5 12 0v-5"/><path d="M22 9v6"/>'],
  salud: ['Médico', '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M12 8v8M8 12h8"/>'],
  compras: ['Compras', '<path d="M3 4h2.2l2.3 11h10.8L20.5 7.5H6.4"/><circle cx="9.5" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/>'],
  deporte: ['Deporte', '<path d="M6.5 7v10M3.5 9.5v5M17.5 7v10M20.5 9.5v5M6.5 12h11"/>'],
  cafe: ['Café', '<path d="M4 9h13v4.5A5.5 5.5 0 0 1 11.5 19h-2A5.5 5.5 0 0 1 4 13.5z"/><path d="M17 10.5h1.5a2.5 2.5 0 0 1 0 5H17"/><path d="M8.5 3.5c-.8 1.2.8 2.2 0 3.5M12.5 3.5c-.8 1.2.8 2.2 0 3.5"/>'],
  comida: ['Comer', '<path d="M6 3v6.5a2 2 0 0 0 4 0V3M8 11.5V21"/><path d="M17 21V3c-2.2 1.2-3.5 3.8-3.5 7.5H17"/>'],
  ocio: ['Ocio', '<path d="M4 6.5h16v3.2a2.3 2.3 0 0 0 0 4.6v3.2H4v-3.2a2.3 2.3 0 0 0 0-4.6z"/><path d="M10 7v10" stroke-dasharray="2 2"/>'],
  parque: ['Parque', '<path d="M12 21.5V15"/><path d="M12 3a4.8 4.8 0 0 0-4.6 6.2A4 4 0 0 0 8.5 16.5h7a4 4 0 0 0 1.1-7.3A4.8 4.8 0 0 0 12 3z"/>'],
  iglesia: ['Iglesia', '<path d="M12 2v5M9.8 4h4.4"/><path d="M5.5 21.5V11.5L12 7l6.5 4.5v10z"/><path d="M10 21.5v-3.5a2 2 0 0 1 4 0v3.5"/>'],
  estacion: ['Estación', '<rect x="5" y="3" width="14" height="14" rx="3.5"/><path d="M5 10.5h14"/><path d="M9 21l2-4M15 21l-2-4"/><circle cx="9" cy="13.8" r=".6"/><circle cx="15" cy="13.8" r=".6"/>'],
  aeropuerto: ['Aeropuerto', '<path d="M12 3c.9 0 1.5.8 1.5 1.8v4.7l7 4v2l-7-2.2v4.2l2 1.5V21L12 20l-3.5 1v-2l2-1.5v-4.2l-7 2.2v-2l7-4V4.8C10.5 3.8 11.1 3 12 3z"/>'],
  centro: ['Centro', '<path d="M3 21h18M5.5 21v-9M10 21v-9M14 21v-9M18.5 21v-9"/><path d="M3 10l9-6 9 6z"/>'],
  corazon: ['Familia', '<path d="M12 20s-7.5-4.6-9.2-9.3A4.8 4.8 0 0 1 12 7.2a4.8 4.8 0 0 1 9.2 3.5C19.5 15.4 12 20 12 20z"/>'],
  estrella: ['Favorita', '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8L3.5 9.7l5.9-.8z"/>'],
  persona: ['Persona', '<circle cx="12" cy="8" r="4"/><path d="M4.5 21a7.5 7.5 0 0 1 15 0"/>'],
  tarjeta: ['Tarjeta', '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h4"/>'],
  bus: ['Autobús', '<path d="M6.5 3h11A2.5 2.5 0 0 1 20 5.5V17H4V5.5A2.5 2.5 0 0 1 6.5 3z"/><path d="M4 11h16M7.5 21v-4M16.5 21v-4"/><circle cx="8" cy="14" r=".7"/><circle cx="16" cy="14" r=".7"/>'],
  huella: ['Mascota', '<ellipse cx="12" cy="16" rx="4.6" ry="3.8"/><ellipse cx="6" cy="10.5" rx="1.9" ry="2.4"/><ellipse cx="9.6" cy="6.5" rx="1.9" ry="2.5"/><ellipse cx="14.4" cy="6.5" rx="1.9" ry="2.5"/><ellipse cx="18" cy="10.5" rx="1.9" ry="2.4"/>'],
  bici: ['Bici', '<circle cx="5.5" cy="16.5" r="3.5"/><circle cx="18.5" cy="16.5" r="3.5"/><path d="M5.5 16.5l4-7.5h6l3 7.5M9.5 9l3.5 7.5h-7.5M14 5.5h2.5l-1 3.5"/>'],
  musica: ['Música', '<path d="M9 18V5.5l11-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>'],
};
const ICONOS_PARADA = ['casa', 'trabajo', 'cole', 'uni', 'salud', 'compras', 'deporte', 'cafe', 'comida', 'ocio', 'parque', 'iglesia', 'estacion', 'aeropuerto', 'centro', 'corazon', 'estrella'];
// Los que se guardaron como emoji en la versión anterior
const EMOJI_A_ICONO = { '🏠': 'casa', '💼': 'trabajo', '🏫': 'cole', '🎓': 'uni', '🏥': 'salud', '🛒': 'compras', '🏋️': 'deporte', '☕': 'cafe', '🎭': 'ocio', '🌳': 'parque', '⛪': 'iglesia', '🚉': 'estacion', '✈️': 'aeropuerto', '❤️': 'corazon', '⭐': 'estrella', '💳': 'tarjeta', '⚽': 'deporte', '🍻': 'comida', '🙋': 'persona', '👩': 'persona', '👨': 'persona', '👵': 'persona', '👴': 'persona', '👧': 'persona', '👦': 'persona' };
const claveIcono = (v) => (ICONOS_SITIO[v] ? v : EMOJI_A_ICONO[v] || '');
function iconoSitioSVG(v, cls = 'ico-sitio') {
  const k = claveIcono(v);
  if (!k) return '';
  return `<span class="${cls}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONOS_SITIO[k][1]}</svg></span>`;
}
/* ¿La dirección repite el nombre de la parada? («Av. San Fco. Javier» y «Avenida San Francisco Javier 20»). Entonces en
   Favoritas no se enseña: no dice nada nuevo y quita sitio a los autobuses. En la pantalla de la parada sí sale. */
const _ABREV = { av: 'avenida', avd: 'avenida', avda: 'avenida', cl: 'calle', pza: 'plaza', plz: 'plaza', pl: 'plaza', gta: 'glorieta', ctra: 'carretera', crta: 'carretera', ps: 'paseo', pso: 'paseo', fco: 'francisco', sta: 'santa', sto: 'santo', dr: 'doctor', ntra: 'nuestra', sra: 'senora', hnos: 'hermanos' };
function calleRepetida(nombre, dir) {
  const pal = (x) => norm(x || '').split(/[^a-z0-9ñ]+/).filter(Boolean).map((w) => _ABREV[w] || w).filter((w) => !/^(\d+|de|del|la|las|los|el|y|sn|calle|avenida|plaza|paseo|glorieta|carretera|ronda|camino)$/.test(w));
  const d = pal(dir), n = new Set(pal(nombre));
  return d.length > 0 && d.every((w) => n.has(w));
}
function stopCardHTML(p, { tiempos, status, distancia, limit = 4, fav = null, orden = 0 }) {
  const ocultar = !!fav?.ocultarDir;
  if (fav && distancia == null && settings.favsAndar !== false && window.cercaniaFavs?.pos) {
    const d = window.cercaniaFavs.dist(fav);
    if (d <= 60) distancia = 0; else if (d < 1500) distancia = d;   // más lejos no interesa andando
  }
  const sub = [distancia === 0 ? '📍 Estás aquí' : '',distancia ? `🚶 ${Math.max(1, Math.round(distancia * 1.25 / 75))} min (${fmtDist(distancia)})` : '', ocultar || (fav && calleRepetida(p.nombre, p.direccion_completa || p.calle)) ? '' : (p.direccion_completa || p.calle || '')].filter(Boolean).join(' · ');
  const color = fav?.color ? safeColor(fav.color) : null;
  const filtered = fav?.lineas?.length ? filtrarLineas(tiempos, fav) : tiempos;
  const estilo = fav ? (ESTILOS_FAV.some(([k]) => k === fav.estilo) ? fav.estilo : 'clasico') : '';
  const clases = `card${orden ? ' cerca' : ''}${fav ? ` fav est-${estilo}` : ''}${fav?.compacta ? ' compacta' : ''}${fav?.animar ? ' animar-llegando' : ''}`;
  const ico = iconoSitioSVG(fav?.emoji);
  const etiqueta = fav?.alias || ico ? `<div class="fav-alias">${ico}${esc(fav.alias || '')}</div>` : '';
  const editar = `<button type="button" class="fav-edit" data-edit-fav="${esc(p.codigo)}" aria-label="Personalizar esta parada">${ICON.edit}</button>`;
  // Compacta: una sola línea con el nombre y el próximo autobús
  if (fav?.compacta) {
    const g = tiempos === undefined ? null : groupArrivals(filtered)[0];
    const prox = tiempos === undefined ? '<span class="muted small">…</span>' : g ? `${badge(g.linea, g.color, { sm: true })}${minutesHTML(g.buses[0].tiempo_minutos, false, g.buses[0].mas30)}` : '<span class="muted small">Sin buses</span>';
    return `<article class="${clases}" ${color ? estiloFc(color) : ''}>
      <a class="card-head" href="#parada-${esc(p.codigo)}"><span class="stop-num" aria-label="Parada número ${esc(p.codigo)}">${esc(p.codigo)}</span>
        <div class="card-title">${etiqueta || `<h3>${esc(p.nombre)}</h3>`}</div><div class="cmp-prox">${prox}</div></a>${editar}</article>`;
  }
  return `<article class="${clases}" ${color ? estiloFc(color) : ''}>
    <a class="card-head" href="#parada-${esc(p.codigo)}">
      ${orden ? `<span class="cerca-n" aria-label="En el mapa, la ${orden}">${orden}</span>` : ''}<span class="stop-num" aria-label="Parada número ${esc(p.codigo)}">${esc(p.codigo)}</span>
      <div class="card-title">${etiqueta}<h3>${esc(p.nombre)}</h3>${sub ? `<p>${esc(sub)}</p>` : ''}
        ${fav?.lineas?.length && !ocultar ? `<p>Solo líneas ${fav.lineas.map(esc).join(', ')}</p>` : ''}</div>
      ${fav ? '' : ICON.chev}
    </a>${fav ? editar : ''}
    ${fav && settings.avisosTarjetas !== false ? (window.avisosTussam?.favAvisoHTML?.(p.codigo, fav.lineas) || '') : ''}
    ${tiempos === undefined ? esqueletoTiempos() : boardHTML(filtered, status, { limit, codigo: p.codigo, fav: !!fav, elegidas: fav?.lineas || [], otros: fav?.lineas?.length ? (tiempos || []).filter((t) => !filtered.includes(t)) : [] })}
    ${fav && settings.voz ? `<div class="card-tools"><button type="button" data-speak="${esc(p.codigo)}">🔊 Escuchar</button></div>` : ''}
  </article>`;
}
const emptyHTML = (icon, title, text, actions = '') => `<div class="empty">${icon}<h2>${title}</h2><p>${text}</p>${actions}</div>`;
/* Esqueletos mientras carga: la forma de lo que va a salir, con un brillo que pasa (en vez de «Cargando…») */
const FILA_ESQ = '<div class="sk-fila"><i class="sk-badge"></i><i class="sk-txt"></i><i class="sk-min"></i></div>';
const skeletons = (n = 3) => `<div class="stack" aria-busy="true" aria-label="Cargando">${`<div class="skeleton"><i class="sk-t"></i>${FILA_ESQ.repeat(3)}</div>`.repeat(n)}</div>`;
const esqueletoTiempos = (n = 3) => `<div class="board-skel" aria-busy="true" aria-label="Cargando tiempos">${FILA_ESQ.repeat(n)}</div>`;
const errorHTML = (e, retryId) => emptyHTML(ICON.off, 'No se han podido cargar los datos', esc(textoError(e, 'Error desconocido.')), `<button class="btn" type="button" id="${retryId}">Reintentar</button>`);
const backHead = (inner = '') => `<div class="detail-head"><button class="back-btn" type="button" aria-label="Volver">${ICON.back}</button>${inner}</div>`;
const swatchesHTML = (cur, attr, extra = []) => `<div class="swatches">${[...TAGS, ...extra].map((c) => `<button class="swatch" type="button" ${attr}="${c}" aria-pressed="${cur === c}" aria-label="Color" style="background:${c};color:${textOn(c)}">${cur === c ? ICON.check : ''}</button>`).join('')}</div>`;

/* Últimos tiempos de cada parada (para leerlos en voz alta) */
const ultimosTiempos = new Map();
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-speak]');
  if (!b) return;
  e.preventDefault();
  const c = b.dataset.speak;
  const p = cache.paradaByCode.get(c);
  const f = favs.get(c);
  hablar(textoParaVoz(f?.alias || p?.nombre || `Parada ${c}`, filtrarLineas(ultimosTiempos.get(c) || [], f)));
});

/* Ventana desde abajo */
function openModal(html, mount) {
  const bg = document.createElement('div');
  bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal" role="dialog" aria-modal="true"><button class="modal-grip" type="button" aria-label="Cerrar"><span class="sheet-grip"></span></button>${html}</div>`;
  const close = () => { bg.remove(); document.removeEventListener('keydown', onKey); };
  const modal = bg.firstElementChild;
  modal.querySelector('.modal-grip').onclick = close;
  /* Deslizar hacia abajo para cerrar (desde la barrita o con el contenido arriba del todo) */
  let y0 = null, dy = 0, t0 = 0, arrastrando = false;
  const scrollArriba = (el) => { for (let n = el; n && n !== bg; n = n.parentElement) if (n.scrollTop > 0) return false; return true; };
  modal.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1 || !scrollArriba(e.target)) { y0 = null; return; }
    y0 = e.touches[0].clientY; dy = 0; t0 = Date.now(); arrastrando = false;
  }, { passive: true });
  modal.addEventListener('touchmove', (e) => {
    if (y0 == null) return;
    dy = e.touches[0].clientY - y0;
    if (!arrastrando && dy > 8) { arrastrando = true; modal.style.transition = 'none'; }
    if (!arrastrando) { if (dy < -4) y0 = null; return; }
    e.preventDefault();
    modal.style.transform = `translateY(${Math.max(0, dy)}px)`;
    bg.style.backgroundColor = `rgb(0 0 0 / ${Math.max(0.1, 0.55 - dy / 800)})`;
  }, { passive: false });
  const soltar = () => {
    if (y0 == null || !arrastrando) { y0 = null; return; }
    const rapido = dy / Math.max(1, Date.now() - t0) > 0.6;
    y0 = null; arrastrando = false;
    modal.style.transition = 'transform .2s ease-out';
    if (dy > Math.min(140, modal.offsetHeight * 0.25) || (rapido && dy > 40)) {
      modal.style.transform = 'translateY(100%)'; bg.style.backgroundColor = 'transparent';
      setTimeout(close, settings.menosAnimaciones ? 0 : 180);
    } else { modal.style.transform = ''; bg.style.backgroundColor = ''; }
  };
  modal.addEventListener('touchend', soltar);
  modal.addEventListener('touchcancel', soltar);
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  bg.addEventListener('click', (e) => { if (e.target === bg) close(); });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(bg);
  mount?.(bg.firstElementChild, close);
  return close;
}

/* Estrella de favorita con animación */
function favButton(p, onChange) {
  const on = favs.has(p.codigo);
  return { html: `<button class="fav-btn" type="button" data-fav aria-pressed="${on}" aria-label="${on ? 'Quitar de favoritas' : 'Guardar en favoritas'}">${ICON.star}</button>`,
    bind(root) {
      const b = $('[data-fav]', root);
      if (!b) return;
      b.onclick = () => {
        const now = !favs.has(p.codigo);
        if (now) favs.add(p); else favs.remove(p.codigo);
        b.setAttribute('aria-pressed', now);
        b.setAttribute('aria-label', now ? 'Quitar de favoritas' : 'Guardar en favoritas');
        b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
        vibrar(now ? 25 : 10);
        toast(now ? 'Guardada en favoritas. Pulsa «Personalizar» para elegir nombre, color y líneas.' : 'Quitada de favoritas');
        onChange?.(now);
      };
    } };
}
/* Miniatura de un estilo de tarjeta: una tarjetita de verdad, con el mismo CSS que la de Favoritas */
const miniEstiloHTML = (k, codigo, color) => `<span class="est-mini card fav est-${k}" ${estiloFc(color)} aria-hidden="true">
  <span class="card-head"><span class="stop-num">${esc(codigo)}</span><span class="em-l"></span></span>
  <span class="em-b"><span class="em-l s"></span><span class="t-main">5<small>min</small></span></span></span>`;
const OPCIONES_FAV = [
  ['compacta', 'Tarjeta compacta', 'Una sola línea con el próximo autobús', '<rect x="3" y="8" width="18" height="8" rx="2.5"/><path d="M6.5 12h4M15 12h2.5"/>'],
  ['ocultarDir', 'Ocultar la dirección', 'Sin la calle debajo del nombre', '<path d="M4 7h11M4 12h16"/><path d="M4 17h9" stroke-dasharray="1.5 2.5"/><path d="M16 15l4 4M20 15l-4 4"/>'],
  ['animar', '«Llegando» animado', 'El aviso late cuando el bus está llegando', '<circle cx="12" cy="12" r="3.2"/><path d="M6.3 6.3a8 8 0 0 0 0 11.4M17.7 6.3a8 8 0 0 1 0 11.4"/>'],
];
async function editFavorite(codigo, onDone) {
  const fav = favs.get(codigo);
  if (!fav) return;
  await getLineas().catch(() => null);
  const lineas = await api(`/paradas/${encodeURIComponent(codigo)}/lineas`).catch(() => []);
  const elegidas = new Set(fav.lineas?.length ? fav.lineas : lineas);
  const d = { color: fav.color || '', emoji: claveIcono(fav.emoji), estilo: ESTILOS_FAV.some(([k]) => k === fav.estilo) ? fav.estilo : 'clasico',
    compacta: !!fav.compacta, ocultarDir: !!fav.ocultarDir, animar: !!fav.animar };
  const grupos = [...new Set(favs.list().map((f) => (f.grupo || '').trim()).filter(Boolean))];
  const parada = cache.paradaByCode.get(codigo) || { codigo, nombre: fav.nombre };
  // Para la vista previa: los últimos tiempos de verdad, o unos de ejemplo con las líneas de la parada
  const reales = ultimosTiempos.get(codigo);
  const ejemplo = reales?.length ? reales : [...lineas].sort(ordenLineas).slice(0, 2).flatMap((n, i) => {
    const l = lineaFor(n);
    return [{ linea: etiquetaLinea(l?.numero || n), color: l?.color, destino: l?.nombre?.split(/\s*-\s*/).pop() || 'Destino', tiempo_minutos: i ? 7 : 0 }, { linea: etiquetaLinea(l?.numero || n), color: l?.color, destino: l?.nombre?.split(/\s*-\s*/).pop() || 'Destino', tiempo_minutos: i ? 19 : 12 }];
  });
  const colorFc = () => safeColor(d.color || TAGS[0]);
  const borrador = () => {
    const sel = lineas.filter((n) => elegidas.has(n));
    return { ...fav, ...d, alias: ($('#fv-alias')?.value ?? fav.alias ?? '').trim().slice(0, 30), lineas: sel.length && sel.length < lineas.length ? sel : null };
  };
  const ok = '<span class="sel-ok" aria-hidden="true"></span>';
  openModal(`<div class="pz-top">
      <div class="pz-tit"><h2>Personalizar parada</h2><span class="pz-sub">${esc(fav.nombre)} · ${esc(codigo)}</span></div>
      <div class="pz-prev" id="fv-prev" inert></div>
      <div class="seg pz-tabs" role="tablist"><button type="button" data-tab="aspecto" aria-pressed="true">Aspecto</button><button type="button" data-tab="mostrar" aria-pressed="false">Qué mostrar</button><button type="button" data-tab="orden" aria-pressed="false">Orden</button></div>
    </div>
    <div class="pz-panel" data-panel="aspecto">
      <section class="pz-sec"><h3>Nombre</h3><input id="fv-alias" maxlength="30" placeholder="Por ejemplo: Casa, Trabajo, Facultad" value="${esc(fav.alias || '')}"></section>
      <section class="pz-sec"><h3>Icono</h3><div class="ico-picks"><button type="button" class="ico-pick" data-em="" aria-pressed="${!d.emoji}" aria-label="Sin icono"><span class="ico-sitio"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="8"/><path d="M6.5 17.5l11-11"/></svg></span></button>${ICONOS_PARADA.map((k) => `<button type="button" class="ico-pick" data-em="${k}" aria-pressed="${d.emoji === k}" aria-label="${ICONOS_SITIO[k][0]}" title="${ICONOS_SITIO[k][0]}">${iconoSitioSVG(k)}</button>`).join('')}</div></section>
      <section class="pz-sec"><h3>Color</h3>${swatchesHTML(d.color, 'data-fc')}</section>
      <section class="pz-sec"><h3>Estilo</h3><div class="est-tiles">${ESTILOS_FAV.map(([k, n]) => `<button type="button" class="est-tile" data-est="${k}" aria-pressed="${d.estilo === k}">${miniEstiloHTML(k, codigo, colorFc())}<span class="est-n">${n}</span>${ok}</button>`).join('')}</div></section>
    </div>
    <div class="pz-panel" data-panel="mostrar" hidden>
      <section class="pz-sec"><h3>Tarjeta</h3><div class="opt-tiles">${OPCIONES_FAV.map(([k, t, sub, svg]) => `<button type="button" class="opt-tile" data-opt="${k}" aria-pressed="${d[k]}"><span class="opt-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${svg}</svg></span><span class="opt-tx"><b>${t}</b><small>${sub}</small></span>${ok}</button>`).join('')}</div></section>
      <section class="pz-sec"><h3>Líneas</h3><p class="help">Toca para quitar las que nunca coges aquí. Con todas marcadas se ven todas.</p>
        <div class="line-picks">${[...lineas].sort(ordenLineas).map((n) => `<button class="line-pick" type="button" data-ln="${esc(n)}" aria-pressed="${elegidas.has(n)}">${badge(etiquetaLinea(lineaFor(n)?.numero || n), lineaFor(n)?.color)}</button>`).join('') || '<span class="help">Sin datos de líneas.</span>'}</div></section>
    </div>
    <div class="pz-panel" data-panel="orden" hidden>
      <section class="pz-sec"><h3>Grupo</h3><input id="fv-grupo" maxlength="24" placeholder="Por ejemplo: Casa, Trabajo" value="${esc(fav.grupo || '')}">
        ${grupos.length ? `<div class="chips-wrap">${grupos.map((g) => `<button type="button" class="chip" data-gr="${esc(g)}">${esc(g)}</button>`).join('')}</div>` : ''}
        <p class="help">Las paradas del mismo grupo salen juntas en Favoritas, bajo ese título.</p></section>
      ${favs.list().length > 1 ? `<section class="pz-sec"><h3>Posición <span class="orden-pos" id="fv-pos"></span></h3>
        <div class="orden-box"><ol class="orden-lista" id="fv-orden"></ol>
          <div class="orden-btns"><button class="btn ghost" type="button" data-mv="-1">${ICON.arriba}Subir</button><button class="btn ghost" type="button" data-mv="1">${ICON.abajo}Bajar</button></div></div></section>` : ''}
    </div>
    <div class="actions pz-acc"><button class="btn ghost" type="button" id="fv-no">Cancelar</button><button class="btn" type="button" id="fv-ok">Guardar</button></div>`,
  (m, close) => {
    m.classList.add('pz');
    const prev = $('#fv-prev', m);
    const pintarPrev = () => { prev.innerHTML = stopCardHTML(parada, { tiempos: ejemplo, status: 'ok', limit: 2, fav: borrador() }); };
    const marcar = (sel, attr, val) => m.querySelectorAll(sel).forEach((x) => x.setAttribute('aria-pressed', x.dataset[attr] === val));
    m.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => {
      marcar('[data-tab]', 'tab', b.dataset.tab);
      m.querySelectorAll('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== b.dataset.tab; });
      if (b.dataset.tab === 'orden') pintarOrden(false);
    }; });
    m.querySelectorAll('[data-fc]').forEach((b) => { b.onclick = () => {
      d.color = d.color === b.dataset.fc ? '' : b.dataset.fc;
      m.querySelectorAll('[data-fc]').forEach((x) => { const on = x.dataset.fc === d.color; x.setAttribute('aria-pressed', on); x.innerHTML = on ? ICON.check : ''; });
      m.querySelectorAll('.est-mini').forEach((x) => { x.style.setProperty('--fc', colorFc()); x.style.setProperty('--fct', legibleEnTarjeta(colorFc())); });
      pintarPrev();
    }; });
    m.querySelectorAll('[data-em]').forEach((b) => { b.onclick = () => { d.emoji = b.dataset.em; marcar('[data-em]', 'em', d.emoji); vibrar(10); pintarPrev(); }; });
    m.querySelectorAll('[data-est]').forEach((b) => { b.onclick = () => { d.estilo = b.dataset.est; marcar('[data-est]', 'est', d.estilo); vibrar(10); pintarPrev(); }; });
    m.querySelectorAll('[data-opt]').forEach((b) => { b.onclick = () => { const k = b.dataset.opt; d[k] = !d[k]; b.setAttribute('aria-pressed', d[k]); vibrar(10); pintarPrev(); }; });
    $('#fv-alias', m).oninput = pintarPrev;
    m.querySelectorAll('[data-gr]').forEach((b) => { b.onclick = () => { $('#fv-grupo', m).value = b.dataset.gr; }; });
    m.querySelectorAll('[data-ln]').forEach((b) => { b.onclick = () => {
      const n = b.dataset.ln; if (elegidas.has(n)) elegidas.delete(n); else elegidas.add(n);
      b.setAttribute('aria-pressed', elegidas.has(n)); pintarPrev();
    }; });
    /* Lista en miniatura: ves dónde queda la parada al subirla o bajarla (solo se mueve la lista, no la ventana) */
    const pintarOrden = (animar) => {
      const box = $('#fv-orden', m);
      if (!box) return;
      const l = favs.list();
      const i = l.findIndex((f) => f.codigo === codigo);
      box.innerHTML = l.map((f, j) => `<li class="${f.codigo === codigo ? 'yo' + (animar ? ' movido' : '') : ''}"><span class="o-n">${j + 1}</span><span class="o-t">${esc(f.alias || f.nombre)}</span></li>`).join('');
      $('#fv-pos', m).textContent = `· ${i + 1} de ${l.length}`;
      const [sube, baja] = [m.querySelector('[data-mv="-1"]'), m.querySelector('[data-mv="1"]')];
      if (sube) sube.disabled = i <= 0;
      if (baja) baja.disabled = i >= l.length - 1;
      const yo = box.querySelector('.yo');
      if (yo) {
        const top = Math.max(0, yo.offsetTop - (box.clientHeight - yo.offsetHeight) / 2);
        if (box.scrollTo) box.scrollTo({ top, behavior: animar && !settings.menosAnimaciones ? 'smooth' : 'auto' }); else box.scrollTop = top;
      }
    };
    m.querySelectorAll('[data-mv]').forEach((b) => { b.onclick = () => { favs.move(codigo, Number(b.dataset.mv)); vibrar(15); pintarOrden(true); onDone?.(); }; });
    $('#fv-no', m).onclick = close;
    $('#fv-ok', m).onclick = () => {
      const b = borrador();
      favs.update(codigo, { alias: b.alias, color: d.color, lineas: b.lineas, emoji: d.emoji, estilo: d.estilo,
        grupo: $('#fv-grupo', m).value.trim().slice(0, 24), compacta: d.compacta, ocultarDir: d.ocultarDir, animar: d.animar });
      close(); toast('Cambios guardados'); onDone?.();
    };
    pintarPrev();
    m.scrollTop = 0;
  });
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-edit-fav]');
  if (b) { e.preventDefault(); editFavorite(b.dataset.editFav, () => active.rerender?.()); }
});

/* ================================================================== */
/* Ciclo de vida: no gastar batería en segundo plano                   */
/* ================================================================== */
let appVisible = document.visibilityState !== 'hidden';
const resumeHandlers = new Set();
resumeHandlers.add(() => revisarEstacion());
setTimeout(() => revisarEstacion(), 3000);
// Al recuperar la conexión, se actualiza lo que estés viendo sin tocar nada
window.addEventListener('online', () => { if (appVisible) { toast('Conexión recuperada'); active?.rerender?.(); setTimeout(() => active?.refresh?.(), 400); } });
window.addEventListener('offline', () => { toast('Sin conexión: se muestran los últimos horarios guardados'); active?.rerender?.(); });
function setVisible(v) { const was = appVisible; appVisible = v; document.documentElement.classList.toggle('oculta', !v); if (v && !was) { repintar(); for (const fn of resumeHandlers) fn(); } }
/* Al volver de otra app, a veces Android no vuelve a pintar la pantalla (se queda gris hasta tocar algo).
   Se fuerza un repintado, se recolocan los mapas (y se rehacen si el móvil les quitó la gráfica)
   y se arreglan las ventanas que se abrieron mientras la app estaba en segundo plano. */
function repintar() {
  const h = document.documentElement;
  h.classList.add('repinta');
  void h.offsetHeight;
  requestAnimationFrame(() => requestAnimationFrame(() => h.classList.remove('repinta')));
  document.querySelectorAll('.modal-bg').forEach((bg) => {
    const m = bg.querySelector('.modal');
    if (!m) { bg.remove(); return; }
    m.style.animation = 'none'; m.style.transform = ''; m.style.opacity = ''; bg.style.backgroundColor = '';
  });
  for (const bm of liveMaps) {
    try {
      if (bm.perdido?.()) { bm.rehacer?.(); continue; }
      bm.m.resize(); bm.m.triggerRepaint();
    } catch { /* mapa ya cerrado */ }
  }
}
window.busSevVuelve = () => { if (!appVisible) setVisible(true); else repintar(); };
/* El widget (al tocarlo) abre directamente la parada elegida */
window.busSevAbrirParada = (c) => { c = String(c == null ? '' : c).replace(/[^0-9]/g, ''); if (c) location.hash = '#parada-' + c; };
document.addEventListener('visibilitychange', () => setVisible(document.visibilityState === 'visible'));
document.addEventListener('pause', () => setVisible(false));
document.addEventListener('resume', () => setVisible(true));
/* Ahorro de batería: si dejas la app abierta sin tocarla (en la mesa, con la pantalla encendida), los tiempos se
   piden cada vez más despacio. En cuanto tocas la pantalla se actualiza al momento y vuelve al ritmo normal.
     - tocada en los últimos 3 min: ritmo normal (el que elijas en Ajustes)
     - de 3 a 15 min sin tocarla:   como mucho cada 2 min
     - más de 15 min sin tocarla:   cada 5 min */
const REPOSO_MS = 3 * 60_000;
let ultimoToque = Date.now();
const despertarHandlers = new Set();
/* Los adornos de las fiestas (luces, copos…) se paran si llevas un minuto sin tocar la pantalla y siguen al tocarla:
   mientras se mueven, el móvil no deja de dibujar. Los autobuses y los tiempos no se paran. */
const ADORNOS_MS = 60_000;
setInterval(() => { if (appVisible && Date.now() - ultimoToque > ADORNOS_MS) document.documentElement.classList.add('reposo'); }, 10_000);
const enReposo = () => Date.now() - ultimoToque > REPOSO_MS;
const ritmoReposo = (ms) => {
  const q = Date.now() - ultimoToque;
  const r = q > 15 * 60_000 ? Math.max(ms, 5 * 60_000) : q > REPOSO_MS ? Math.max(ms, 2 * 60_000) : ms;
  return energia.bateria() ? Math.max(r, 60_000) : energia.datos() ? Math.max(r, 45_000) : r;   // ahorro: como mucho cada minuto (o 45 s)
};
for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart']) {
  addEventListener(ev, () => {
    const dormida = enReposo();
    ultimoToque = Date.now();
    document.documentElement.classList.remove('reposo');
    if (dormida && appVisible) for (const h of [...despertarHandlers]) h();
  }, { passive: true, capture: true });
}
function autoRefresh(fn, { min = 0 } = {}) {
  const ms = settings.refresh ? Math.max(settings.refresh * 1000, min) : 0;
  let ultima = Date.now();
  const correr = () => { ultima = Date.now(); fn(); };
  // Se mira cada pocos segundos si ya toca (así el ritmo cambia en cuanto dejas de tocar o vuelves a tocar)
  const id = ms ? setInterval(() => { if (appVisible && Date.now() - ultima >= ritmoReposo(ms) - 500) correr(); }, Math.min(ms, 5000)) : null;
  const onResume = () => correr();
  const onDespertar = () => { if (ms && Date.now() - ultima >= Math.min(ms, 15_000)) correr(); };
  resumeHandlers.add(onResume); despertarHandlers.add(onDespertar);
  return () => { if (id) clearInterval(id); resumeHandlers.delete(onResume); despertarHandlers.delete(onDespertar); };
}
const REFRESH_MIN = 10, REFRESH_MAX = 600;   // segundos: lo que se puede elegir en «Actualizar los tiempos»
const refreshNote = () => (!settings.refresh ? 'pulsa ⟳ para actualizar'
  : energia.bateria() && settings.refresh < 60 ? 'se actualiza cada minuto · 🔋 ahorro'
  : energia.datos() && settings.refresh < 45 ? 'se actualiza cada 45 s · ahorro de datos'
  : `se actualiza cada ${settings.refresh === 60 ? 'minuto' : settings.refresh + ' s'}`);

/* ================================================================== */
/* Ubicación                                                           */
/* ================================================================== */
function getPosition(precise = false) {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) { reject(Object.assign(new Error('Este móvil no permite obtener la ubicación.'), { code: 0 })); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => { store.set('geoOk', true); resolve([p.coords.latitude, p.coords.longitude]); },
      (err) => reject(err),
      { enableHighAccuracy: precise, timeout: 15000, maximumAge: 60000 },
    );
  });
}
function geoErrorText(err) {
  if (err?.code === 1) return 'No has dado permiso para usar tu ubicación. Puedes activarlo en Ajustes del móvil → Aplicaciones → BusSev → Permisos, o buscar la parada arriba.';
  if (err?.code === 3) return 'No hemos podido saber dónde estás a tiempo. Comprueba que la ubicación del móvil está activada o busca la parada arriba.';
  return err?.message || 'No hemos podido obtener tu ubicación. Busca la parada arriba.';
}

/* ================================================================== */
/* Mapas (MapLibre + OpenFreeMap, sin clave)                           */
/* ================================================================== */
/* La librería del mapa (730 KB) y los recorridos por calle (180 KB) se cargan cuando hace falta un mapa, no al
   abrir la app: así Favoritas sale antes y el móvil trabaja menos. Unos segundos después de abrir se cargan solas
   (sin prisa) para que el Mapa abra al momento si lo tocas. */
let _mapaP = null;
function cargarMapa() {
  if (window.maplibregl && window.BUSSEV_RECORRIDOS) return Promise.resolve(true);
  if (_mapaP) return _mapaP;
  const carga = (src) => new Promise((ok) => {
    const sc = document.createElement('script');
    sc.src = src; sc.async = true;
    sc.onload = () => ok(true); sc.onerror = () => ok(false);
    document.head.appendChild(sc);
  });
  _mapaP = Promise.all([window.maplibregl ? true : carga('/vendor/maplibre/maplibre-gl-csp.js'), window.BUSSEV_RECORRIDOS ? true : carga('/recorridos.js')])
    .then(() => {
      if (!window.maplibregl) { _mapaP = null; return false; }
      try { window.maplibregl.setWorkerUrl('/vendor/maplibre/maplibre-gl-csp-worker.js'); } catch { /* */ }
      return true;
    });
  return _mapaP;
}
if (window.maplibregl) window.maplibregl.setWorkerUrl?.('/vendor/maplibre/maplibre-gl-csp-worker.js');
setTimeout(() => { if (document.visibilityState === 'visible') (window.requestIdleCallback || ((f) => setTimeout(f, 0)))(() => cargarMapa()); }, 6000);
// Satélite: fotos aéreas oficiales (PNOA, Instituto Geográfico Nacional) con los nombres de las calles encima.
// Cuenta como mapa oscuro para los bordes de las líneas y demás.
const mapIsDark = () => settings.mapStyle === 'oscuro' || settings.mapStyle === 'satelite' || (settings.mapStyle === 'tema' && resolvedTheme === 'dark');
const styleUrl = () => (settings.mapStyle === 'satelite' ? '/map/satelite.json' : mapIsDark() ? '/map/oscuro.json' : '/map/claro.json');
const creditoMapa = () => (settings.mapStyle === 'satelite' ? 'PNOA © Instituto Geográfico Nacional · © OpenStreetMap' : '© OpenStreetMap');
const liveMaps = new Set();
function updateMapStyles() { for (const bm of liveMaps) bm.setStyle(); }
const ll = ([lat, lon]) => [lon, lat];

/* Envoltorio pequeño sobre MapLibre: guarda nuestras capas y las vuelve a
   poner si cambia el estilo (claro/oscuro). */
function createMap(el, center, zoom) {
  if (!window.maplibregl) { el.innerHTML = '<div class="map-fallback">El mapa no está disponible en este dispositivo.</div>'; return null; }
  let m;
  try {
    m = new maplibregl.Map({
      container: el, style: styleUrl(), center: ll(center), zoom,
      attributionControl: false, dragRotate: true, pitchWithRotate: false, touchPitch: false, maxPitch: 0,
      fadeDuration: 0, renderWorldCopies: false, maxTileCacheSize: 120, refreshExpiredTiles: false,
      maxBounds: [[-6.35, 37.15], [-5.65, 37.6]], minZoom: 10,
    });
  } catch {
    el.innerHTML = '<div class="map-fallback">No se ha podido abrir el mapa (el móvil no admite WebGL).</div>';
    return null;
  }
  m.touchZoomRotate.enableRotation();   // girar el mapa con dos dedos
  m.addControl(new maplibregl.NavigationControl({ showCompass: true, visualizePitch: false }), 'top-right');   // brújula: tócala para volver a poner el norte arriba
  el.insertAdjacentHTML('beforeend', `<span class="osm-credito${settings.mapStyle === 'satelite' ? ' sat' : ''}">${creditoMapa()}</span>`);
  const data = new Map();        // id -> geojson
  const installers = [];
  const bm = {
    m, style: styleUrl(),
    ready: new Promise((r) => m.once('style.load', r)),
    setStyle() {
      const u = styleUrl(); if (u !== bm.style) { bm.style = u; estiloListo = false; m.setStyle(u, { diff: false }); }
      const cr = el.querySelector('.osm-credito'); if (cr) { cr.textContent = creditoMapa(); cr.classList.toggle('sat', settings.mapStyle === 'satelite'); }
    },
    source(id, geojson) {
      data.set(id, geojson);
      const s = m.getSource(id);
      if (s) s.setData(geojson);
    },
    layer(def) { installers.push(def); install(def); },
    fit(points, opts = {}) {
      if (!points.length) return;
      const b = new maplibregl.LngLatBounds(ll(points[0]), ll(points[0]));
      for (const p of points) b.extend(ll(p));
      m.fitBounds(b, { padding: opts.padding ?? 40, maxZoom: opts.maxZoom ?? 16, duration: opts.anim ? animMs(400) : 0 });
    },
    remove() { liveMaps.delete(bm); m.remove(); },
  };
  // El estilo está listo para añadir capas aunque falten teselas o iconos (p. ej. sin cobertura).
  let estiloListo = false;
  function styleReady() { return estiloListo; }
  function install(def) {
    if (!styleReady()) return;
    if (!m.getSource(def.source)) m.addSource(def.source, { type: 'geojson', data: data.get(def.source) || { type: 'FeatureCollection', features: [] } });
    if (!m.getLayer(def.id)) m.addLayer(def);
  }
  m.on('style.load', () => { estiloListo = true; for (const d of installers) install(d); aplicarCapasMapa(bm); });
  m.on('error', () => { /* teselas que no cargan sin cobertura: no es un fallo de la app */ });
  /* Si Android le quita la gráfica al mapa (pasa al estar un rato en otra app), el mapa se queda gris:
     se avisa a la pantalla para que lo vuelva a crear. */
  let perdido = false;
  const lienzo = m.getCanvas();
  lienzo.addEventListener('webglcontextlost', (e) => { e.preventDefault(); perdido = true; }, false);
  lienzo.addEventListener('webglcontextrestored', () => { perdido = false; try { m.resize(); m.triggerRepaint(); } catch { /* */ } }, false);
  bm.perdido = () => { if (perdido) return true; try { return !!m.painter?.context?.gl?.isContextLost?.(); } catch { return false; } };
  bm.rehacer = () => { setTimeout(() => { if (bm.perdido()) window.dispatchEvent(new CustomEvent('bussev-mapa-perdido', { detail: bm })); }, 1200); };
  // De lejos (una línea entera en pantalla) los autobuses se dibujan más pequeños para que no se tapen
  const lejos = () => el.classList.toggle('mapa-lejos', m.getZoom() < 13);
  m.on('zoom', lejos); lejos();
  liveMaps.add(bm);
  return bm;
}
/* #64 Mostrar u ocultar capas del mapa (paradas, recorridos, nombres de calles). Por defecto todo visible. */
function aplicarCapasMapa(bm) {
  if (!bm?.m) return;
  const m = bm.m;
  const vis = (id, on) => { try { if (m.getLayer(id)) m.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none'); } catch { /* */ } };
  vis('bs-stops', settings.mapaParadas !== false);
  vis('bs-stops-hit', settings.mapaParadas !== false);
  for (const id of ['bs-route-casing', 'bs-route', 'bs-route-stops', 'bs-previo', 'bs-paths-casing', 'bs-paths']) vis(id, settings.mapaRecorridos !== false);
  for (const id of ['bs-metro-casing', 'bs-metro', 'bs-metro-st', 'bs-metro-hit']) vis(id, settings.mapaMetro === true);
  for (const id of ['bs-renfe', 'bs-renfe-st', 'bs-renfe-hit']) vis(id, settings.mapaRenfe === true);
  for (const id of ['bs-sevici', 'bs-sevici-hit']) vis(id, settings.mapaSevici === true);
  if (settings.mapaSevici === true && !sevici.datos && bm === mapState.bm) mapState.seviciPintar?.();
  // Etiquetas del mapa base: los nombres de calles (y sus flechas) por un lado y el resto de sitios por otro
  try {
    for (const l of m.getStyle()?.layers || []) {
      if (l.type !== 'symbol' || l.id.startsWith('bs-')) continue;
      const calle = /^(highway-name|road_one_way)/.test(l.id);
      m.setLayoutProperty(l.id, 'visibility', (calle ? settings.mapaCalles !== false : capaMapaOn('mapaSitios')) ? 'visible' : 'none');
    }
  } catch { /* */ }
}
const fc = (features) => ({ type: 'FeatureCollection', features });
const pointF = (pos, props = {}) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: ll(pos) }, properties: props });
const lineF = (pts, props = {}) => ({ type: 'Feature', geometry: { type: 'LineString', coordinates: pts.map(ll) }, properties: props });

/* Todas las paradas como puntos rojos */
async function addStopDots(bm, onClick) {
  const list = await getParadas().catch(() => []);
  bm.source('bs-stops', fc(list.map((p) => pointF([p.latitud, p.longitud], { codigo: p.codigo }))));
  bm.layer({ id: 'bs-stops', type: 'circle', source: 'bs-stops', paint: {
    'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 1.6, 13, 2.6, 15, 4.2, 17, 6.5, 19, 8],
    'circle-color': '#e5303c', 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 13, 0, 15, 1.2], 'circle-stroke-color': mapIsDark() ? '#1d1f23' : '#ffffff',
  } });
  // Capa de toque invisible, más ancha que el punto: se toca mucho mejor sin que el punto se vea más grande.
  bm.layer({ id: 'bs-stops-hit', type: 'circle', source: 'bs-stops', paint: {
    'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 9, 13, 11, 15, 13, 17, 16, 19, 18],
    'circle-color': '#000000', 'circle-opacity': 0,
  } });
  const tocar = (e) => {
    // Si justo ahí hay una estación de metro, manda la estación (si no, salían las dos ventanas a la vez)
    try {
      const capas = ['bs-metro-hit', 'bs-renfe-hit', 'bs-sevici-hit'].filter((id) => bm.m.getLayer(id) && bm.m.getLayoutProperty(id, 'visibility') !== 'none');
      if (capas.length && bm.m.queryRenderedFeatures(e.point, { layers: capas }).length) return;
    } catch { /* */ }
    const c = e.features?.[0]?.properties?.codigo; const p = c && cache.paradaByCode.get(String(c)); if (p) onClick(p);
  };
  bm.m.on('click', 'bs-stops-hit', tocar);
  bm.m.on('mouseenter', 'bs-stops-hit', () => { bm.m.getCanvas().style.cursor = 'pointer'; });
  bm.m.on('mouseleave', 'bs-stops-hit', () => { bm.m.getCanvas().style.cursor = ''; });
}
/* Metro de Sevilla: la línea en su color y las estaciones (tocar una → próximos trenes) */
async function addMetroLayer(bm) {
  const M = await cargarMetro().catch(() => null);
  if (!M || !bm?.m) return;
  const seq = M.recorridos.filter((r) => r[2] === 1).sort((a, b) => a[3] - b[3]).map((r) => estacionMetro(r[0])).filter(Boolean);
  const color = safeColor(M.linea?.color, '#2e9c3e');
  bm.source('bs-metro', fc([lineF(seq.map((e) => [e.latitud, e.longitud]), { color })]));
  bm.source('bs-metro-st', fc(M.estaciones.map((e) => pointF([e.latitud, e.longitud], { codigo: e.codigo }))));
  bm.layer({ id: 'bs-metro-casing', type: 'line', source: 'bs-metro', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': mapIsDark() ? '#0b0c0f' : '#ffffff', 'line-opacity': 0.85, 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 4, 16, 9] } });
  bm.layer({ id: 'bs-metro', type: 'line', source: 'bs-metro', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': color, 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 2.2, 16, 5.5], 'line-dasharray': [2, 1.2] } });
  bm.layer({ id: 'bs-metro-st', type: 'circle', source: 'bs-metro-st', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 3, 15, 7, 18, 10], 'circle-color': '#ffffff', 'circle-stroke-color': color, 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 11, 2, 15, 3.5] } });
  bm.layer({ id: 'bs-metro-hit', type: 'circle', source: 'bs-metro-st', paint: { 'circle-radius': 16, 'circle-color': '#000000', 'circle-opacity': 0 } });
  bm.m.on('click', 'bs-metro-hit', (e) => { const c = e.features?.[0]?.properties?.codigo; if (c) estacionModal(String(c)); });
  aplicarCapasMapa(bm);
}
async function addCercaniasLayer(bm) {
  const C = await cargarCercanias().catch(() => null);
  if (!C || !bm?.m) return;
  const lineas = C.lineas.map((l) => {
    const seq = C.recorridos.filter((r) => r[1] === l.numero && r[2] === 1).sort((a, b) => a[3] - b[3]).map((r) => estacionMetro(r[0])).filter(Boolean);
    return lineF(seq.map((e) => [e.latitud, e.longitud]), { color: safeColor(l.color, '#c2185b') });
  });
  bm.source('bs-renfe', fc(lineas));
  bm.source('bs-renfe-st', fc(C.estaciones.map((e) => pointF([e.latitud, e.longitud], { codigo: e.codigo }))));
  bm.layer({ id: 'bs-renfe', type: 'line', source: 'bs-renfe', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1.6, 16, 4.5], 'line-dasharray': [1, 1.4], 'line-opacity': 0.9 } });
  bm.layer({ id: 'bs-renfe-st', type: 'circle', source: 'bs-renfe-st', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 3, 15, 7], 'circle-color': '#ffffff', 'circle-stroke-color': '#c2185b', 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 10, 2, 15, 3.5] } });
  bm.layer({ id: 'bs-renfe-hit', type: 'circle', source: 'bs-renfe-st', paint: { 'circle-radius': 16, 'circle-color': '#000000', 'circle-opacity': 0 } });
  bm.m.on('click', 'bs-renfe-hit', (e) => { const c = e.features?.[0]?.properties?.codigo; if (c) estacionModal(String(c)); });
  aplicarCapasMapa(bm);
}
/* ---------- Sevici: bicis y huecos libres en tiempo real (CityBikes, gratis y sin clave) ---------- */
// "_GLORIETA BIZCO AMATE" / "123_CALLE X" → "Glorieta Bizco Amate"
function nombreSevici(n) {
  const peq = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'y', 'a', 'en']);
  return String(n || '').replace(/^[\s_\-\d.]+/, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase()
    .split(' ').map((w, i) => (i && peq.has(w) ? w : w.replace(/^(\p{L})/u, (c) => c.toUpperCase()))).join(' ')
    .replace(/\b(Ii|Iii|Iv|Vi|Vii|Viii|Ix|Xi|Xii)\b/g, (r) => r.toUpperCase()) || 'Estación Sevici';
}
const sevici = {
  datos: null, at: 0, red: 'sevici', _p: null,
  /* Como mucho una consulta cada 90 s (CityBikes permite 300 por hora y así se gasta poca batería y datos) */
  async cargar(forzar = false) {
    if (!forzar && this.datos && Date.now() - this.at < (energia.datos() ? 300_000 : 90_000)) return this.datos;
    if (this._p) return this._p;
    this._p = (async () => {
      const pedir = async (id) => { const r = await fetch(`https://api.citybik.es/v2/networks/${id}?fields=stations`, { credentials: 'omit' }); if (!r.ok) throw new Error(String(r.status)); return r.json(); };
      let j;
      try { j = await pedir(this.red); } catch {
        // Por si CityBikes cambia el nombre de la red: se busca la de Sevilla
        const l = await (await fetch('https://api.citybik.es/v2/networks?fields=id,location', { credentials: 'omit' })).json();
        const n = (l.networks || []).find((x) => /sevilla|seville/i.test(x.location?.city || ''));
        if (!n) throw new Error('sin red');
        this.red = n.id; j = await pedir(n.id);
      }
      this.datos = (j.network?.stations || []).map((e) => ({ id: String(e.id), nombre: nombreSevici(e.name), lat: +e.latitude, lon: +e.longitude, bicis: e.free_bikes ?? 0, huecos: e.empty_slots ?? 0 }))
        .filter((e) => Number.isFinite(e.lat) && Number.isFinite(e.lon));
      this.at = Date.now();
      return this.datos;
    })().finally(() => { this._p = null; });
    return this._p;
  },
  /* Estaciones cerca de un punto, con bicis (para coger) o con huecos (para dejar) */
  cerca(pos, { conBicis = false, conHuecos = false, radio = 500 } = {}) {
    return (this.datos || []).map((e) => ({ ...e, d: haversine(pos, [e.lat, e.lon]) }))
      .filter((e) => e.d <= radio && (!conBicis || e.bicis > 0) && (!conHuecos || e.huecos > 0)).sort((a, b) => a.d - b.d);
  },
};
window.sevici = sevici;
async function addSeviciLayer(bm) {
  if (!bm?.m) return;
  const pintar = async (forzar) => {
    if (settings.mapaSevici !== true) return;
    try {
      const ds = await sevici.cargar(forzar);
      bm.source('bs-sevici', fc(ds.map((e) => pointF([e.lat, e.lon], { id: e.id, n: e.bicis, c: e.bicis === 0 ? '#9ca3af' : e.bicis < 3 ? '#f59e0b' : '#16a34a' }))));
    } catch { /* sin conexión o CityBikes no responde: no pasa nada */ }
  };
  bm.layer({ id: 'bs-sevici', type: 'circle', source: 'bs-sevici', minzoom: 12.5, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 13, 3, 16, 7], 'circle-color': ['get', 'c'], 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1.5 } });
  bm.layer({ id: 'bs-sevici-hit', type: 'circle', source: 'bs-sevici', minzoom: 12.5, paint: { 'circle-radius': 14, 'circle-color': '#000000', 'circle-opacity': 0 } });
  bm.m.on('click', 'bs-sevici-hit', (e) => {
    const id = String(e.features?.[0]?.properties?.id || '');
    const st = (sevici.datos || []).find((x) => x.id === id);
    if (!st) return;
    openModal(`<h2>🚲 ${esc(st.nombre || 'Estación Sevici')}</h2><p class="help">Sevici · en este momento (se actualiza cada minuto y medio).</p>
      <div class="sv-num"><div><b>${st.bicis}</b><span>bicis</span></div><div><b>${st.huecos}</b><span>huecos libres</span></div></div>
      <div class="actions">${settings.modoSencillo ? '' : '<button class="btn ghost" type="button" id="sv-ruta">Cómo llegar aquí</button>'}<button class="btn" type="button" id="sv-x">Cerrar</button></div>`, (m, close) => {
      $('#sv-x', m).onclick = close;
      $('#sv-ruta', m)?.addEventListener('click', () => { close(); irARuta({ tipo: 'lugar', nombre: `Sevici ${st.nombre}`, pos: [st.lat, st.lon] }); });
    });
  });
  mapState.seviciPintar = () => pintar(false);
  await pintar(false);
  // Solo se refresca mientras el Mapa está abierto y la app a la vista (nada en segundo plano)
  clearInterval(mapState.seviciT);
  mapState.seviciT = setInterval(() => { if (active.name === 'mapa' && appVisible && settings.mapaSevici === true) pintar(true); }, 120_000);
}
function estacionModal(codigo) {
  const est = estacionMetro(codigo), cer = /^R/.test(codigo), M = cer ? window.BUSSEV_CERCANIAS : window.BUSSEV_METRO;
  if (!est || !M) return;
  const filas = pasosMetro(codigo).map((p) => `<div class="row-flat">${cer ? badge(lineaInfo(p.linea)?.etiqueta || p.linea, lineaInfo(p.linea)?.color, { sm: true }) : ''}<div style="flex:1;min-width:0"><b>Hacia ${esc(p.destino)}</b><p class="help">${p.prox.length ? p.prox.map(hhmmDe).join(' · ') : 'Hoy ya no pasa más'}${p.ultimo != null && p.prox.length ? ` · último ${hhmmDe(p.ultimo)}` : ''}</p></div></div>`).join('');
  openModal(`<h2>${cer ? '🚆' : 'Ⓜ'} ${esc(est.nombre)}</h2><p class="help">${cer ? 'Cercanías Renfe' : 'Metro de Sevilla'} · próximos trenes según el horario oficial.</p>${filas || '<p class="help">Sin horario para hoy.</p>'}
    <div class="actions">${settings.modoSencillo ? '' : '<button class="btn ghost" type="button" id="me-ruta">Cómo llegar aquí</button>'}<button class="btn" type="button" id="me-x">Cerrar</button></div>`, (m, close) => {
    $('#me-x', m).onclick = close;
    $('#me-ruta', m)?.addEventListener('click', () => { close(); irARuta({ tipo: 'lugar', nombre: `${cer ? 'Estación' : 'Metro'} ${est.nombre}`, pos: [est.latitud, est.longitud] }); });
  });
}
/* Capas para recorrido de línea y caminos de los buses */
function addRouteLayers(bm) {
  bm.layer({ id: 'bs-route-casing', type: 'line', source: 'bs-route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#000000', 'line-opacity': 0.35, 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 5, 16, 10] } });
  bm.layer({ id: 'bs-route', type: 'line', source: 'bs-route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 3, 16, 6.5] } });
  bm.layer({ id: 'bs-route-stops', type: 'circle', source: 'bs-route-stops', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 12, 2.5, 16, 5.5], 'circle-color': '#ffffff', 'circle-stroke-color': ['get', 'color'], 'circle-stroke-width': 2.2 } });
  // Desvíos: el tramo que el autobús no hace (rojo discontinuo) y sus paradas sin servicio (grises con borde rojo)
  bm.layer({ id: 'bs-desvio', type: 'line', source: 'bs-desvio', layout: { 'line-cap': 'butt', 'line-join': 'round' }, paint: { 'line-color': '#e53935', 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 4, 16, 8], 'line-dasharray': [1.2, 1] } });
  // Por dónde va ahora (desvío con parada provisional): naranja, encima del tramo que ya no hace
  bm.layer({ id: 'bs-desvio-nuevo', type: 'line', source: 'bs-desvio-nuevo', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fb8c00', 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 3.5, 16, 7] } });
  bm.layer({ id: 'bs-desvio-x', type: 'circle', source: 'bs-desvio-x', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 12, 4, 16, 8], 'circle-color': '#9e9e9e', 'circle-stroke-color': '#e53935', 'circle-stroke-width': 2.6 } });
  // Desplazamiento lateral (carril) que pone tramosConCarril SOLO donde varias líneas comparten calle: ahí se
  // dibujan pegadas una a otra, centradas sobre la calzada. Donde una línea va sola, carril 0 (encima de la calle).
  const offsetPaths = ['interpolate', ['linear'], ['zoom'], 12, ['*', ['coalesce', ['get', 'carril'], 0], 3], 16, ['*', ['coalesce', ['get', 'carril'], 0], 6]];
  // Grosor: el normal, o más fino (propiedad «ancho») donde se juntan muchas líneas, para que quepan todas.
  const anchoPaths = ['coalesce', ['get', 'ancho'], 1];
  // Borde oscuro debajo de cada camino: así dos líneas de color parecido (p. ej. dos azules) se separan.
  // Lo que le queda en el otro sentido hasta la cabecera, al autobús que aún está acabando la vuelta anterior
  bm.layer({ id: 'bs-previo', type: 'line', source: 'bs-previo', layout: { 'line-cap': 'butt', 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-opacity': 0.9, 'line-dasharray': [2, 1.2], 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 2.6, 16, 5] } });
  bm.layer({ id: 'bs-paths-casing', type: 'line', source: 'bs-paths', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': mapIsDark() ? '#0b0c0f' : '#ffffff', 'line-opacity': 0.9, 'line-width': ['interpolate', ['linear'], ['zoom'], 12, ['+', ['*', anchoPaths, 2.6], 1.8], 16, ['+', ['*', anchoPaths, 5], 2.5]], 'line-offset': offsetPaths } });
  bm.layer({ id: 'bs-paths', type: 'line', source: 'bs-paths', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': ['interpolate', ['linear'], ['zoom'], 12, ['*', anchoPaths, 2.6], 16, ['*', anchoPaths, 5]], 'line-opacity': 0.98, 'line-offset': offsetPaths } });
}
/* Marcadores HTML (autobuses y parada) */
function busEl(label, color, clave) {
  const c = safeColor(color, '#3d8bfd');
  const root = document.createElement('div');   // MapLibre coloca este elemento; no le damos posición propia
  const d = document.createElement('div');
  const v = vehiculoFiesta();
  d.className = 'busmk' + (v ? ' ' + v.clase : '');
  root.appendChild(d);
  const k = clave == null ? `${label}` : String(clave);
  d.innerHTML = `<span class="busmk-l" style="background:${c};border-color:${c};color:${textOn(c)}">${esc(label)}</span><img class="busmk-img" src="${busImg(k)}" data-k="${esc(k)}"${busMiraIzq(k) ? ' data-izq' : ''} alt="" draggable="false">`;
  return root;
}
function stopPinEl() {
  const d = document.createElement('div');
  d.innerHTML = '<svg class="stop-pin" viewBox="0 0 30 40" aria-hidden="true"><path d="M15 39S2 24.5 2 14.5a13 13 0 0 1 26 0C28 24.5 15 39 15 39Z" style="fill:var(--accent)" stroke="#fff" stroke-width="2"/><circle cx="15" cy="14.5" r="5" fill="#fff"/></svg>';
  return d;
}
function meEl() { const r = document.createElement('div'); const d = document.createElement('div'); d.className = 'me-pin'; r.appendChild(d); return r; }
function marker(bm, pos, el, popupHTML, anchor = 'bottom') {
  const mk = new maplibregl.Marker({ element: el, anchor }).setLngLat(ll(pos));
  if (popupHTML) mk.setPopup(new maplibregl.Popup({ offset: 28, maxWidth: '260px' }).setHTML(popupHTML));
  return mk.addTo(bm.m);
}
class MarkerSet {
  constructor(bm) { this.bm = bm; this.items = new Map(); this.timer = null; this.raf = 0; }
  clear() { for (const it of this.items.values()) it.mk.remove(); this.items.clear(); this.stopAnim(); }
  add(pos, el, html) { this.items.set(`f${Math.random()}`, { mk: marker(this.bm, pos, el, html) }); }
  /* Autobuses: actualiza los que ya están (sin crearlos de nuevo).
     La posición NUNCA va hacia atrás: si el dato nuevo de TUSSAM deja al bus algo por detrás
     de donde lo habíamos dibujado, se queda quieto hasta que el avance real lo alcanza.
     Solo si la diferencia es enorme (más de 1,5 km, otro bus o un dato raro) se recoloca. */
  sync(buses, label, color, { parcial = false } = {}) {
    const seen = new Set();
    const now = Date.now();
    for (const b of buses) {
      const lab = b.linea || label, col = b.color || color;
      const key = b.vehiculo != null ? `v${b.vehiculo}` : `${lab}|${b.seg}|${Math.round(b.dist / 250)}`;
      seen.add(key);
      let it = this.items.get(key);
      const nuevo = !it;
      if (nuevo) { it = { mk: marker(this.bm, b.pos, busEl(lab, col, key), busPopup(b, lab)) }; this.items.set(key, it); }
      else it.mk.getPopup()?.setHTML(busPopup(b, lab));
      if (!b.shape) { it.st = null; if (!nuevo) this.deslizar(it, b.pos); this.face(it, b.path?.[1], b.pos); continue; }
      const parada = b.shape.cum[b.shape.idx[b.k]];
      const real = Math.max(0, parada - distEf(b.shape, b.dist));   // metros recorridos desde el inicio de la línea
      // velocidad prudente (un poco por debajo de la que sale de TUSSAM) para no adelantarse a la realidad
      const v = 0.8 * Math.min(10, Math.max(1.4, b.dist / Math.max(45, (b.min || 0) * 60)));
      const mismo = it.st && it.st.shape === b.shape;
      // Si el dato nuevo lo deja algo por detrás, NO retrocede: se queda quieto hasta que el avance real lo alcanza.
      // Solo si la diferencia es enorme (más de 1,5 km: otro autobús o un dato erróneo) se recoloca, deslizándolo.
      if (!mismo || it.d == null || real < it.d - 1500) { if (it.d != null && mismo) it.largo = true; it.d = real; }
      it.st = { shape: b.shape, k: b.k, parada, base: real, t0: now, v };
      if (nuevo) { it.d = Math.max(it.d, real); this.colocar(it, false); }
      else this.colocar(it, true);
    }
    if (!parcial) for (const [k, it] of this.items) if (it.st !== undefined && !seen.has(k)) { it.mk.remove(); this.items.delete(k); }
    this.startAnim();
  }
  /* Calcula dónde dibujar el bus ahora (sin retroceder) y lo lleva allí */
  colocar(it, suave) {
    const st = it.st;
    if (!st) return;
    // Entre datos de TUSSAM se avanza a su velocidad, pero como mucho 60 s de camino (sin datos nuevos, se para)
    const estimado = settings.menosAnimaciones ? st.base : st.base + st.v * Math.min(60, (Date.now() - st.t0) / 1000);
    // lo calculado no pasa de la parada desde la que se midió, y lo ya dibujado nunca va hacia atrás
    // (ni de la cabecera, si aún está acabando el otro sentido: allí suele esperar)
    const tope = st.base < (st.shape.inicio || 0) ? st.shape.inicio : st.parada;
    it.d = Math.max(it.d ?? 0, Math.min(tope, estimado));
    const w = locateOnShape(st.shape, st.k, st.parada - it.d, true);
    if (w.fuera) return;
    if (suave && !settings.menosAnimaciones) { this.deslizar(it, w.pos, it.largo ? 1800 : 900); it.largo = false; } else it.mk.setLngLat(ll(w.pos));
    this.face(it, w.path[1], w.pos);
  }
  /* Desliza el marcador hasta el punto nuevo en menos de un segundo (en vez de saltar) */
  deslizar(it, pos, dur = 900) {
    const a = it.mk.getLngLat();
    it.anim = { de: [a.lat, a.lng], a: pos, t0: performance.now(), dur };
    if (!this.raf) this.raf = requestAnimationFrame((t) => this.paso(t));
  }
  paso(t) {
    this.raf = 0;
    let quedan = false;
    for (const it of this.items.values()) {
      const an = it.anim;
      if (!an) continue;
      const f = Math.min(1, (t - an.t0) / an.dur);
      const e = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2;   // suave al empezar y al terminar
      it.mk.setLngLat(ll([an.de[0] + (an.a[0] - an.de[0]) * e, an.de[1] + (an.a[1] - an.de[1]) * e]));
      if (f < 1) quedan = true; else it.anim = null;
    }
    if (quedan) this.raf = requestAnimationFrame((x) => this.paso(x));
  }
  /* El dibujo mira hacia donde va el autobús */
  face(it, next, pos) {
    if (!next) return;
    const dx = next[1] - pos[1];
    if (Math.abs(dx) < 0.00003) return;
    it.mk.getElement().querySelector('.busmk')?.classList.toggle('izq', dx < 0);
  }
  tick() {
    const cont = this.bm.m.getContainer();
    if (!appVisible || !cont.isConnected || cont.offsetParent === null) return;   // no se ve: no gasta
    for (const it of this.items.values()) if (it.st) this.colocar(it, true);
  }
  /* Cada 4 segundos (no hace falta más: ahorra batería y se ve más tranquilo) */
  startAnim() { if (this.timer || settings.menosAnimaciones) return; this.timer = setInterval(() => this.tick(), energia.bateria() ? 8000 : 4000); }
  stopAnim() { clearInterval(this.timer); this.timer = null; if (this.raf) cancelAnimationFrame(this.raf); this.raf = 0; }
}

/* ================================================================== */
/* Dónde va cada autobús                                               */
/* TUSSAM no publica el GPS, pero sí cuántos metros le faltan a cada   */
/* bus para llegar a una parada. Recorriendo la línea hacia atrás por  */
/* las calles desde esa parada sabemos por dónde va.                   */
/* ================================================================== */
/* TUSSAM da la distancia por carretera. Si el recorrido está dibujado en línea recta entre paradas
   (cuando no se pudieron calcular las calles), la recta es más corta: se ajusta para no colocar mal
   (ni descartar) autobuses que de verdad están en la línea. */
const FACTOR_RECTA = 1.25;
const distEf = (shape, m) => Math.max(0, m || 0) / (shape?.porCalle ? 1 : FACTOR_RECTA);
function locateOnShape(shape, k, meters, efectivos = false) {
  const { pts, idx, cum } = shape;
  const end = idx[k];
  let target = cum[end] - (efectivos ? Math.max(0, meters || 0) : distEf(shape, meters));
  if (target < 0) {
    // un poco «antes del inicio»: está en la cabecera saliendo; mucho más: es de otro sentido o de otra vuelta
    // (si el trazado son rectas, sus metros valen menos: se deja más margen)
    if (-target <= Math.max(400, cum[end] * (shape.porCalle ? 0.04 : 0.5))) target = 0;
    else return { fuera: true, pos: pts[0], path: pts.slice(0, end + 1), seg: 0 };
  }
  let lo = 0, hi = end;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (cum[mid] <= target) lo = mid; else hi = mid - 1; }
  const i = lo;
  const segLen = (cum[i + 1] ?? cum[i]) - cum[i];
  const f = segLen > 0 ? (target - cum[i]) / segLen : 0;
  const a = pts[i], b = pts[Math.min(i + 1, pts.length - 1)];
  const pos = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  let seg = k;
  for (let j = 0; j <= k; j++) if (cum[idx[j]] >= target) { seg = j; break; }
  return { pos, path: [pos, ...pts.slice(i + 1, end + 1)], seg };
}
/* En qué sentido viene un autobús. Casi siempre lo dice la parada; si la parada es de los dos sentidos (cabeceras), se
   mira el destino que da TUSSAM («Prado San Sebastián») y, si no aclara nada, el sentido en el que cuadran los metros. */
const _palabras = (x) => norm(x || '').split(/[^a-z0-9ñ]+/).filter((w) => w.length > 3 && !/^(avda|avenida|plaza|calle|parada|sevilla)$/.test(w));
function sentidoDe(ruta, codigo, sentido, destino = '', metros = null, numero = null) {
  if (sentido && ruta[sentido]) return sentido;
  const con = Object.keys(ruta).map(Number).filter((k) => ruta[k].some((p) => p.codigo === codigo));
  if (con.length < 2) return con[0];
  const d = _palabras(destino), punt = (k) => { const f = _palabras(ruta[k][ruta[k].length - 1]?.nombre); return d.filter((w) => f.includes(w)).length; };
  const pts = con.map(punt), mejor = Math.max(...pts);
  if (mejor > 0 && pts.filter((x) => x === mejor).length === 1) return con[pts.indexOf(mejor)];
  if (metros != null && numero != null) {
    const hasta = (k) => { const sh = getShape(numero, k, ruta[k]); return sh.cum[sh.idx[ruta[k].findIndex((p) => p.codigo === codigo)]]; };
    // si no cabe en ninguno, aún viene por la vuelta anterior: es el que llega aquí más tarde
    return con.find((k) => hasta(k) >= metros) ?? con.reduce((x, k) => (hasta(k) > hasta(x) ? k : x));
  }
  return con[0];
}
/* El recorrido con el del otro sentido delante: así se sitúa bien un autobús que todavía está haciendo la vuelta anterior
   (antes salía parado en la cabecera, o no salía). Las paradas siguen teniendo el mismo número. null si no enlazan. */
function conVueltaAnterior(numero, s, ruta) {
  const este = getShape(numero, s, ruta[s]), otros = Object.keys(ruta).map(Number).filter((k) => k !== s && ruta[k]?.length > 1);
  const ant = otros.length ? getShape(numero, otros[0], ruta[otros[0]]) : este;   // circular de un solo sentido: la vuelta de antes
  if (este.anterior?.ant === ant) return este.anterior.junto;
  const hueco = haversine(ant.pts[ant.pts.length - 1], este.pts[0]);
  let junto = null;
  if (hueco <= 700) {
    const m = ant.cum[ant.cum.length - 1] + hueco, n = ant.pts.length;
    junto = { pts: [...ant.pts, ...este.pts], cum: [...ant.cum, ...este.cum.map((x) => x + m)], idx: este.idx.map((i) => i + n), porCalle: este.porCalle && ant.porCalle, inicio: m, previos: n };
  }
  este.anterior = { ant, junto };
  return junto;
}
/* Autobuses que se encuadran al abrir el mapa: el primero que llega (si no está lejísimos) y los que ya vienen en tu
   sentido. Los demás no, para que el mapa no se aleje media ciudad. */
const paraEncuadrar = (buses) => {
  const v = buses.filter((b, i) => !b.previo || (i === 0 && b.dist < 4000)).slice(0, 4);
  return (v.length ? v : buses.slice(0, 1)).map((b) => b.pos);
};
async function estimateBuses(codigo, tiempos) {
  await getLineas().catch(() => null);
  const out = []; const seen = new Set();
  for (const t of (tiempos || []).slice().sort((a, b) => a.tiempo_minutos - b.tiempo_minutos)) {
    if (t.distancia_metros == null) continue;
    const key = t.vehiculo != null ? `v${t.vehiculo}` : `${t.linea}|${t.destino}|${t.tiempo_minutos}`;
    if (seen.has(key)) continue;
    const linea = lineaFor(t.linea);
    if (!linea) continue;
    const ruta = await getRuta(linea.numero).catch(() => null);
    if (!ruta) continue;
    const s = sentidoDe(ruta, codigo, t.sentido, t.destino, t.distancia_metros, linea.numero);
    const stops = ruta[s];
    const k = stops ? stops.findIndex((p) => p.codigo === codigo) : -1;
    if (k < 0) continue;
    let shape = getShape(linea.numero, s, stops), w = locateOnShape(shape, k, t.distancia_metros), previo = false;
    // Le faltan más metros de los que hay desde la cabecera: aún viene por el otro sentido
    const hastaAqui = shape.cum[shape.idx[k]];
    if (distEf(shape, t.distancia_metros) - hastaAqui > Math.max(120, hastaAqui * 0.04)) {
      const junto = conVueltaAnterior(linea.numero, s, ruta), w2 = junto && locateOnShape(junto, k, t.distancia_metros);
      if (w2 && !w2.fuera) { shape = junto; w = w2; previo = true; }
    }
    if (w.fuera) continue;
    seen.add(key);
    out.push({ linea: t.linea, color: t.color || linea.color, destino: t.destino, min: t.tiempo_minutos, dist: t.distancia_metros, vehiculo: t.vehiculo, acaba: !!t.acaba, mas30: !!t.mas30, previo, shape, k, ...w });
    if (out.length >= 8) break;
  }
  return out;
}
/* Autobuses de toda una línea con MUY pocas consultas.
   TUSSAM da, para cada parada, los 2 próximos autobuses de cada línea (y a cuántos metros vienen).
   Se empieza por la última parada: da los 2 autobuses más cercanos a ella. Luego se pregunta en la
   parada que queda justo por detrás del más lejano de esos dos, que da los 2 siguientes, y así
   hasta llegar al principio de la línea (o hasta que TUSSAM dé menos de 2: ya no hay más).
   Una línea con 6 autobuses se resuelve con 3-4 consultas, una detrás de otra, en vez de 10-15 a la vez. */
const porParadaTussam = 2;  // cuántos autobuses por línea da TUSSAM en cada parada
async function liveBusesLine(linea, sentido, stops, alAvanzar, cancelado = () => false) {
  if (!stops?.length) return { buses: [], ok: 0, total: 0 };
  const shape = getShape(linea.numero, sentido, stops);
  const ruta = await getRuta(linea.numero).catch(() => null);
  if (window.BusSevBackend.viaServidor) return lineaDeGolpe(linea, sentido, stops, shape, alAvanzar, cancelado, ruta);
  const best = new Map();
  const MAX_CONSULTAS = 8;
  let ok = 0, hechas = 0, limited = false, fallos = 0;
  let k = stops.length - 1;
  const consultadas = new Set();
  while (k >= 0 && hechas < MAX_CONSULTAS) {
    if (consultadas.has(k) || cancelado()) break;
    consultadas.add(k);
    hechas++;
    let d;
    try { d = await api(`/paradas/${encodeURIComponent(stops[k].codigo)}/tiempos`, { prioridad: 'baja', maxEdad: 15_000 }); } catch (e) {
      if (e.status === 429) { limited = true; break; }
      if (e.status === 408 || e.status === 499 || cancelado()) break;
      // parada sin datos: se prueba con la anterior (dos fallos seguidos: se para)
      if (++fallos >= 2) break;
      k -= 3; continue;
    }
    fallos = 0;
    if (cancelado()) break;
    if (d.upstream_status === 'unavailable') { k -= 3; continue; }
    ok++;
    const mias = (d.tiempos || []).filter((t) => lineaFor(t.linea)?.numero === linea.numero && t.distancia_metros != null && vaEnSentido(t, k, linea, sentido, stops, ruta));
    let masLejos = null;
    for (const t of mias) {
      const w = locateOnShape(shape, k, t.distancia_metros);
      if (w.fuera) continue;
      const key = t.vehiculo != null ? `v${t.vehiculo}` : `${w.seg}-${Math.round(w.pos[0] * 2000)}-${Math.round(w.pos[1] * 2000)}`;
      const cur = best.get(key);
      if (!cur || t.distancia_metros < cur.dist) best.set(key, { ...w, shape, k, dist: t.distancia_metros, min: t.tiempo_minutos, vehiculo: t.vehiculo, destino: t.destino, hacia: stops[k].nombre });
      if (!masLejos || w.seg < masLejos.seg) masLejos = w;
    }
    alAvanzar?.([...best.values()]);
    // Menos autobuses de los que da TUSSAM por parada: no hay más por detrás
    if (mias.length < porParadaTussam || !masLejos) break;
    // Siguiente: la parada justo por detrás del autobús más lejano (siempre más atrás que la actual)
    // (si entre esas dos paradas hay mucho trecho, puede venir otro autobús pegado: se mira en la de delante)
    const sg = masLejos.seg, trecho = sg > 0 ? shape.cum[shape.idx[sg]] - shape.cum[shape.idx[sg - 1]] : 0;
    k = Math.min(trecho > 900 ? sg : sg - 1, k - 1);
  }
  return { buses: [...best.values()], ok, total: hechas, limited, porCalle: shape.porCalle };
}
/* Con tu servidor (como SeviBus): la línea entera en UNA sola consulta.
   Se pregunta por una de cada 3 paradas a la vez (el servidor lo hace por nosotros y guarda las respuestas),
   así cada autobús se mide desde la parada que tiene justo delante: posición más exacta y sin saltos. */
/* ¿Este autobús (t) que da la parada k va en el sentido que se está mirando? */
const vaEnSentido = (t, k, linea, sentido, stops, ruta) => (t.sentido ? t.sentido === sentido
  : k === stops.length - 1 || !ruta?.[sentido] || sentidoDe(ruta, stops[k].codigo, null, t.destino, t.distancia_metros, linea.numero) === sentido);
async function lineaDeGolpe(linea, sentido, stops, shape, alAvanzar, cancelado, ruta) {
  const paso = Math.max(3, Math.ceil(stops.length / 16));
  const ks = [];
  for (let i = stops.length - 1; i >= 0 && ks.length < 16; i -= paso) ks.push(i);
  const best = new Map();
  let ok = 0, limited = false;
  const res = await Promise.allSettled(ks.map((k) => api(`/paradas/${encodeURIComponent(stops[k].codigo)}/tiempos`, { prioridad: 'baja', maxEdad: 15_000 })));
  if (cancelado()) return { buses: [], ok: 0, total: ks.length, cancelado: true };
  res.forEach((r, n) => {
    if (r.status !== 'fulfilled') { if (r.reason?.status === 429) limited = true; return; }
    if (r.value.upstream_status === 'unavailable') return;
    ok++;
    const k = ks[n];
    for (const t of r.value.tiempos || []) {
      if (lineaFor(t.linea)?.numero !== linea.numero || t.distancia_metros == null || !vaEnSentido(t, k, linea, sentido, stops, ruta)) continue;
      const w = locateOnShape(shape, k, t.distancia_metros);
      if (w.fuera) continue;
      const key = t.vehiculo != null ? `v${t.vehiculo}` : `${w.seg}-${Math.round(w.pos[0] * 2000)}-${Math.round(w.pos[1] * 2000)}`;
      const cur = best.get(key);
      // la medida más fiable es la de la parada más cercana (menos metros por delante)
      if (!cur || t.distancia_metros < cur.dist) best.set(key, { ...w, shape, k, dist: t.distancia_metros, min: t.tiempo_minutos, vehiculo: t.vehiculo, destino: t.destino, hacia: stops[k].nombre });
    }
  });
  alAvanzar?.([...best.values()]);
  return { buses: [...best.values()], ok, total: ks.length, limited, porCalle: shape.porCalle };
}
const busPopup = (b, label) => `<b>Línea ${esc(label)}</b> → ${esc(b.destino)}<br>${b.hacia ? (b.acaba ? `Acaba de llegar a ${esc(b.hacia)}` : b.min <= 0 ? `Llegando a ${esc(b.hacia)}` : `Dentro de ${b.min} min llega a ${esc(b.hacia)}`) : (b.acaba ? 'Acaba de llegar a la parada' : `${b.min <= 0 ? 'Llegando' : b.mas30 ? 'Llega en más de 30 min' : `Llega en ${b.min} min`} · a ${fmtDist(b.dist)}${b.previo ? '<br>Todavía viene por el otro sentido' : ''}`)}${b.vehiculo ? `<br><span class="muted">Autobús ${esc(b.vehiculo)}</span>` : ''}`;

/* ---------- Desvíos en el mapa de una línea ----------
   Con el texto del aviso (window.avisosTussam.desvioDeLinea) se buscan, entre las paradas de este sentido, las
   que no se usan (por número o por nombre) y se sitúa la provisional (por número, o buscando la calle que dice). */
const nombreParte = (n) => { const m = String(n).match(/^(.*?)\s*\(([^()]+)\)\s*$/); return m ? [m[1], m[2]] : [String(n), '']; };
function nombraParada(texto, p) {
  const t = ` ${norm(texto).replace(/[^a-z0-9ñ]+/g, ' ')} `;
  const [nom, sub] = nombreParte(p.nombre).map((x) => norm(x).replace(/[^a-z0-9ñ]+/g, ' ').trim());
  if (sub && sub.length >= 5) return t.includes(` ${sub} `);
  return nom.length >= 8 && t.includes(` ${nom} `);
}
async function calcularDesvio(l, stops) {
  const A = window.avisosTussam;
  if (!A?.desvioDeLinea) return null;
  const dv = await A.desvioDeLinea(l.numero);
  if (!dv.ids.length) return null;
  const anul = new Set(dv.anul.codigos.map(String));
  const idxs = [];
  stops.forEach((p, i) => {
    if (anul.has(String(Number(p.codigo))) || dv.anul.textos.some((t) => nombraParada(t, p))) idxs.push(i);
  });
  const prov = [];
  const todas = window.BUSSEV_DATA?.paradas || [];
  for (const c of dv.prov.codigos) {
    const p = todas.find((x) => String(Number(x.codigo)) === String(c));
    if (p && !stops.some((x) => x.codigo === p.codigo)) prov.push({ pos: [p.latitud, p.longitud], nombre: `Parada ${p.codigo} · ${p.nombre}`, aprox: false });
  }
  // Por nombre de calle: «parada provisional en Avda. Eduardo Dato, esquina La Buhaira»
  if (!prov.length && window.buscarLugares) {
    const cerca = stops.length ? stops : [];
    for (const t of dv.prov.textos.slice(0, 3)) {
      const m = t.match(/provisional(?:es)?[^,.;]*?\b(?:en|situada en|ubicada en|a la altura de|frente a|junto a)\s+(.{4,90}?)(?:[.;(]|$)/i)
        || t.match(/\b(?:en|a la altura de|frente a)\s+((?:calle|c\/|avda\.?|avenida|plaza|pza\.?|ronda|paseo|glorieta)\s.{3,80}?)(?:[.;(]|$)/i);
      if (!m) continue;
      const q = m[1].replace(/\besq(?:uina)?\.?\s*(?:con)?\s*/i, 'y ').trim();
      try {
        const ls = await window.buscarLugares(q);
        const buena = ls.find((x) => x.pos && cerca.some((p) => haversine(x.pos, [p.latitud, p.longitud]) < 1500));
        if (buena) { prov.push({ pos: buena.pos, nombre: m[1].trim(), aprox: true }); break; }
      } catch { /* sin conexión */ }
    }
  }
  return { ids: dv.ids, idxs, anuladas: new Set(idxs.map((i) => stops[i].codigo)), prov };
}
function dibujarDesvio(bm, stops, shape, dv, marcas) {
  marcas.forEach((m) => m.remove()); marcas.length = 0;
  const token = (bm._desvioTok = (bm._desvioTok || 0) + 1);
  if (!dv || (!dv.idxs.length && !dv.prov.length)) { bm.source('bs-desvio', fc([])); bm.source('bs-desvio-x', fc([])); bm.source('bs-desvio-nuevo', fc([])); return; }
  const tramos = [], tramos0 = [];
  // Tramos seguidos de paradas anuladas: desde la parada de antes hasta la de después
  let ini = null;
  const cerrar = (fin) => {
    const a = shape.idx[Math.max(0, ini - 1)] ?? 0, b = shape.idx[Math.min(stops.length - 1, fin + 1)] ?? shape.pts.length - 1;
    const trozo = shape.pts.slice(Math.min(a, b), Math.max(a, b) + 1);
    if (trozo.length >= 2) { tramos.push(lineF(trozo, {})); tramos0.push({ A: shape.pts[Math.min(a, b)], B: shape.pts[Math.max(a, b)], prov: [] }); }
  };
  dv.idxs.forEach((i, n) => { if (ini == null) ini = i; if (dv.idxs[n + 1] !== i + 1) { cerrar(i); ini = null; } });
  bm.source('bs-desvio', fc(tramos));
  // Camino que hace ahora: de la parada de antes a la de después pasando por la provisional (la más cercana a cada tramo)
  for (const p of dv.prov) {
    let mejor = null, md = 2000;
    for (const t of tramos0) { const d = Math.min(haversine(p.pos, t.A), haversine(p.pos, t.B)); if (d < md) { md = d; mejor = t; } }
    mejor?.prov.push(p.pos);
  }
  const pendientes = [], nuevos = [];
  for (const t of tramos0) {
    if (!t.prov.length) continue;   // sin provisional no se sabe por dónde va: solo se marca lo que no hace
    t.prov.sort((x, y) => haversine(t.A, x) - haversine(t.A, y));
    nuevos.push(lineF(tramoPor([t.A, ...t.prov, t.B], pendientes), {}));
  }
  bm.source('bs-desvio-nuevo', fc(nuevos));
  pendienteDe(pendientes)?.then((ok) => { if (ok && bm._desvioTok === token) dibujarDesvio(bm, stops, shape, dv, marcas); });
  bm.source('bs-desvio-x', fc(dv.idxs.map((i) => pointF(shape.pts[shape.idx[i]] || [stops[i].latitud, stops[i].longitud], { codigo: stops[i].codigo }))));
  for (const p of dv.prov) {
    const d = document.createElement('div'); d.className = 'desvio-prov'; d.textContent = 'P';
    marcas.push(marker(bm, p.pos, d, `<b>Parada provisional</b><br>${esc(p.nombre)}${p.aprox ? '<br><span class="muted">Lugar aproximado, según el aviso de TUSSAM</span>' : ''}`, 'center'));
  }
}

/* Dibuja una línea completa con sus buses en directo sobre un mapa */
function lineController(bm, markers, { onStatus, onBuses } = {}) {
  let stopLive = null, seq = 0, cur = null;
  const vivoPor = new Map();   // línea -> paradas que da TUSSAM ahora (si se han podido pedir y son fiables)
  async function show(l, sentido, vivo = null) {
    if (!vivo) { const v = vivoPor.get(l.numero); if (v?.[sentido]?.length) vivo = v; }
    const ruta = vivo || await getRuta(l.numero);
    const stops = ruta[sentido] || [];
    const lc = safeColor(l.color, '#555555');
    const shape = getShape(l.numero, sentido, stops, !!vivo);
    bm.source('bs-route', fc([lineF(shape.pts, { color: lc })]));
    // Los puntos de parada se colocan SOBRE la línea (el punto del trazado más cercano a cada parada), no en
    // la coordenada de la acera, para que se vean pegados al recorrido y no flotando a un lado.
    bm.source('bs-route-stops', fc(stops.map((p, i) => pointF(shape.pts[shape.idx[i]] || [p.latitud, p.longitud], { color: lc, codigo: p.codigo }))));
    bm.source('bs-paths', fc([])); bm.source('bs-previo', fc([]));
    markers.clear();
    bm.fit(shape.pts, { padding: { top: 120, bottom: 40, left: 30, right: 66 } });
    cur = { l, sentido, stops };
    // Tramo de desvío en recta: cuando llegue por calle se vuelve a dibujar
    shape.pendiente?.then((ok) => { if (ok && cur && cur.l.numero === l.numero && cur.sentido === sentido && cur.stops === stops) show(l, sentido, vivo); });
    // Las paradas guardadas en la app pueden estar anticuadas (desvíos, paradas nuevas): se piden a TUSSAM en segundo
    // plano y, si cambian, se vuelve a dibujar. Si falla o no es fiable, se queda lo que ya se ve.
    if (!vivo && !vivoPor.has(l.numero) && window.BusSevBackend?.recorridoVivo) {
      window.BusSevBackend.recorridoVivo(l.numero).then((por) => {
        if (!por) { vivoPor.set(l.numero, null); return; }
        const cods = (a) => (a || []).map((p) => p.codigo).join(',');
        vivoPor.set(l.numero, cods(por[sentido]) === cods(stops) && Object.keys(por).every((s) => cods(por[s]) === cods(ruta[s])) ? null : por);
        const v = vivoPor.get(l.numero);
        if (v && cur && cur.l.numero === l.numero && cur.sentido === sentido && v[sentido]?.length) show(l, sentido, v);
      }).catch(() => {});
    }
    parar();
    if (!settings.liveLines) { onStatus?.('Autobuses en directo desactivados (botón ' + busIco() + ' del mapa o Ajustes).', true); return; }
    live();
    stopLive = autoRefresh(live, { min: REFRESH_LINE_MIN });
  }
  async function live() {
    if (!cur) return;
    const my = ++seq; const { l, sentido, stops } = cur;
    onStatus?.(`${cargandoMini()} Buscando los autobuses de esta línea…`, true);
    spin(true);
    try {
      const r = await liveBusesLine(l, sentido, stops, (parcial) => {
        if (my !== seq) return;
        markers.sync(parcial.map((b) => ({ ...b, linea: l.numero, color: l.color })), l.numero, l.color, { parcial: true });
        onStatus?.(`${cargandoMini()} Buscando autobuses…${parcial.length ? ` ${parcial.length} encontrado${parcial.length === 1 ? '' : 's'}` : ''}`, true);
      }, () => my !== seq || !settings.liveLines);
      if (my !== seq) return;
      markers.sync(r.buses.map((b) => ({ ...b, linea: l.numero, color: l.color })), l.numero, l.color);
      onBuses?.(r.buses);
      onStatus?.(r.ok === 0
        ? (r.limited ? 'TUSSAM está limitando las consultas. Los autobuses aparecerán en un momento.' : 'No se ha podido saber dónde están los autobuses ahora.')
        : `${r.buses.length ? `${r.buses.length} ${r.buses.length === 1 ? 'autobús' : 'autobuses'} en este sentido` : 'Ahora mismo no hay autobuses en este sentido'} · ${fmtClock()}`);
    } finally { if (my === seq) spin(false); }
  }
  /* Dejar de consultar: se corta también la búsqueda que esté a medias y se para el ⟳ */
  function parar() { stopLive?.(); stopLive = null; seq++; spin(false); window.BusSevBackend.cancelarFondo?.(); }
  function clear() { parar(); cur = null; markers.clear(); bm.source('bs-route', fc([])); bm.source('bs-route-stops', fc([])); }
  return { show, live: () => { if (cur && settings.liveLines) return live(); }, clear, stop: parar, resume: () => { if (cur && !stopLive && settings.liveLines) { live(); stopLive = autoRefresh(live, { min: REFRESH_LINE_MIN }); } }, get current() { return cur; } };
}
/* CARRILES-INI */
/* Reparte en «carriles» los caminos de los buses que vienen a una parada, SOLO en los trozos de calle donde
   de verdad coinciden varias líneas (misma calle y mismo sentido). Donde una línea va sola, su camino va
   centrado, justo encima de la calle. Antes cada línea llevaba el mismo desplazamiento en todo su camino,
   también donde iba sola, y por eso se veía dibujada al lado de la carretera.
   caminos: [{ linea, color, path:[[lat,lon]…] }]  ->  [{ i, pts, carril }]  (i = posición en «caminos») */
function tramosConCarril(caminos) {
  const PASO = 10, CERCA = 16, CELDA = 20, MIN_TRAMO = 60, ANG = 40 * Math.PI / 180;
  // Orden fijo de las líneas (no según qué bus llega antes): así no cambian de lado al refrescar.
  const lineas = [...new Set(caminos.map((c) => String(c.linea)))].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  if (lineas.length < 2) return caminos.map((c, i) => ({ i, pts: c.path, carril: 0, ancho: 1 }));
  const colorDe = lineas.map((l) => String(caminos.find((c) => String(c.linea) === l).color ?? l));
  const lat0 = caminos[0].path[0][0], kx = 111320 * Math.cos(lat0 * Math.PI / 180), ky = 110540;
  // Cada camino, en puntos cada ~10 m con su rumbo
  const denso = (path) => {
    const out = [];
    for (let i = 0; i + 1 < path.length; i++) {
      const a = path[i], b = path[i + 1];
      const dx = (b[1] - a[1]) * kx, dy = (b[0] - a[0]) * ky, len = Math.hypot(dx, dy);
      if (!(len > 0)) continue;
      const n = Math.max(1, Math.ceil(len / PASO)), ang = Math.atan2(dy, dx);
      for (let k = 0; k < n; k++) { const t = k / n; out.push({ ll: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], ang, paso: len / n }); }
      if (i + 2 === path.length) out.push({ ll: b, ang, paso: 0 });
    }
    for (const q of out) { q.x = q.ll[1] * kx; q.y = q.ll[0] * ky; }
    return out;
  };
  const D = caminos.map((c) => denso(c.path));
  // Rejilla con los puntos del camino más largo de cada línea (los demás buses de la línea van por dentro de él)
  const rej = new Map();
  lineas.forEach((l, li) => {
    let mejor = null;
    caminos.forEach((c, i) => { if (String(c.linea) === l && (!mejor || D[i].length > mejor.length)) mejor = D[i]; });
    for (const q of mejor || []) {
      const k = `${Math.floor(q.x / CELDA)},${Math.floor(q.y / CELDA)}`;
      let cel = rej.get(k); if (!cel) rej.set(k, cel = []);
      cel.push({ x: q.x, y: q.y, ang: q.ang, li });
    }
  });
  const juntas = (q, propia) => {   // máscara de líneas que pasan por aquí en el mismo sentido
    let mask = 1 << propia;
    const cx = Math.floor(q.x / CELDA), cy = Math.floor(q.y / CELDA);
    for (let ix = cx - 1; ix <= cx + 1; ix++) for (let iy = cy - 1; iy <= cy + 1; iy++) {
      const cel = rej.get(`${ix},${iy}`); if (!cel) continue;
      for (const o of cel) {
        if (mask & (1 << o.li)) continue;
        if (Math.hypot(o.x - q.x, o.y - q.y) > CERCA) continue;
        let d = Math.abs(o.ang - q.ang) % (2 * Math.PI); if (d > Math.PI) d = 2 * Math.PI - d;
        if (d <= ANG) mask |= 1 << o.li;
      }
    }
    return mask;
  };
  const salida = [];
  caminos.forEach((c, i) => {
    const pts = D[i];
    if (pts.length < 2) { salida.push({ i, pts: c.path, carril: 0, ancho: 1 }); return; }
    const li = lineas.indexOf(String(c.linea));
    const car = pts.map((q) => {
      const mask = juntas(q, li);
      let n = 0, pos = 0;
      for (let b = 0; b < lineas.length; b++) if (mask & (1 << b)) { if (b === li) pos = n; n++; }
      // Con más de 4 líneas juntas, las del MISMO color comparten franja (de todos modos no se distinguirían):
      // así cada color se ve bien ancho en vez de quedar tapado por varias líneas iguales.
      if (n > 4) {
        const vistos = [];
        for (let b = 0; b < lineas.length; b++) if (mask & (1 << b)) { if (!vistos.includes(colorDe[b])) vistos.push(colorDe[b]); }
        n = vistos.length; pos = vistos.indexOf(colorDe[li]);
      }
      // Hasta 4 líneas van una al lado de otra con su grosor normal. Con más, el conjunto no crece (se saldría
      // de la calzada): cada línea se hace más fina y se reparten el mismo hueco, así se ven TODAS como franjas
      // de su color en vez de taparse unas a otras.
      const paso = n > 4 ? 3 / (n - 1) : 1;                       // separación entre vecinas, en «carriles»
      const ancho = n > 4 ? Math.max(0.3, (paso * 6 - 0.6) / 5) : 1;   // grosor respecto al normal
      return Math.round((pos - (n - 1) / 2) * paso * 1000) / 1000 + '|' + Math.round(ancho * 100) / 100;
    });
    // Tramos seguidos con el mismo carril; los muy cortos (un cruce, un hueco) se funden con el de al lado
    let runs = [];
    for (let k = 0; k < pts.length; k++) {
      const u = runs[runs.length - 1];
      if (u && u.carril === car[k]) { u.fin = k; u.m += pts[k].paso; } else runs.push({ ini: k, fin: k, carril: car[k], m: pts[k].paso });
    }
    for (let cambio = true; cambio && runs.length > 1;) {
      cambio = false;
      for (let r = 0; r < runs.length; r++) {
        if (runs[r].m >= MIN_TRAMO) continue;
        const v = runs[r - 1] && runs[r + 1] ? (runs[r - 1].m >= runs[r + 1].m ? r - 1 : r + 1) : (runs[r - 1] ? r - 1 : r + 1);
        runs[v].ini = Math.min(runs[v].ini, runs[r].ini); runs[v].fin = Math.max(runs[v].fin, runs[r].fin); runs[v].m += runs[r].m;
        runs.splice(r, 1); cambio = true; break;
      }
      const f = [];
      for (const r of runs) { const u = f[f.length - 1]; if (u && u.carril === r.carril) { u.fin = r.fin; u.m += r.m; } else f.push(r); }
      runs = f;
    }
    runs.forEach((r, n) => {
      const hasta = n + 1 < runs.length ? r.fin + 1 : r.fin;   // comparte un punto con el tramo siguiente (sin huecos)
      const t = pts.slice(r.ini, hasta + 1).map((q) => q.ll);
      if (t.length > 1) { const [ca, an] = String(r.carril).split('|').map(Number); salida.push({ i, pts: t, carril: ca, ancho: an }); }
    });
  });
  return salida;
}
/* CARRILES-FIN */
/* Dibuja los buses que vienen a una parada y su camino */
function drawApproaching(bm, markers, buses) {
  /* Todo autobús va siempre encima de una línea. Al que aún hace el otro sentido se le pinta discontinuo lo que le queda
     hasta la cabecera (en las puntas suele ir por otra calle) y, desde ahí, el camino normal hasta la parada. */
  const conPath = [], previos = new Map();
  for (const b of buses) {
    if (!(b.path?.length > 1)) continue;
    const corte = b.previo ? b.path.length - (b.shape.idx[b.k] - b.shape.previos + 1) : 0;   // primer punto ya en tu sentido
    if (corte <= 0) { conPath.push(b); continue; }
    const l = String(b.linea ?? b.color), antes = b.path.slice(0, corte + 1), luego = b.path.slice(corte);
    if (luego.length > 1) conPath.push({ ...b, path: luego });
    if (!(previos.get(l)?.pts.length >= antes.length)) previos.set(l, { pts: antes, color: safeColor(b.color, '#3d8bfd') });   // uno por línea: el más largo contiene a los demás
  }
  bm.source('bs-previo', fc([...previos.values()].map((x) => lineF(x.pts, { color: x.color }))));
  // Cada camino va centrado sobre su calle; solo donde coinciden varias líneas se separan en paralelo.
  const tramos = tramosConCarril(conPath.map((b) => ({ linea: String(b.linea ?? b.color), color: safeColor(b.color, '#3d8bfd'), path: b.path })));
  bm.source('bs-paths', fc(tramos.map((t) => lineF(t.pts, { color: safeColor(conPath[t.i].color, '#3d8bfd'), carril: t.carril, ancho: t.ancho }))));
  markers.sync(buses);
}

/* ================================================================== */
/* Vistas                                                              */
/* ================================================================== */
const views = {};
const TABS = ['favoritas', 'mapa', 'lineas', 'tarjeta', 'cerca'];
let active = { name: null, cleanup: null, refresh: null, rerender: null };
let lastTab = 'favoritas';
let routeCount = 0;
const goBack = () => { if (routeCount > 1) history.back(); else location.hash = lastTab; };
const spin = (on) => $('#btn-refresh').classList.toggle('spinning', !!on);

/* Autobuses nocturnos (Búho): se enseñan en Favoritas desde las 23:50 (poco antes de que empiecen a salir)
   hasta las 6 de la mañana, con su última hora */
function esHoraNoche(d = new Date()) { const h = d.getHours(); if (h >= 22 && reglaDia(d)?.noche) return true; return h < 6 || (h === 23 && d.getMinutes() >= 50); }
function lineasNocturnas() {
  return [...cache.lineaByNum.values()]
    .filter((l) => l.nocturna || /^A\d/.test(String(l.numero || '')))
    .sort((a, b) => String(a.numero).localeCompare(String(b.numero), 'es', { numeric: true }));
}
function nocturnasHTML() {
  if (!esHoraNoche()) return '';
  const ls = lineasNocturnas();
  if (!ls.length) return '';
  const rows = ls.map((l) => {
    const fin = horasLinea(l).fin;
    return `<a class="row" href="#linea-${esc(l.numero)}">${badge(l.numero, l.color)}<div class="row-main"><b>${esc(l.nombre)}</b><span>${fin ? `Último bus sobre las ${esc(fin)}` : 'Autobús nocturno'}</span></div>${ICON.chev}</a>`;
  }).join('');
  // Desplegable: cerrado de entrada; si lo abres se queda abierto aunque se repinte Favoritas
  return `<details class="set-group fav-noche"${nocheAbierta ? ' open' : ''}><summary><span>🌙 Autobuses nocturnos</span><small>${ls.length} ${ls.length === 1 ? 'línea' : 'líneas'}</small></summary><div class="list">${rows}</div><p class="small muted" style="margin:.4rem 0 0">Las líneas Búho circulan de madrugada. Toca una para ver su recorrido y los tiempos.</p></details>`;
}
let nocheAbierta = false;
document.addEventListener('toggle', (e) => { if (e.target.classList?.contains('fav-noche')) nocheAbierta = e.target.open; }, true);

/* Sin conexión: aviso en Favoritas de que los horarios son orientativos, no en tiempo real */
function offlineHTML() {
  if (navigator.onLine !== false) return '';
  return `<div class="dia-aviso dia-offline">📴 <span>Sin conexión: estos <b>no son los tiempos reales</b>. Son los últimos guardados y pueden no ser exactos.</span></div>`;
}

/* ---------- Favoritas ---------- */
/* Favoritas por cercanía (opcional): la parada (o el grupo) que tienes más cerca, arriba.
   La posición se pide SIN preguntar: Android da la última conocida; si no hay, se queda tu orden. */
const cercania = {
  pos: null, t: 0, pidiendo: false,
  activa: () => settings.favsCerca === true,
  async actualizar(alCambiar) {
    if ((!this.activa() && settings.favsAndar === false) || this.pidiendo || Date.now() - this.t < 60_000) return;
    this.pidiendo = true;
    try {
      let p = null;
      if (window.Capacitor?.isPluginAvailable?.('BusSevViaje')) {
        const r = await window.Capacitor.nativePromise('BusSevViaje', 'dondeEstoy', {}).catch(() => ({}));
        if (typeof r?.lat === 'number') p = [r.lat, r.lon];
      } else if (store.get('geoOk', false)) {
        p = await new Promise((ok) => navigator.geolocation?.getCurrentPosition((x) => ok([x.coords.latitude, x.coords.longitude]), () => ok(null), { maximumAge: 120000, timeout: 8000 }) ?? ok(null));
      }
      this.t = Date.now();
      if (p) { const antes = this.pos; this.pos = p; if (!antes || haversine(antes, p) > 80) alCambiar?.(); }
    } finally { this.pidiendo = false; }
  },
  dist(f) {
    const p = cache.paradaByCode.get(f.codigo) || (window.BUSSEV_DATA?.paradas || []).find((x) => x.codigo === f.codigo);
    return p && this.pos ? haversine(this.pos, [p.latitud, p.longitud]) : Infinity;
  },
  ordenar(list) {
    if (!this.activa() || !this.pos || list.length < 2) return { list, aplicado: false };
    return { list: [...list].sort((a, b) => this.dist(a) - this.dist(b)), aplicado: true };
  },
};
window.cercaniaFavs = cercania;
/* Para otras pantallas (p. ej. «¿Dónde te bajas?» en extras.js) */
window.cargarMapa = cargarMapa; window.crearMapa = createMap; window.MarkerSetMapa = MarkerSet; window.formaRecorrido = getShape;

/* Consejos: como mucho uno al día en Favoritas, de lo que la app hace y quizá no sabes. «Entendido» y no vuelve. */
const CONSEJOS = [
  ['sensor', '📳', 'Modo sensor', 'En una parada, toca un autobús y elige «Modo sensor»: te guardas el móvil y vibra cada minuto según se acerca.', ''],
  ['repetir', '🔁', 'Avisos que se repiten', 'Al poner un aviso de llegada, toca «Repetir este aviso»: cada día a la misma hora, sin tener que ponerlo.', ''],
  ['llegar', '⏰', 'Llegar antes de una hora', 'En «Cómo llegar» elige «Llegar antes de» y te digo a qué hora salir de casa (y te aviso).', 'ruta'],
  ['brillo', '✨', 'Brillo holográfico', 'Personaliza tu tarjeta con brillo de carta coleccionable, purpurina, o tócala para darle la vuelta.', 'tarjeta'],
  ['estilo', '🎨', 'Cada parada, a tu gusto', 'Toca el lápiz de una favorita: nombre, icono, color y 11 estilos (Azulejo, Panel de parada, Neón…).', ''],
  ['widget', '📲', 'Widget «Mis favoritas»', 'Añade el widget de BusSev en la pantalla de inicio y elige «Mis favoritas»: tus paradas sin abrir la app.', ''],
  ['atajos', '👆', 'Accesos directos', 'Mantén pulsado el icono de BusSev y abre al momento tus paradas favoritas.', ''],
  ['tile', '🔽', 'En la cortina', 'Edita los botones al bajar la cortina y añade «Próximo bus»: verás cuánto le falta a tu autobús.', ''],
  ['cerca', '📍', 'La más cercana, arriba', 'En Ajustes → Favoritas, haz que se ordenen solas: en casa sale primero «Casa» y en el trabajo, «Trabajo».', 'ajustes'],
];
const consejos = {
  hoy() {
    if (settings.consejos === false) return null;
    const st = store.get('consejos', { vistos: {}, actual: null });
    const dia = new Date().toDateString();
    if (st.actual?.dia === dia) return CONSEJOS.find((c) => c[0] === st.actual.id && !st.vistos[c[0]]) || null;
    if (st.actual && Date.now() - (st.actual.t || 0) < 20 * 3600_000) return null;   // como mucho uno al día
    const c = CONSEJOS.find((x) => !st.vistos[x[0]]);
    if (!c) return null;
    store.set('consejos', { ...st, actual: { id: c[0], dia, t: Date.now() } });
    return c;
  },
  html() {
    const c = this.hoy();
    if (!c) return '';
    const [id, emoji, titulo, texto, ir] = c;
    return `<div class="consejo" data-consejo="${id}"><span class="consejo-e" aria-hidden="true">${emoji}</span><div><small>¿Sabías que…?</small><b>${esc(titulo)}</b><p>${esc(texto)}</p>
      <div class="consejo-acc">${ir ? `<a class="btn sm" href="#${ir}" data-consejo-ok>Probar</a>` : ''}<button class="btn ghost sm" type="button" data-consejo-ok>Entendido</button><button class="consejo-no" type="button" data-consejo-no>No más consejos</button></div></div></div>`;
  },
  visto(id) { const st = store.get('consejos', { vistos: {}, actual: null }); st.vistos[id] = Date.now(); store.set('consejos', st); },
};
document.addEventListener('click', (e) => {
  const caja = e.target.closest('[data-consejo]');
  if (!caja) return;
  if (e.target.closest('[data-consejo-ok]')) { consejos.visto(caja.dataset.consejo); caja.remove(); }
  else if (e.target.closest('[data-consejo-no]')) { settings.consejos = false; saveSettings(); caja.remove(); toast('Vale, sin consejos. Puedes volver a activarlos en Ajustes.'); }
});
window.consejos = consejos;

views.favoritas = (el) => {
  let stop = null, loading = false, results = null, dead = false;
  // Últimos tiempos guardados (< 10 min) para enseñarlos al instante al abrir, en vez de «Cargando…»
  const recientes = (codigo) => tiemposGuardados(codigo, 600000);
  // Fila de arriba: «Tu año» (solo del 1 de dic al 15 de ene) y el botón de avisos, juntos y bajos
  const filaFavoritas = () => { const b = window.anio?.bannerHTML?.({ mini: true }) || ''; return `<div class="fav-fila${b ? ' par' : ''}" id="fav-fila">${b}<div id="fav-avisos"></div></div>`; };
  function paint() {
    const { list, aplicado: porCerca } = cercania.ordenar(favs.list());
    if (!list.length) {
      el.innerHTML = `<div class="page-head"><h1>Favoritas</h1></div>${window.anio?.bannerHTML?.() || ''}<div id="fav-bajada">${window.bajadaHTML?.() || ''}</div>` + emptyHTML(ICON.star, 'Aún no tienes paradas favoritas', 'Abre una parada (desde el mapa, el buscador o Cerca) y pulsa la estrella. Luego podrás ponerle nombre, color y elegir qué líneas ver.', '<a class="btn" href="#mapa">Buscar en el mapa</a><a class="btn ghost" href="#avisos">Avisos de TUSSAM</a>');
      return false;
    }
    const avs = window.avisos ? avisos.list() : [];
    window.anio?.favoritas?.(list.map((f) => f.codigo));
    const tarjetaDe = (f) => {
        const p = cache.paradaByCode.get(f.codigo) || { codigo: f.codigo, nombre: f.nombre };
        const r = results?.get(f.codigo);
        if (r && r.status === 'fulfilled') return stopCardHTML(p, { tiempos: r.value.tiempos || [], status: r.value.upstream_status || 'ok', limit: 5, fav: f });
        // Sin respuesta fresca todavía (o falló): si hay tiempos guardados recientes, se enseñan ya
        const u = recientes(f.codigo);
        if (u) return stopCardHTML(p, { tiempos: u.tiempos || [], status: 'ok', limit: 5, fav: f });
        if (r && r.status === 'rejected') return stopCardHTML(p, { tiempos: [], status: 'error', fav: f });
        return stopCardHTML(p, { fav: f });
      };
    // Grupos («🏠 Casa», «💼 Trabajo»…): cada grupo con su título, en el orden en que aparece; las sueltas, primero
    const grupos = new Map();
    for (const f of list) { const g = (f.grupo || '').trim(); if (!grupos.has(g)) grupos.set(g, []); grupos.get(g).push(f); }
    // Por cercanía, los grupos van en el orden de su parada más cercana (Map conserva el orden de llegada)
    const cards = [...grupos.entries()].sort(([a], [b]) => (porCerca ? 0 : (a ? 1 : 0) - (b ? 1 : 0)))
      .map(([g, fs]) => (g ? `<h2 class="fav-grupo">${esc(g)}</h2>` : '') + fs.map(tarjetaDe).join('')).join('');
    // «Tus avisos» va aparte y se repinta siempre (antes se quedaba fijo hasta reabrir la app)
    const tusAvisos = avs.length ? `<div class="set-group fav-avisos"><div class="fav-av-cab"><h3>Tus avisos</h3>${avs.length > 1 ? '<button type="button" class="btn ghost sm" data-av-todos>Quitar todos</button>' : ''}</div>
        <div class="fav-av-lista">${avs.map((a) => {
          // Anillo: los minutos que le faltan al autobús y cuánto se ha cerrado (lleno = llegando)
          const falta = Math.max(0, Math.round((a.at + a.antes * 60000 - Date.now()) / 60000));
          const lleno = Math.round(Math.max(0.04, Math.min(1, 1 - falta / 20)) * 100);
          return `<div class="fav-av"><span class="fav-av-anillo" style="--p:${lleno}%" aria-label="Le faltan ${falta} minutos"><b>${falta}<small>min</small></b></span>
            <a class="av-ll-link" href="#parada-${esc(a.codigo)}">${badge(a.linea, lineaFor(a.linea)?.color, { sm: true })}<div style="flex:1;min-width:0"><b>${esc(a.parada)}</b><p class="help">Te aviso a ${a.antes} min · ${new Date(a.at).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}</p></div></a>
            <button class="fav-av-x" type="button" data-av-del="${a.id}" aria-label="Quitar aviso">${ICON.close}</button></div>`;
        }).join('')}</div></div>` : '';
    const marco = list.map((f) => f.codigo).join(',');
    if (el.__marco === marco && $('#fav-cards', el)) {
      setHTML($('#fav-cards', el), cards);
      setHTML($('#fav-tusav', el), tusAvisos);
      const nb = $('#fav-noche', el); if (nb) setHTML(nb, nocturnasHTML());
      pintarFiesta();
      const sb = $('#fav-saldo', el); if (sb) setHTML(sb, tarjetasBajasHTML());
      const cd = $('#fav-caduca', el); if (cd) setHTML(cd, tarjetasCaducanHTML());
      const ob = $('#fav-offline', el); if (ob) setHTML(ob, offlineHTML());
      const cb = $('#fav-consejo', el); if (cb && !cb.firstElementChild) setHTML(cb, consejos.html());
      $('#fav-upd', el).textContent = results ? `Actualizado a las ${fmtClock()} · ${refreshNote()}` : '';
      return true;
    }
    el.__marco = marco;
    el.innerHTML = `<div class="stack view-anim"><div class="page-head row-between"><div><h1>Favoritas</h1>${porCerca ? '<p>📍 Primero la que tienes más cerca</p>' : ''}</div><a class="btn ghost sm" href="#ruta">${ICON.route}Cómo llegar</a></div>
      ${filaFavoritas()}
      <div id="fav-fiesta"></div>
      <div id="fav-consejo">${consejos.html()}</div>
      <div id="fav-bajada">${window.bajadaHTML?.() || ''}</div>
      <div id="fav-offline">${offlineHTML()}</div>
      <div id="fav-dia"></div>
      <div id="fav-tusav">${tusAvisos}</div>
      <div id="fav-noche">${nocturnasHTML()}</div>
      <div id="fav-saldo">${tarjetasBajasHTML()}</div>
      <div id="fav-caduca">${tarjetasCaducanHTML()}</div>
      <div class="stack" id="fav-cards">${cards}</div>
      <p class="updated" id="fav-upd">${results ? `Actualizado a las ${fmtClock()} · ${refreshNote()}` : ''}</p></div>`;
    $('#fav-cards', el).__h = cards;
    pintarFiesta();
    pintarAvisos();
    return true;
  }
  async function load(maxEdad) {
    const list = favs.list();
    if (!list.length || loading) return;
    cercania.actualizar(() => { if (!dead) paint(); });
    loading = true; spin(true);
    if (!results) results = new Map();
    try {
      getLineas().catch(() => null);   // en paralelo: no bloquea los tiempos
      // Cada parada se pinta en cuanto responde, sin esperar a las demás (antes se esperaba a todas)
      await Promise.all(list.map(async (f) => {
        try {
          const v = await api(`/paradas/${encodeURIComponent(f.codigo)}/tiempos`, { maxEdad });
          results.set(f.codigo, { status: 'fulfilled', value: v });
          ultimosTiempos.set(f.codigo, v.tiempos || []); window.avisos?.actualizar(f.codigo, v.tiempos);
        } catch (e) {
          results.set(f.codigo, { status: 'rejected', reason: e });
        }
        if (!dead) paint();
      }));
      const vals = [...results.values()];
      const failed = vals.filter((r) => r.status === 'rejected');
      if (failed.length === vals.length && failed.length) { const u = $('#fav-upd', el); if (u) u.textContent = failed[0].reason.message; }
    } finally { loading = false; spin(false); }
  }
  function pintarAvisos() {
    if (settings.avisosResumen !== false) window.avisosTussam?.favoritasHTML({ solo: !$('#fav-fila .wr-banner', el) }).then((h) => setHTML($('#fav-avisos', el), h)).catch(() => null);
  }
  window.addEventListener('bussev-avisos', pintarAvisos);
  getParadas().then(() => { if (paint()) load(); actualizarWidget(); }).catch(() => { if (paint()) load(); });
  getLineas().then(() => { if (!dead) { const nb = $('#fav-noche', el); if (nb) setHTML(nb, nocturnasHTML()); } }).catch(() => null);
  stop = autoRefresh(() => load(EDAD_REFRESCO));
  // Quitar avisos (delegado: vale aunque la lista se repinte)
  const alTocar = async (e) => {
    const del = e.target.closest('[data-av-del]');
    if (del) { await avisos.cancelar(Number(del.dataset.avDel)); toast('Aviso quitado'); paint(); return; }
    if (e.target.closest('[data-av-todos]')) { for (const x of avisos.list()) await avisos.cancelar(x.id); toast('Avisos quitados'); paint(); }
  };
  el.addEventListener('click', alTocar);   // se quita al salir: la pantalla es siempre el mismo elemento
  // Cada minuto se repinta «Tus avisos»: los minutos del anillo bajan y los que ya han pasado desaparecen solos
  const relojAvisos = setInterval(() => { if (!dead && window.avisos && (avisos.list().length || $('#fav-tusav .fav-av', el))) paint(); }, 30_000);
  active.rerender = () => { el.__marco = null; if (paint()) load(); };
  return { cleanup: () => { dead = true; stop?.(); clearInterval(relojAvisos); window.removeEventListener('bussev-avisos', pintarAvisos); el.removeEventListener('click', alTocar); }, refresh: () => load(EDAD_BOTON) };
};

/* ---------- Mapa: paradas, línea elegida y hoja inferior ---------- */
const mapState = { bm: null, me: null, sel: null, pin: null, markers: null, lineMarkers: null, line: null, stopTimer: null, reload: null, linea: null, sentido: 1 };
/* La hoja de la parada se pliega tocando la barrita o deslizando hacia abajo */
function bindSheetGestures(sheet) {
  const alto = () => sheet.offsetHeight || 400;
  const snaps = () => [0, Math.round(alto() * 0.42), alto() - 124];   // completo, mitad, pequeño
  let y = snaps()[1];
  // «fuera»: mientras se arrastra se deja bajar más allá de la altura pequeña (para cerrarla)
  const poner = (v, anim = true, fuera = false) => {
    const [, , peq] = snaps();
    y = Math.max(0, Math.min(fuera ? alto() : peq, v));
    sheet.classList.toggle('dragging', !anim);
    sheet.style.transform = `translateY(${y}px)`;
    sheet.classList.toggle('collapsed', y >= peq - 4);
    mapState.sheetVisible = alto() - y;
    $('#sh-grip')?.setAttribute('aria-expanded', String(y < peq - 4));
  };
  mapState.sheetTo = (n) => poner(snaps()[n]);
  mapState.sheetCollapsed = () => y >= snaps()[2] - 4;
  poner(y, false);
  requestAnimationFrame(() => poner(snaps()[1]));
  $('#sh-grip').onclick = () => { const [, mid, peq] = snaps(); poner(y >= peq - 4 ? mid : y > 4 ? 0 : peq); };
  let y0 = null, ys = 0, t0 = 0;
  const down = (e) => { if (e.target.closest('button:not(#sh-grip),a')) return; y0 = e.clientY; ys = y; t0 = performance.now(); e.currentTarget.setPointerCapture?.(e.pointerId); };
  const move = (e) => { if (y0 == null) return; poner(ys + (e.clientY - y0), false, true); };
  const up = (e) => {
    if (y0 == null) return;
    const dy = e.clientY - y0, vel = dy / Math.max(1, performance.now() - t0);
    y0 = null;
    if (Math.abs(dy) < 6) return;   // ha sido un toque, no un arrastre
    const sn = snaps();
    // Ya estaba pequeña y la bajas más (o la lanzas hacia abajo): se cierra, deslizándose fuera de la pantalla
    if (ys >= sn[2] - 4 && dy > 0 && (y > sn[2] + 40 || vel > 0.5)) {
      poner(alto(), true, true);
      setTimeout(closeSheet, animMs(220));
      return;
    }
    // El destino se calcula desde la posición ACTUAL (y), no desde donde empezó el arrastre:
    // así, al bajar la hoja del todo, se queda abajo en vez de rebotar a la mitad.
    let destino;
    if (vel > 0.5) destino = sn.find((v) => v > y + 4) ?? sn[sn.length - 1];        // lanzada hacia abajo → siguiente tope por debajo (o el más bajo)
    else if (vel < -0.5) destino = [...sn].reverse().find((v) => v < y - 4) ?? sn[0]; // lanzada hacia arriba → siguiente tope por encima (o arriba del todo)
    else destino = sn.reduce((best, v) => (Math.abs(v - y) < Math.abs(best - y) ? v : best), sn[0]); // sin impulso → el tope más cercano
    poner(destino);
  };
  for (const zone of [$('#sh-grip'), $('#sh-head')]) {
    zone.addEventListener('pointerdown', down);
    zone.addEventListener('pointermove', move);
    zone.addEventListener('pointerup', up);
    zone.addEventListener('pointercancel', up);
  }
}
function closeSheet() {
  mapState.stopTimer?.(); mapState.stopTimer = null;
  mapState.sel = null;
  mapState.markers?.clear();
  mapState.bm?.source('bs-paths', fc([])); mapState.bm?.source('bs-previo', fc([]));
  if (mapState.pin) { mapState.pin.remove(); mapState.pin = null; }
  $('#map-sheet').hidden = true;
  if (mapState.linea) mapState.line.resume();
}
function selectStop(p) {
  const bm = mapState.bm;
  const sheet = $('#map-sheet');
  mapState.sel = p;
  mapState.stopTimer?.();
  if (mapState.linea) mapState.line.stop();
  mapState.markers.clear();
  if (mapState.pin) mapState.pin.setLngLat(ll([p.latitud, p.longitud]));
  else mapState.pin = marker(bm, [p.latitud, p.longitud], stopPinEl(), null);
  const fb = favButton(p, () => {});
  sheet.hidden = false;
  sheet.classList.remove('collapsed');
  sheet.innerHTML = `<button class="sheet-grip-btn" type="button" id="sh-grip" aria-label="Plegar o desplegar"><span class="sheet-grip"></span></button>
    <div class="sheet-head" id="sh-head">
      <div style="flex:1;min-width:0"><h3>${esc(p.nombre)}</h3><p>Parada ${esc(p.codigo)}${p.direccion_completa ? ' · ' + esc(p.direccion_completa) : ''}</p></div>
      ${fb.html}
      <button class="back-btn" type="button" id="sh-close" aria-label="Cerrar">${ICON.close}</button>
    </div>
    <div class="chips-wrap" id="sh-lines" style="margin-top:6px"></div>
    <div id="sh-board">${esqueletoTiempos(2)}</div><p class="updated" id="sh-upd" style="text-align:left"></p>
    <div class="sheet-actions">${settings.voz ? `<button class="btn ghost" type="button" data-speak="${esc(p.codigo)}">🔊 Escuchar</button>` : ''}<a class="btn ghost" href="#parada-${esc(p.codigo)}">Ver parada</a></div>`;
  fb.bind(sheet);
  bindSheetGestures(sheet);
  $('#sh-close').onclick = closeSheet;
  api(`/paradas/${encodeURIComponent(p.codigo)}/lineas`).then((nums) => {
    if (mapState.sel !== p) return;
    $('#sh-lines').innerHTML = nums.map((n) => `<button type="button" class="line-pick" style="opacity:1" data-mapline="${esc(n)}">${badge(n, lineaFor(n)?.color, { sm: true })}</button>`).join('');
    $('#sh-lines').querySelectorAll('[data-mapline]').forEach((b) => { b.onclick = () => { closeSheet(); chooseMapLine(b.dataset.mapline); }; });
  }).catch(() => null);
  bm.m.easeTo({ center: ll([p.latitud, p.longitud]), zoom: Math.max(bm.m.getZoom(), 16), duration: animMs(350) });
  let first = true;
  async function load() {
    if (mapState.sel !== p) return;
    spin(true);
    try {
      const d = await api(`/paradas/${encodeURIComponent(p.codigo)}/tiempos`);
      if (mapState.sel !== p) return;
      await getLineas().catch(() => null);
      ultimosTiempos.set(p.codigo, d.tiempos || []); window.avisos?.actualizar(p.codigo, d.tiempos);
      const mal = d.upstream_status && d.upstream_status !== 'ok', lista = mal ? d.tiempos || [] : conRecienLlegados(p.codigo, d.tiempos);
      setHTML($('#sh-board'), boardHTML(lista, d.upstream_status || 'ok', { limit: 6, codigo: p.codigo }));
      $('#sh-upd').textContent = d.stale ? `Últimos datos, de las ${fmtClock(new Date(d.cached_at))}` : `${mal ? 'TUSSAM no responde' : 'En directo'} · ${fmtClock(d.at ? new Date(d.at) : undefined)}`;
      const buses = await estimateBuses(p.codigo, lista);
      if (mapState.sel !== p) return;
      drawApproaching(bm, mapState.markers, buses);
      if (first && buses.length) {
        first = false;
        bm.fit([[p.latitud, p.longitud], ...paraEncuadrar(buses)], { padding: { top: 90, left: 40, right: 40, bottom: (mapState.sheetVisible || sheet.offsetHeight * 0.58) + 30 }, anim: true });
      }
    } catch (e) {
      if (mapState.sel !== p) return;
      if (e.status === 429) {
        $('#sh-board').innerHTML = cargandoHTML('TUSSAM va saturado', 'Lo intentamos de nuevo en unos segundos…');
        setTimeout(() => { if (mapState.sel === p) load(); }, Math.max(4000, window.BusSevBackend.pausa + 500));
      } else $('#sh-board').innerHTML = `<div class="board-empty" style="border:0">${esc(textoError(e))}</div>`;
    } finally { spin(false); }
  }
  load();
  mapState.reload = load;
  mapState.stopTimer = autoRefresh(load);
}
function renderLineBar() {
  const bar = $('#map-linebar');
  if (!mapState.linea) {
    bar.innerHTML = `<button class="map-chip" type="button" id="ml-pick">${ICON.route}<span class="txt">Ver una línea</span></button><a class="map-chip" href="#ruta">${ICON.pin}<span class="txt">Cómo llegar</span></a>`;
    $('#ml-pick').onclick = pickLineModal;
    return;
  }
  const l = mapState.linea;
  getRuta(l.numero).then((ruta) => {
    const sentidos = Object.keys(ruta).map(Number).filter((s) => ruta[s]?.length).sort();
    const lastName = (s) => ruta[s]?.[ruta[s].length - 1]?.nombre || `Sentido ${s}`;
    const same = sentidos.length > 1 && new Set(sentidos.map(lastName)).size === 1;
    bar.innerHTML = `<div class="map-linecard">
      <div class="top">${badge(l.numero, l.color, { sm: true })}<b>${esc(l.nombre)}</b>
        <button class="x" type="button" id="ml-change" aria-label="Elegir otra línea">${ICON.route}</button>
        <button class="x" type="button" id="ml-close" aria-label="Quitar la línea del mapa">${ICON.close}</button></div>
      ${sentidos.length > 1 ? `<div class="seg">${sentidos.map((s) => `<button type="button" data-ms="${s}" aria-pressed="${s === mapState.sentido}" aria-label="${esc(same ? (s === 1 ? 'Ida' : 'Vuelta') : 'Hacia ' + lastName(s))}">${same ? `<span class="dst">${s === 1 ? 'Ida' : 'Vuelta'}</span>` : `<small>Hacia</small><span class="dst">${esc(lastName(s))}</span>`}</button>`).join('')}</div>` : ''}
      <div class="live" id="ml-live"></div></div>`;
    $('#ml-close').onclick = () => { mapState.line.clear(); mapState.linea = null; renderLineBar(); };
    $('#ml-change').onclick = pickLineModal;
    bar.querySelectorAll('[data-ms]').forEach((b) => { b.onclick = () => { mapState.sentido = Number(b.dataset.ms); renderLineBar(); mapState.line.show(l, mapState.sentido); }; });
  });
}
window.addEventListener('bussev-linea', (e) => { if (mapState.linea?.numero === e.detail?.numero && $('#map-linebar')) renderLineBar(); });
async function chooseMapLine(numero) {
  await getLineas().catch(() => null);
  const l = lineaFor(numero);
  if (!l) return;
  if (location.hash !== '#mapa') { mapState.pending = l.numero; location.hash = 'mapa'; return; }
  const ruta = await getRuta(l.numero);
  mapState.linea = l;
  mapState.sentido = ruta[mapState.sentido]?.length ? mapState.sentido : Number(Object.keys(ruta)[0]);
  renderLineBar();
  mapState.line.show(l, mapState.sentido);
}
async function pickLineModal() {
  const lineas = await getLineas().catch(() => []);
  openModal(`<h2>¿Qué línea quieres ver?</h2><p class="help">Verás su recorrido y dónde están ahora sus autobuses.</p>
    <div class="line-grid">${lineas.map((l) => `<button class="line-pick" style="opacity:1" type="button" data-pl="${esc(l.numero)}" aria-label="Línea ${esc(l.numero)}: ${esc(l.nombre)}">${badge(l.numero, l.color)}</button>`).join('')}</div>`,
  (m, close) => { m.querySelectorAll('[data-pl]').forEach((b) => { b.onclick = () => { close(); closeSheet(); chooseMapLine(b.dataset.pl); }; }); });
}
let mapCompleto = false;
function mapaPantallaCompleta(on) {
  mapCompleto = on;
  document.documentElement.classList.toggle('mapa-tab-completo', on);
  document.documentElement.classList.toggle('con-mapa-completo', on);
  const b = $('#btn-mapfull');
  if (b) { b.innerHTML = on ? ICON.close : ICON.expand; b.setAttribute('aria-label', on ? 'Salir de pantalla completa' : 'Ver el mapa en pantalla completa'); }
  vibrar(10);
  setTimeout(() => mapState.bm?.m.resize(), 60);
}
function pintarBotonBuses() {
  const b = $('#btn-buses');
  if (!b) return;
  b.setAttribute('aria-pressed', String(!!settings.liveLines));
  b.setAttribute('aria-label', settings.liveLines ? 'Ocultar los autobuses en directo' : 'Ver los autobuses en directo');
}
/* «Cómo llegar» con el destino ya puesto (desde el mapa o desde una parada) */
function irARuta(destino) {
  window.rutaPendiente = { destino, buscar: true };
  location.hash = 'ruta';
}
/* Mantener pulsado el mapa (o clic derecho en el ordenador): devuelve [lat, lon] del punto */
function mantenerPulsado(bm, cb) {
  let t = 0, ini = null;
  const parar = () => { clearTimeout(t); t = 0; };
  bm.m.on('touchstart', (e) => {
    parar();
    if ((e.originalEvent?.touches?.length || 1) > 1) return;
    ini = e.point;
    const ll0 = e.lngLat;
    t = setTimeout(() => { t = 0; cb([ll0.lat, ll0.lng]); }, 650);
  });
  bm.m.on('touchmove', (e) => { if (t && ini && (Math.abs(e.point.x - ini.x) > 12 || Math.abs(e.point.y - ini.y) > 12)) parar(); });
  for (const ev of ['touchend', 'touchcancel', 'dragstart', 'zoomstart', 'movestart']) bm.m.on(ev, parar);
  bm.m.on('contextmenu', (e) => { parar(); cb([e.lngLat.lat, e.lngLat.lng]); });
}
/* Ajustes del mapa: estilo con miniaturas y capas en mosaicos que se encienden al tocar.
   Lo mismo en el botón del mapa y en Ajustes → Mapa. */
const MAPA_ESTILOS = [
  ['oscuro', 'Oscuro', '#22252c', '#363a44', '#2a3d52'],
  ['claro', 'Claro', '#ece9e2', '#ffffff', '#bcd3e6'],
  ['tema', 'Como el tema', null, null, null],
  ['satelite', 'Satélite', '#4d5a39', '#8f8a74', '#33503f'],
];
const MI = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const MAPA_CAPAS = [
  ['Autobús', [
    ['mapaParadas', 'Paradas', 'Los puntos de cada parada', MI('<circle cx="12" cy="12" r="3.5"/><circle cx="12" cy="12" r="8"/>')],
    ['mapaRecorridos', 'Recorridos', 'La línea que eliges, dibujada', MI('<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h5a3 3 0 0 0 0-6h-2a3 3 0 0 1 0-6h5"/>')],
    ['liveLines', 'En directo', 'Dónde va cada autobús ahora', MI('<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 10h14M8 20v-3M16 20v-3"/>')],
  ]],
  ['Etiquetas', [
    ['mapaCalles', 'Nombres de calles', 'El nombre de cada calle', MI('<path d="M4 7h16M4 12h11M4 17h14"/>')],
    ['mapaSitios', 'Sitios del mapa', 'Barrios, parques y lugares', MI('<path d="M12 21s-6-5.8-6-10.5a6 6 0 0 1 12 0C18 15.2 12 21 12 21Z"/><circle cx="12" cy="10.5" r="2"/>')],
  ]],
  ['Otros transportes', [
    ['mapaMetro', 'Metro', 'Línea 1 y próximos trenes', MI('<circle cx="12" cy="12" r="8.5"/><path d="M8 16V8l4 5 4-5v8"/>')],
    ['mapaRenfe', 'Cercanías', 'C1 a C5 y próximos trenes', MI('<rect x="6" y="3" width="12" height="14" rx="3"/><path d="M6 10h12M9 21l1.5-4M15 21l-1.5-4"/>')],
    ['mapaSevici', 'Sevici', 'Bicis y huecos libres', MI('<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l4-7h5l3 7M10 9 8.5 6H7M15 9l-3 7"/>')],
  ]],
];
/* Encendida o apagada (cada capa tiene su valor de fábrica) */
function capaMapaOn(k) {
  if (k === 'liveLines') return !!settings.liveLines;
  if (k === 'mapaSitios') return settings.mapaSitios ?? (settings.mapaCalles !== false);   // antes iban juntas con las calles
  if (['mapaParadas', 'mapaRecorridos', 'mapaCalles'].includes(k)) return settings[k] !== false;
  return settings[k] === true;
}
function miniMapaSVG(v) {
  let [, , bg, calle, rio] = MAPA_ESTILOS.find((e) => e[0] === v);
  if (v === 'tema') [bg, calle, rio] = resolvedTheme === 'dark' ? ['#22252c', '#363a44', '#2a3d52'] : ['#ece9e2', '#ffffff', '#bcd3e6'];
  return `<svg viewBox="0 0 60 60" aria-hidden="true"><rect width="60" height="60" fill="${bg}"/><path d="M-5 40C15 30 25 52 65 34" stroke="${rio}" stroke-width="9" fill="none"/>
    <path d="M0 18h60M22 0v60M0 50 60 8" stroke="${calle}" stroke-width="3.5" fill="none"/><circle cx="22" cy="18" r="4" fill="#fff" stroke="#e5303c" stroke-width="2.5"/></svg>`;
}
function mapaAjustesHTML() {
  return `<section class="mt-sec"><h3 class="mt-g">Estilo</h3><div class="mt-estilos" role="group" aria-label="Estilo del mapa">${MAPA_ESTILOS.map(([v, t]) => `<button type="button" class="mt-estilo" data-mest="${v}" aria-pressed="${settings.mapStyle === v}">${miniMapaSVG(v)}<span>${t}</span></button>`).join('')}</div></section>
    ${MAPA_CAPAS.map(([g, capas]) => `<section class="mt-sec"><h3 class="mt-g">${g}</h3><div class="mt-tiles">${capas.map(([k, t, d, ic]) => `<button type="button" class="mt-tile" data-mcapa="${k}" aria-pressed="${capaMapaOn(k)}">${ic}<h3 class="mt-t">${t}</h3><small>${d}</small></button>`).join('')}</div></section>`).join('')}`;
}
function bindMapaAjustes(root, bm) {
  root.querySelectorAll('[data-mest]').forEach((b) => { b.onclick = () => {
    settings.mapStyle = b.dataset.mest; saveSettings(); applyTheme(); vibrar(10);
    root.querySelectorAll('[data-mest]').forEach((x) => x.setAttribute('aria-pressed', x === b));
  }; });
  root.querySelectorAll('[data-mcapa]').forEach((b) => { b.onclick = () => {
    const k = b.dataset.mcapa;
    if (k === 'liveLines' && active?.name === 'mapa' && $('#btn-buses')?.onclick) $('#btn-buses').onclick();   // en el mapa hace lo mismo que su botón
    else { settings[k] = !capaMapaOn(k); saveSettings(); vibrar(10); aplicarCapasMapa(bm); }
    b.setAttribute('aria-pressed', String(capaMapaOn(k)));
  }; });
}
/* Ajustes del mapa a mano desde el propio mapa */
function ajustesMapa(bm) {
  openModal(`<h2>Ajustes del mapa</h2><div class="mt-caja">${mapaAjustesHTML()}</div>
    <p class="help">Es lo mismo que en Ajustes → Mapa: lo que cambies aquí se cambia también allí.</p>
    <div class="actions"><button class="btn" type="button" id="ma-ok">Listo</button></div>`, (m, close) => {
    bindMapaAjustes(m, bm);
    $('#ma-ok', m).onclick = close;
  });
}
views.mapa = (el) => {
  // La primera vez que se abre el Mapa se carga su librería (antes se cargaba siempre al abrir la app)
  if (!mapState.bm && !window.maplibregl) {
    cargarMapa().then((ok) => { if (active.name === 'mapa') { if (ok) show('mapa'); else createMap($('#map-all', el)); } });
    return {};
  }
  if (!mapState.bm) {
    const bm = mapState.bm = createMap($('#map-all', el), SEVILLA, 14);
    if (!bm) return {};
    mapState.markers = new MarkerSet(bm);
    mapState.lineMarkers = new MarkerSet(bm);
    addStopDots(bm, selectStop);
    addRouteLayers(bm);
    addMetroLayer(bm);
    addCercaniasLayer(bm);
    addSeviciLayer(bm);
    mapState.line = lineController(bm, mapState.lineMarkers, { onStatus: (t, html) => { const n = $('#ml-live'); if (n) { if (html) n.innerHTML = t; else n.textContent = t; } } });
    $('#btn-mapajustes', el).onclick = () => ajustesMapa(bm);
    $('#btn-locate', el).onclick = async () => {
      try {
        const pos = await getPosition(true);
        if (mapState.me) mapState.me.setLngLat(ll(pos)); else mapState.me = marker(bm, pos, meEl(), null, 'center');
        bm.m.easeTo({ center: ll(pos), zoom: 17, duration: animMs(450) });
      } catch (err) { toast(geoErrorText(err)); }
    };
    if (store.get('geoOk', false)) getPosition().then((pos) => { mapState.me = marker(bm, pos, meEl(), null, 'center'); bm.m.jumpTo({ center: ll(pos), zoom: 16 }); }).catch(() => null);
    mantenerPulsado(bm, (pos) => {
      if (settings.modoSencillo) return;
      vibrar(25);
      openModal(`<h2>Este punto del mapa</h2><p class="help">¿Quieres ver cómo llegar aquí en autobús?</p>
        <div class="actions"><button class="btn ghost" type="button" id="mp-x">Cancelar</button><button class="btn" type="button" id="mp-ruta">Cómo llegar aquí</button></div>`, (m, close) => {
        $('#mp-x', m).onclick = close;
        $('#mp-ruta', m).onclick = () => { close(); irARuta({ tipo: 'lugar', nombre: 'Punto elegido en el mapa', pos }); };
      });
    });
    renderLineBar();
  } else {
    if (mapState.sel) { mapState.reload?.(); mapState.stopTimer?.(); mapState.stopTimer = autoRefresh(() => mapState.reload?.()); } else if (mapState.linea) mapState.line.resume();
  }
  pintarBotonBuses();
  $('#btn-buses', el).onclick = () => {
    settings.liveLines = !settings.liveLines; saveSettings(); vibrar(12);
    pintarBotonBuses();
    toast(settings.liveLines ? (mapState.linea ? 'Autobuses en directo activados' : 'Activado · elige una línea para ver sus autobuses') : 'Autobuses en directo desactivados');
    if (settings.liveLines) { if (mapState.linea && !mapState.sel) { mapState.line.stop(); mapState.line.resume(); } }
    else { mapState.line?.stop(); mapState.lineMarkers?.clear(); spin(false); const n = $('#ml-live'); if (n) n.innerHTML = 'Autobuses en directo desactivados (botón ' + busIco() + ' del mapa).'; }
  };
  $('#btn-mapfull', el).onclick = () => mapaPantallaCompleta(!mapCompleto);
  if (mapState.pending) { const n = mapState.pending; mapState.pending = null; chooseMapLine(n); }
  requestAnimationFrame(() => mapState.bm?.m.resize());
  return {
    back: () => {
      if (mapState.sel) { if (!mapState.sheetCollapsed?.()) mapState.sheetTo?.(2); else closeSheet(); return true; }
      if (mapCompleto) { mapaPantallaCompleta(false); return true; }
      if (mapState.linea) { mapState.line.clear(); mapState.linea = null; renderLineBar(); return true; }
      return false;
    },
    cleanup: () => { mapState.stopTimer?.(); mapState.stopTimer = null; mapState.line?.stop(); if (mapCompleto) mapaPantallaCompleta(false); },
    refresh: () => {
      if (mapState.sel) return mapState.reload?.();
      if (!settings.liveLines) { toast('Los autobuses en directo están desactivados'); return; }
      return mapState.linea ? mapState.line?.live() : null;   // buses solo con una línea elegida
    },
  };
};

/* ---------- Líneas ---------- */
const FAMILIAS = [
  { id: 'todas', label: 'Todas', test: () => true },
  { id: 'urbanas', label: 'Urbanas', test: (l) => /^\d/.test(l.numero) },
  { id: 'circulares', label: 'Circulares', test: (l) => /^C\d/.test(l.numero) },
  { id: 'nocturnas', label: 'Nocturnas', test: (l) => l.nocturna || /^A\d/.test(l.numero) },
  { id: 'otras', label: 'Especiales y tranvía', test: (l) => !/^\d/.test(l.numero) && !/^C\d/.test(l.numero) && !/^A\d/.test(l.numero) },
];
/* Las dos primeras veces, la fila de filtros se mueve un poco y vuelve: así se ve que se puede deslizar */
function asomarFiltros(fila) {
  const n = store.get('filtrosAsomados', 0);
  if (!fila || n >= 2 || settings.menosAnimaciones || quieto()) return;
  setTimeout(() => {
    if (!fila.isConnected || fila.scrollWidth - fila.clientWidth < 8 || fila.scrollLeft > 0) return;
    store.set('filtrosAsomados', n + 1);
    fila.scrollTo({ left: Math.min(70, fila.scrollWidth - fila.clientWidth), behavior: 'smooth' });
    setTimeout(() => { if (fila.isConnected) fila.scrollTo({ left: 0, behavior: 'smooth' }); }, 700);
  }, 600);
}
views.lineas = (el) => {
  let fam = store.get('fam', 'todas'), filaX = 0;
  async function load() {
    el.innerHTML = skeletons(2);
    try {
      const lineas = await getLineas();
      const render = () => {
        const f = FAMILIAS.find((x) => x.id === fam) || FAMILIAS[0];
        const rows = lineas.filter(f.test).map((l) => `<a class="row" href="#linea-${esc(l.numero)}">${badge(l.numero, l.color)}
            <div class="row-main"><b>${esc(l.nombre)}</b><span>${(() => { const h = horasLinea(l); return h.ini && h.fin ? (textoUltimo(h).todaNoche ? `Hoy circula toda la noche` : `Primer y último bus${nombreTipo(h.tipo) ? ` (${nombreTipo(h.tipo).replace(/^./, (c) => c.toLowerCase())})` : ''}: ${esc(h.ini)}–${esc(h.fin)}`) : h.noHoy ? `Hoy no circula` : 'Consulta el recorrido'; })()}</span></div>${ICON.chev}</a>`).join('');
        el.innerHTML = `<div class="stack"><div class="page-head"><h1>Líneas</h1><p>Recorrido, horario y autobuses en directo.</p></div>
          <div class="filters desliza" role="group" aria-label="Tipo de línea">${FAMILIAS.map((x) => `<button class="chip" type="button" data-fam="${x.id}" aria-pressed="${x.id === fam}">${x.label}</button>`).join('')}</div>
          <div class="list lin-sep">${rows || '<div class="board-empty">No hay líneas en este grupo.</div>'}</div>
          <p class="updated">${lineas.length} líneas de TUSSAM</p></div>`;
        const fila = $('.filters', el);
        fila.scrollLeft = filaX;
        el.querySelectorAll('[data-fam]').forEach((b) => { b.onclick = () => {
          fam = b.dataset.fam; store.set('fam', fam); filaX = fila.scrollLeft; render();
          // La elegida se ve entera aunque estuviera medio escondida en el borde
          $(`[data-fam="${fam}"]`, el)?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: settings.menosAnimaciones ? 'auto' : 'smooth' });
        }; });
      };
      render();
      asomarFiltros($('.filters', el));
    } catch (e) { el.innerHTML = errorHTML(e, 'retry-lin'); $('#retry-lin', el).onclick = load; }
  }
  load();
  return {};
};

/* ---------- Detalle de línea ---------- */
views.linea = (el, numero) => {
  let bm = null, dead = false, ctl = null, sentido = 1, avisoListener = null, lineaListener = null, desvio = null, desvioSeq = 0;
  const marcasDesvio = [];
  el.innerHTML = backHead(`<div class="grow"><h2>Línea ${esc(numero)}</h2></div>`) + skeletons(2);
  $('.back-btn', el).onclick = goBack;
  async function init() {
    try {
      await getLineas();
      const l = lineaFor(numero);
      if (!l) throw new ApiError(`La línea ${numero} no existe.`, 404);
      const lc = safeColor(l.color, '#555555');
      let ruta = await getRuta(l.numero);
      if (dead) return;
      const sentidos = Object.keys(ruta).map(Number).filter((s) => ruta[s]?.length).sort();
      sentido = sentidos[0];
      const lastName = (s) => ruta[s]?.[ruta[s].length - 1]?.nombre || `Sentido ${s}`;
      const sameEnd = sentidos.length > 1 && new Set(sentidos.map(lastName)).size === 1;
      const segLabel = (s) => (sameEnd ? (s === 1 ? 'Ida' : 'Vuelta') : `Hacia ${lastName(s)}`);
      el.innerHTML = `<div class="stack">
        ${backHead(`<div class="grow" style="display:flex;gap:12px;align-items:flex-start"><div style="margin-top:6px">${badge(l.numero, lc)}</div><div style="min-width:0"><h2 style="margin-top:4px">${esc(l.nombre)}</h2><p id="l-horario"></p></div></div>`)}
        <div id="l-av-banner">${settings.avisosLinea !== false ? (window.avisosTussam?.bannerHTML([l.numero]) || '') : ''}</div>
        ${sentidos.length > 1 ? `<div class="seg" role="group" aria-label="Sentido">${sentidos.map((s) => `<button type="button" data-s="${s}" aria-pressed="${s === sentido}" aria-label="${esc(segLabel(s))}">${sameEnd ? `<span class="dst">${s === 1 ? 'Ida' : 'Vuelta'}</span>` : `<small>Hacia</small><span class="dst">${esc(lastName(s))}</span>`}</button>`).join('')}</div>` : ''}
        <div><div class="map-wrap"><div class="map-box" id="l-map"></div>
          <button class="map-buses-btn" type="button" id="l-buses" aria-pressed="${settings.liveLines}" aria-label="${settings.liveLines ? 'Ocultar los autobuses en directo' : 'Ver los autobuses en directo'}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="3" width="16" height="15" rx="3" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M4 11h16M8 21v-3M16 21v-3" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><circle cx="8" cy="14.5" r="1.1" fill="currentColor"/><circle cx="16" cy="14.5" r="1.1" fill="currentColor"/><path class="tachon" d="M3 3l18 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button><a id="l-desvio" class="map-desvio" href="#avisos" hidden>⚠️ Posible desvío · ver aviso</a></div><p class="live-note" id="l-live"></p></div>
        <a class="btn ghost block" href="#mapa" id="l-open-map">${ICON.route}Ver en el mapa grande</a>
        <p class="live-note" style="margin:0"><b id="l-npar"></b> <img class="lg-busimg" src="${busImg()}" alt="" style="height:16px;vertical-align:-3px"> = parada a la que se acerca un autobús (y los minutos que le faltan) · Nº = número de la parada (el del poste)</p>
        <div id="l-cambios"></div>
        <ol class="timeline" id="l-stops" style="--lc:${lc}"></ol>
      </div>`;
      $('.back-btn', el).onclick = goBack;
      $('#l-open-map', el).onclick = (e) => { e.preventDefault(); mapState.sentido = sentido; chooseMapLine(l.numero); };
      // #25 Botón para encender/apagar los autobuses en directo también en la pestaña Líneas
      $('#l-buses', el).onclick = () => {
        settings.liveLines = !settings.liveLines; saveSettings(); vibrar(12);
        const on = settings.liveLines, b = $('#l-buses', el);
        b.setAttribute('aria-pressed', String(on));
        b.setAttribute('aria-label', on ? 'Ocultar los autobuses en directo' : 'Ver los autobuses en directo');
        pintarBotonBuses();   // mantiene en sincronía el botón del mapa principal
        toast(on ? 'Autobuses en directo activados' : 'Autobuses en directo desactivados');
        if (ctl && bm) bm.ready.then(() => { if (!dead) ctl.show(l, sentido); }); else drawTimeline([]);
      };
      /* Nombre en dos líneas: «Camino de los Descubrimientos» y debajo «Torre Sevilla» */
      const partirNombre = (n) => { const m = String(n).match(/^(.*?)\s*\(([^()]+)\)\s*$/); return m ? [m[1], m[2]] : [String(n), '']; };
      const lpp = new Map();   // parada -> líneas que paran (sin esta)
      let ultimosBuses = [];
      const cargarLpp = async () => {
        const stops = ruta[sentido] || [];
        await Promise.all(stops.filter((p) => !lpp.has(p.codigo)).map(async (p) => {
          const ls = await api(`/paradas/${encodeURIComponent(p.codigo)}/lineas`).catch(() => []);
          lpp.set(p.codigo, ls.map((n) => lineaFor(n)?.numero || String(n)).filter((n) => n !== l.numero).sort(ordenLineas));
        }));
        if (!dead) drawTimeline(ultimosBuses);
      };
      const drawTimeline = (buses = []) => {
        ultimosBuses = buses;
        const stops = ruta[sentido] || [];
        const bySeg = new Map();
        for (const b of buses) { if (!bySeg.has(b.seg)) bySeg.set(b.seg, []); bySeg.get(b.seg).push(b); }
        const cb = window.BusSevBackend?.cambiosLinea?.(l.numero)?.[sentido];
        const nuevas = new Set(cb?.nuevas || []);
        // Sin las paradas de hoy (sin conexión): las guardadas que quedan lejos del trazado oficial actual, avisadas
        const sh = window.BUSSEV_RECORRIDOS && stops.length && !stops[0].vivo ? getShape(l.numero, sentido, stops) : null;
        const lejos = (p) => !!sh?.porCalle && distAPolilinea([p.latitud, p.longitud], sh.pts) > 150;
        setHTML($('#l-cambios', el), cb && (cb.nuevas.length || cb.fuera.length) ? `<div class="l-cambios"><b>🔀 Recorrido actualizado por TUSSAM</b>${cb.nuevas.length ? `<p>${cb.nuevas.length === 1 ? '1 parada nueva' : `${cb.nuevas.length} paradas nuevas`}, marcadas en la lista.</p>` : ''}${cb.fuera.length ? `<p>Ahora no para en: ${cb.fuera.map((p) => `${esc(p.nombre)} (${esc(p.codigo)})`).join(' · ')}</p>` : ''}</div>` : '');
        $('#l-stops', el).innerHTML = stops.map((p, i) => {
          const bs = bySeg.get(i) || [];
          const mins = bs.map((b) => b.min).sort((x, y) => x - y);
          const llega = !bs.length ? '' : mins[0] <= 0 ? 'llegando' : `${mins.filter((x) => x > 0).slice(0, 2).join(' · ')} min`;
          const [nom, sub] = partirNombre(p.nombre);
          const otras = lpp.get(p.codigo) || [];
          const sinServ = desvio?.anuladas?.has(p.codigo);
          return `<li${sinServ ? ' class="tl-anulada"' : ''}><a href="#parada-${esc(p.codigo)}"><span class="dot${bs.length ? ' bus' : ''}"></span><span class="tl-txt"><b>${esc(nom)}</b>${sinServ ? '<span class="tl-desvio">⚠️ Sin servicio por un desvío</span>' : nuevas.has(p.codigo) ? '<span class="tl-nueva">Parada nueva</span>' : lejos(p) ? '<span class="tl-desvio">⚠️ Puede que ya no pare aquí</span>' : ''}${sub ? `<span class="tl-sub">${esc(sub)}</span>` : ''}${otras.length ? `<span class="tl-lineas">${otras.slice(0, 8).map((n) => badge(etiquetaLinea(n), lineaFor(n)?.color, { sm: true })).join('')}${otras.length > 8 ? `<span class="tl-mas">+${otras.length - 8}</span>` : ''}</span>` : ''}</span><span class="tl-der">${bs.length ? `<span class="bus-tag">${llega}</span>` : ''}<span class="num-tag">Nº ${esc(p.codigo)}</span></span></a></li>`;
        }).join('') || '<li class="board-empty">No hay paradas para este sentido.</li>';
      };
      const pintarHorarioLinea = () => {
        const stops = ruta[sentido] || [];
        const h = horasHoy(l, sentido);
        const nt = nombreTipo(h.tipo), pre = nt ? `${nt}: ` : '';
        $('#l-horario', el).textContent = h.ini && h.fin ? `${pre}primer bus ${h.ini} · ${textoUltimo(h).txt}`.replace(/^p/, 'P')
          : h.noHoy ? `${nt || 'Hoy'}: no circula` : '';
        $('#l-npar', el).textContent = `${stops.length} paradas.`;
      };
      const draw = () => {
        pintarHorarioLinea();
        drawTimeline(); cargarLpp();
        el.querySelectorAll('[data-s]').forEach((b) => b.setAttribute('aria-pressed', Number(b.dataset.s) === sentido));
        if (ctl) bm.ready.then(() => { if (!dead) ctl.show(l, sentido); });
      };
      el.querySelectorAll('[data-s]').forEach((b) => { b.onclick = () => { sentido = Number(b.dataset.s); draw(); pintarDesvio(); }; });
      active.refresh = () => ctl?.live();
      // Desvíos: si esta línea tiene un aviso de TUSSAM, se lee el aviso y se dibuja en el mapa el tramo que no
      // hace, sus paradas sin servicio y la provisional. Si el aviso no dice qué paradas, el recorrido va
      // discontinuo con la pastilla «Posible desvío».
      const pintarDesvio = async () => {
        if (dead) return;
        const my = ++desvioSeq;
        const avs = (window.avisosTussam?.avisosDeLinea?.(l.numero) || []).filter((a) => a.seccion !== 'horarios');
        const banner = $('#l-av-banner', el); if (banner) setHTML(banner, settings.avisosLinea !== false ? (window.avisosTussam?.bannerHTML([l.numero]) || '') : '');
        const pill = $('#l-desvio', el);
        if (pill) { pill.hidden = !avs.length; pill.textContent = '⚠️ Posible desvío · ver aviso'; if (avs.length) pill.onclick = (e) => { e.preventDefault(); window.avisosTussam?.abrir?.(avs[0].id); }; }
        const stops = ruta[sentido] || [];
        desvio = avs.length ? await calcularDesvio(l, stops).catch(() => null) : null;
        if (dead || my !== desvioSeq) return;
        const hay = desvio && (desvio.idxs.length || desvio.prov.length);
        if (pill && hay) pill.textContent = `⚠️ Desvío${desvio.idxs.length ? ` · ${desvio.idxs.length} ${desvio.idxs.length === 1 ? 'parada' : 'paradas'} sin servicio` : ''}${desvio.prov.length ? ' · provisional' : ''}`;
        drawTimeline(ultimosBuses);
        if (!bm) return;
        bm.ready?.then(() => {
          if (dead || my !== desvioSeq) return;
          try { bm.m.setPaintProperty('bs-route', 'line-dasharray', avs.length && !hay ? [2, 1.5] : undefined); } catch { /* el estilo aún no está */ }
          dibujarDesvio(bm, stops, getShape(l.numero, sentido, stops), hay ? desvio : null, marcasDesvio);
        });
      };
      avisoListener = pintarDesvio;
      // TUSSAM ha dado otras paradas para esta línea: lista, cabeceras y nº de paradas se ponen al día (el mapa lo hace «ctl»)
      lineaListener = async (e) => {
        if (e.detail?.numero !== l.numero) return;
        const r = await getRuta(l.numero).catch(() => null);
        if (dead || !r) return;
        ruta = r;
        if (!sameEnd) el.querySelectorAll('.seg [data-s] .dst').forEach((d) => { const s = Number(d.closest('[data-s]').dataset.s); if (ruta[s]?.length) d.textContent = lastName(s); });
        pintarHorarioLinea(); drawTimeline(); cargarLpp(); pintarDesvio();
      };
      window.addEventListener('bussev-linea', lineaListener);
      window.addEventListener('bussev-avisos', pintarDesvio);
      draw();   // la lista de paradas sale ya; el mapa, en cuanto carga su librería
      await cargarMapa();
      if (dead) return;
      bm = createMap($('#l-map', el), SEVILLA, 12);
      if (bm) {
        addRouteLayers(bm);
        bm.m.on('click', 'bs-route-stops', (e) => { const c = e.features?.[0]?.properties?.codigo; if (c) location.hash = `parada-${c}`; });
        ctl = lineController(bm, new MarkerSet(bm), { onStatus: (t, html) => { const n = $('#l-live', el); if (n) { if (html) n.innerHTML = t; else n.textContent = t; } }, onBuses: drawTimeline });
      }
      draw();
      pintarDesvio();
      window.avisosTussam?.revisar?.().catch(() => null);   // asegura que los avisos estén cargados
    } catch (e) {
      if (dead) return;
      el.innerHTML = backHead() + errorHTML(e, 'retry-l');
      $('.back-btn', el).onclick = goBack;
      $('#retry-l', el).onclick = init;
    }
  }
  init();
  return { cleanup: () => { dead = true; marcasDesvio.forEach((m) => m.remove()); if (avisoListener) window.removeEventListener('bussev-avisos', avisoListener); if (lineaListener) window.removeEventListener('bussev-linea', lineaListener); ctl?.clear(); bm?.remove(); } };
};

/* ---------- Detalle de parada ---------- */
/* Últimos tiempos que se vieron de una parada, si son de hace poco (o si no hay conexión): para enseñar
   algo al momento mientras llega la respuesta nueva de TUSSAM. */
function tiemposGuardados(codigo, maxMs) {
  const u = window.BusSevBackend?.ultimo?.(codigo);
  if (!u || !u.cached_at) return null;
  return (navigator.onLine === false || Date.now() - Date.parse(u.cached_at) < maxMs) ? u : null;
}
/* Líneas elegidas en una parada: si es favorita, las de la favorita (se comparten con Favoritas) */
const lineasParada = {
  get(c) { const f = favs.get(c); return f ? (f.lineas || []) : (store.get('paradaLineas', {})[c] || []); },
  set(c, l) {
    if (favs.has(c)) { favs.update(c, { lineas: l }); return; }
    const m = store.get('paradaLineas', {});
    if (l.length) m[c] = l; else delete m[c];
    const ks = Object.keys(m); if (ks.length > 150) delete m[ks[0]];
    store.set('paradaLineas', m);
  },
};
views.parada = (el, codigo) => {
  let stop = null, bm = null, markers = null, info = null, dead = false, first = true, ultimo = null, lineasAqui = [], completo = false, reintento = 0;
  /* Mapa a pantalla completa (el botón Atrás también lo cierra) */
  function pantallaCompleta(on) {
    const w = $('#p-mapwrap', el);
    if (!w) return;
    completo = on;
    w.classList.toggle('mapa-completo', on);
    document.documentElement.classList.toggle('con-mapa-completo', on);
    const b = $('#p-full', el);
    if (b) { b.innerHTML = on ? ICON.close : ICON.expand; b.setAttribute('aria-label', on ? 'Salir de pantalla completa' : 'Ver el mapa en pantalla completa'); }
    vibrar(10);
    setTimeout(() => bm?.m?.resize(), 60);
  }
  el.innerHTML = backHead(`<div class="grow"><h2>Parada ${esc(codigo)}</h2></div>`) + skeletons(2);
  $('.back-btn', el).onclick = goBack;
  function headHTML() {
    const fb = favButton(info, () => paintTools());
    // Accesibilidad de la parada (del GTFS oficial, si TUSSAM lo publica): 1 = accesible, 0 = no accesible.
    const acc = info.accesible === 1
      ? `<span class="pill pill-acc" title="Parada accesible para silla de ruedas">${ICON.silla}Accesible</span>`
      : info.accesible === 0
        ? `<span class="pill pill-acc-no" title="Parada sin acceso para silla de ruedas">${ICON.silla}No accesible</span>`
        : '';
    // Debajo del nombre, en una línea: tu emoji y nombre (si es favorita) · número · dirección
    const f = favs.get(codigo);
    const mio = f?.alias || claveIcono(f?.emoji) ? `<span class="p-mio">${iconoSitioSVG(f.emoji)}${esc(f.alias || '')}</span>` : '';
    const sub = [mio, `<span class="p-num">${esc(codigo)}</span>`].filter(Boolean).join('');
    const dir = info.direccion_completa ? `<p class="p-dir">${esc(info.direccion_completa)}</p>` : '';
    return { fb, html: backHead(`<div class="grow"><h2>${esc(info.nombre)}</h2><p class="p-sub">${sub}</p>${dir}${acc}</div>${fb.html}`) };
  }
  /* Una fila de botones iguales: Personalizar (o Guardar) · Cómo llegar · Avisar */
  function paintTools() {
    const box = $('#p-tools', el);
    if (!box) return;
    const f = favs.get(codigo);
    const bts = [
      f ? `<button class="p-bt" type="button" data-edit-fav="${esc(codigo)}">${ICON.edit}<span>Personalizar</span></button>`
        : `<button class="p-bt" type="button" id="p-guardar">${ICON.star}<span>Guardar</span></button>`,
      !settings.modoSencillo && info?.latitud ? `<button class="p-bt" type="button" id="p-ruta">${ICON.route}<span>Cómo llegar</span></button>` : '',
      `<button class="p-bt" type="button" id="p-avisar">${ARR_IC.campana}<span>Avisar</span></button>`,
    ].filter(Boolean);
    box.innerHTML = `<div class="p-bts" style="--n:${bts.length}">${bts.join('')}</div>`;
    $('#p-ruta', box)?.addEventListener('click', () => irARuta({ tipo: 'parada', nombre: info.nombre, pos: [info.latitud, info.longitud], codigo }));
    $('#p-guardar', box)?.addEventListener('click', () => $('[data-fav]', el)?.click());
    $('#p-avisar', box).onclick = () => elegirBusAviso();
  }
  /* «Avisar»: eliges uno de los autobuses que vienen (aviso de llegada o «me subo: avísame al bajar») */
  function elegirBusAviso() {
    const elegidas = lineasParada.get(codigo);
    const ts = elegidas.length ? filtrarLineas(ultimo?.tiempos, { lineas: elegidas }) : (ultimo?.tiempos || []);
    const grupos = groupArrivals(ts);
    if (!grupos.length) { toast('Ahora mismo no viene ningún autobús a esta parada.'); return; }
    openModal(`<h2>¿Qué autobús?</h2><p class="help">Elige el autobús y te digo las opciones de aviso.</p>
      <ul class="board">${grupos.map((g, n) => `<li class="arr tappable" data-n="${n}" role="button" tabindex="0">${badge(g.linea, g.color)}<div class="arr-dest"><b>${esc(g.destino || '')}</b></div><div class="arr-times">${minutesHTML(g.buses[0].tiempo_minutos, false, g.buses[0].mas30)}</div></li>`).join('')}</ul>
      <div class="actions"><button class="btn ghost" type="button" id="ab-x">Cancelar</button></div>`, (m, close) => {
      $('#ab-x', m).onclick = close;
      m.querySelectorAll('[data-n]').forEach((li) => { li.onclick = () => {
        const g = grupos[Number(li.dataset.n)];
        close();
        // Mismo aviso que al tocar el autobús en la lista de tiempos
        const fake = document.createElement('div');
        fake.dataset.av = JSON.stringify([codigo, g.linea, g.destino, g.buses[0].tiempo_minutos, safeColor(g.color, '#555555')]);
        document.body.appendChild(fake); fake.click(); fake.remove();
      }; });
    });
  }
  async function init() {
    try { await getParadas(); info = cache.paradaByCode.get(codigo) || await api(`/paradas/${encodeURIComponent(codigo)}`); } catch (e) {
      if (e.status === 404) { el.innerHTML = backHead() + emptyHTML(ICON.pin, `La parada ${esc(codigo)} no existe`, 'Comprueba el número que aparece en el poste de la parada.'); $('.back-btn', el).onclick = goBack; return; }
      info = { codigo, nombre: `Parada ${codigo}` };
    }
    if (dead) return;
    const h = headHTML();
    el.innerHTML = `<div class="stack">${h.html}<div id="p-tools"></div>
      <div id="p-sensor">${window.sensorBus?.bannerHTML?.(codigo) || ''}</div>
      <div id="p-avisos">${settings.avisosParada !== false ? (window.avisosTussam?.paradaBannerHTML?.(codigo) || '') : ''}</div>
      <article class="card p-llegadas"><section id="p-filtro" class="p-lin" aria-label="Ver solo una línea" hidden></section><div id="p-board">${esqueletoTiempos(4)}</div></article>
      <div id="p-horario"></div>
      <div><div class="map-wrap" id="p-mapwrap"><div class="map-box" id="p-map"></div>
          <button class="map-full-btn" type="button" id="p-full" aria-label="Ver el mapa en pantalla completa">${ICON.expand}</button></div>
        <div class="map-legend"><span><i class="lg-stop"></i>Esta parada</span><span><img class="lg-busimg" src="${busImg()}" alt="">Autobús que viene</span><span><i class="lg-path"></i>Camino que le queda</span><span id="p-lg-previo" hidden><i class="lg-path previo"></i>Aún acaba el otro sentido</span></div>
        <p class="small muted" id="p-map-note" style="margin:6px 2px 0"></p></div>
    </div>`;
    $('.back-btn', el).onclick = goBack;
    h.fb.bind(el);
    paintTools();
    active.rerender = () => { paintTools(); load(true); };
    $('#p-full', el).onclick = () => pantallaCompleta(!completo);
    // El mapa es lo que más le cuesta al móvil y queda debajo de los tiempos: se monta DESPUÉS de pedirlos y
    // pintarlos (o al cabo de 1,2 s si TUSSAM tarda), para que los minutos salgan cuanto antes.
    const montarMapa = async () => {
      if (dead || bm || !$('#p-map', el)) return;
      await cargarMapa();
      if (dead || bm || !$('#p-map', el)) return;
      bm = createMap($('#p-map', el), [info.latitud, info.longitud], 16);
      if (!bm) return;
      markers = new MarkerSet(bm);
      addStopDots(bm, (p) => { if (p.codigo !== codigo) location.hash = `parada-${p.codigo}`; });
      addRouteLayers(bm);
      marker(bm, [info.latitud, info.longitud], stopPinEl(), `<b>${esc(info.nombre)}</b>`);
      if (ultimo) pintar(ultimo, true);   // los autobuses de los tiempos que ya se tienen
    };
    if (!(info.latitud && info.longitud)) $('#p-map', el).parentElement.hidden = true;
    // Horario oficial de esta parada (se carga aparte; si la versión aún no lo trae, no sale nada)
    cargarHorarios().then((H) => { if (dead || !H) return; pintarHorario(); if (ultimo) pintar(ultimo, true); });
    Promise.all([api(`/paradas/${encodeURIComponent(codigo)}/lineas`), getLineas().catch(() => null)]).then(([nums]) => {
      if (dead) return;
      nums = [...nums].sort(ordenLineas);
      setHTML($('#p-avisos', el), settings.avisosParada !== false ? (window.avisosTussam?.paradaBannerHTML?.(codigo, nums) || '') : '');
      setHTML($('#p-sensor', el), window.sensorBus?.bannerHTML?.(codigo) || '');
      lineasAqui = nums.map((n) => lineaFor(n)?.numero || String(n));
      pintarFiltro();
      // En segundo plano se piden a TUSSAM las paradas actuales de esas líneas; si algo cambia (desvíos), se pone al día
      window.BusSevBackend?.refrescarLineasDeParada?.(codigo)?.then(() => api(`/paradas/${encodeURIComponent(codigo)}/lineas`)).then((n2) => {
        if (dead || !Array.isArray(n2)) return;
        const nuevas = [...n2].sort(ordenLineas).map((n) => lineaFor(n)?.numero || String(n));
        if (nuevas.join(',') === lineasAqui.join(',')) return;
        lineasAqui = nuevas;
        setHTML($('#p-avisos', el), settings.avisosParada !== false ? (window.avisosTussam?.paradaBannerHTML?.(codigo, nuevas) || '') : '');
        pintarFiltro();
      }).catch(() => null);
    }).catch(() => null);
    // Si se acaban de ver los tiempos de esta parada (p. ej. vienes de Favoritas), se enseñan al momento
    // mientras llegan los nuevos, en vez de un «Cargando…».
    const previo = tiemposGuardados(codigo, 120000);
    if (previo) { previo.__at = new Date(previo.cached_at); ultimo = previo; pintarFiltro(); pintar(previo); }
    const cargado = load();
    if (info.latitud && info.longitud) Promise.race([cargado, new Promise((ok) => setTimeout(ok, 1200))]).then(montarMapa);
    await cargado;
    stop = autoRefresh(() => load(true, EDAD_REFRESCO));
  }
  function pintarHorario() {
    const box = $('#p-horario', el);
    if (!box || box.querySelector('details[open]')) return;   // si lo estás leyendo, no se toca
    setHTML(box, horarioParadaHTML(codigo));
  }
  /* Chips para elegir qué líneas ver en esta parada */
  function pintarFiltro() {
    const box = $('#p-filtro', el);
    if (!box) return;
    const enTiempos = (ultimo?.tiempos || []).map((t) => lineaFor(t.linea)?.numero || String(t.linea));
    const todas = [...new Set([...enTiempos, ...lineasAqui])].sort(ordenLineas);
    if (!todas.length) { box.hidden = true; return; }
    const sel = new Set(lineasParada.get(codigo).map((n) => lineaFor(n)?.numero || String(n)));
    const et = etiquetaLinea;
    // Tocar una línea = ver solo esa en los tiempos. Para ver su recorrido, los números de abajo.
    const chips = todas.length > 1 ? `<div class="lf-chips${sel.size ? ' con-sel' : ''}"><button type="button" class="chip" data-lf="" aria-pressed="${!sel.size}">Todas</button>${todas.map((n) => {
      const c = safeColor(lineaFor(n)?.color, '#555555');
      return `<button type="button" class="chip lchip" data-lf="${esc(n)}" aria-pressed="${sel.has(n)}" style="--lc:${c};--lt:${textOn(c)}"><i></i>${esc(et(n))}</button>`;
    }).join('')}</div>` : '';
    if (!chips) { box.hidden = true; return; }
    setHTML(box, chips);
    box.hidden = false;
    box.querySelectorAll('[data-lf]').forEach((b) => { b.onclick = () => {
      const n = b.dataset.lf;
      if (!n) sel.clear(); else if (sel.has(n)) sel.delete(n); else sel.add(n);
      if (sel.size === todas.length) sel.clear();
      lineasParada.set(codigo, [...sel]);
      vibrar(15);
      pintarFiltro(); paintTools();
      if (ultimo) pintar(ultimo);
    }; });
  }
  async function pintar(d) {
    const status = d.upstream_status || 'ok';
    const elegidas = lineasParada.get(codigo);
    const todos = status === 'ok' ? conRecienLlegados(codigo, d.tiempos) : (d.tiempos || []);   // con TUSSAM caído no se inventa nada
    const tiempos = elegidas.length ? filtrarLineas(todos, { lineas: elegidas }) : todos;
    const otros = elegidas.length ? todos.filter((t) => !tiempos.includes(t)) : [];
    setHTML($('#p-board', el), `${boardHTML(tiempos, status, { codigo, elegidas, otros, detalle: true, campana: true })}
        <div class="meta-row" style="padding-top:10px;border-top:1px solid var(--line)">${status === 'ok' ? freshnessPill(d) : `<span class="pill stale">TUSSAM no responde${d.motivo ? `: ${esc(d.motivo)}` : ''}</span>`}<span>Actualizado <span class="p-hora"></span></span>${settings.voz ? `<button class="link-btn" type="button" data-speak="${esc(codigo)}">🔊 Escuchar</button>` : ''}</div>`);
      const hora = $('#p-board .p-hora', el); if (hora) hora.textContent = fmtClock(d.__at);
      if (bm) {
        const buses = await estimateBuses(codigo, tiempos);
        if (dead) return;
        await bm.ready;
        drawApproaching(bm, markers, buses);
        if (first && buses.length) { first = false; bm.fit([[info.latitud, info.longitud], ...paraEncuadrar(buses)], { padding: 50 }); }
        $('#p-lg-previo', el).hidden = !buses.some((b) => b.previo);
        $('#p-map-note', el).textContent = buses.length
          ? 'Cada autobús aparece donde está ahora, calculado con la distancia que da TUSSAM. Toca uno para ver cuánto le falta.'
          : 'Cuando haya autobuses en camino, verás aquí por dónde vienen.';
      }
  }
  async function load(quiet = false, maxEdad) {
    if (dead || !info) return;
    spin(true);
    try {
      const d = await api(`/paradas/${encodeURIComponent(codigo)}/tiempos`, { maxEdad });
      if (dead) return;
      await getLineas().catch(() => null);
      d.__at = new Date(d.stale ? d.cached_at : d.at || Date.now());
      ultimo = d;
      ultimosTiempos.set(codigo, d.tiempos || []); window.avisos?.actualizar(codigo, d.tiempos);
      if (!quiet && first && settings.voz && settings.vozAuto) hablar(textoParaVoz(favs.get(codigo)?.alias || info.nombre, filtrarLineas(d.tiempos, { lineas: lineasParada.get(codigo) })));
      pintarFiltro();
      if (window.BUSSEV_HORARIOS) pintarHorario();
      await pintar(d);
    } catch (e) {
      if (dead) return;
      // TUSSAM pide esperar: se reintenta solo en cuanto deje (sin que tengas que tocar nada)
      if (e.status === 429) { clearTimeout(reintento); reintento = setTimeout(() => { if (!dead) load(true); }, Math.max(4000, window.BusSevBackend.pausa + 500)); }
      if (!ultimo) $('#p-board', el).innerHTML = e.status === 429 ? cargandoHTML('TUSSAM va saturado', 'Lo intentamos de nuevo en unos segundos…') : `<div class="board-empty">${esc(e.message)}</div>`;
      else if (e.status !== 429) toast(textoError(e));
    } finally { spin(false); }
  }
  init();
  return {
    cleanup: () => { dead = true; clearTimeout(reintento); stop?.(); markers?.clear(); bm?.remove(); document.documentElement.classList.remove('con-mapa-completo'); },
    refresh: () => load(false, EDAD_BOTON),
    back: () => { if (completo) { pantallaCompleta(false); return true; } return false; },
  };
};

/* ---------- Cerca ---------- */
let cercaGuardada = null;   // lo último que se vio en Cerca (para no recalcular al volver)
views.cerca = (el) => {
  let pos = null, stop = null, loading = false, dead = false, bm = null, marcas = null, encuadrado = false;
  /* Minimapa: tú (punto azul) y las paradas con su número, el mismo que su tarjeta de abajo */
  async function pintarMapa(paradas) {
    if (!$('#c-map', el) || !pos) return;
    if (!bm) {
      await cargarMapa();
      if (dead || bm || !$('#c-map', el)) return;
      bm = createMap($('#c-map', el), pos, 16);
      if (!bm) return;
      marcas = new MarkerSet(bm);
      encuadrado = false;
    }
    marcas.clear();
    marcas.add(pos, meEl());
    const pts = [pos];
    paradas.forEach((p, i) => {
      if (!(p.latitud && p.longitud)) return;
      const e = document.createElement('button');
      e.type = 'button'; e.className = 'cerca-pin'; e.textContent = String(i + 1);
      e.setAttribute('aria-label', `Parada ${p.codigo}, ${p.nombre}`);
      e.onclick = (ev) => { ev.stopPropagation(); location.hash = `parada-${p.codigo}`; };
      marcas.add([p.latitud, p.longitud], e);
      pts.push([p.latitud, p.longitud]);
    });
    if (!encuadrado) { bm.fit(pts, { padding: 36, maxZoom: 17 }); encuadrado = true; }
  }
  /* ¿Está encendida la ubicación del móvil? Se pregunta al sistema: la respuesta es instantánea */
  const ubicacionActiva = async () => {
    if (!window.Capacitor?.isPluginAvailable?.('TarjetaNfc')) return true;
    try { return (await window.Capacitor.nativePromise('TarjetaNfc', 'ubicacion', {})).activada !== false; } catch { return true; }
  };
  const avisoGeoOff = () => `<div class="geo-off"><span class="nfc-ic">${ICON.pin}</span><div><b>Ubicación apagada</b><small>Actívala para ver las paradas cercanas</small></div><button class="nfc-act" type="button" id="geo-on">Activar</button></div>`;
  const bindGeoOff = () => { $('#geo-on', el)?.addEventListener('click', () => window.Capacitor?.nativePromise('TarjetaNfc', 'ajustesUbicacion', {}).catch(() => toast('Abre los ajustes del móvil y enciende la ubicación.'))); };
  const intro = async () => {
    const on = await ubicacionActiva();
    if (dead) return;
    el.innerHTML = `<div class="stack">${on ? '' : avisoGeoOff()}${emptyHTML(ICON.pin, 'Paradas cerca de ti', 'Usa tu ubicación para ver las paradas más cercanas y cuánto le falta a cada autobús. Es opcional: también puedes buscar la parada arriba.', '<div class="btn-row" style="justify-content:center"><button class="btn" type="button" id="btn-geo">Usar mi ubicación</button><a class="btn ghost" href="#ruta">Cómo llegar</a></div>')}</div>`;
    $('#btn-geo', el).onclick = locate;
    bindGeoOff();
  };
  // Al volver de los ajustes del móvil, se comprueba otra vez sin tener que tocar nada
  const alVolver = async () => { if (dead || pos) return; if (await ubicacionActiva()) { if ($('#geo-on', el)) locate(); } };
  resumeHandlers.add(alVolver);
  async function locate() {
    if (!(await ubicacionActiva())) { if (!dead) { el.innerHTML = `<div class="stack">${avisoGeoOff()}${emptyHTML(ICON.pin, 'Paradas cerca de ti', 'Cuando enciendas la ubicación verás aquí las paradas más cercanas.', '<div class="btn-row" style="justify-content:center"><a class="btn ghost" href="#mapa">Ver el mapa</a><a class="btn ghost" href="#ruta">Cómo llegar</a></div>')}</div>`; bindGeoOff(); } return; }
    el.innerHTML = `<div class="stack view-anim">${cargandoHTML('Buscando paradas cerca de ti…', 'Un momento, localizando tu posición.')}</div>`;
    try { pos = await getPosition(); await load(); stop ??= autoRefresh(() => load(true, null, EDAD_REFRESCO)); } catch (err) {
      el.innerHTML = emptyHTML(ICON.pin, 'No sabemos dónde estás', esc(geoErrorText(err)), '<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center"><button class="btn" type="button" id="btn-geo">Reintentar</button><a class="btn ghost" href="#mapa">Ver el mapa</a></div>');
      $('#btn-geo', el).onclick = locate;
    }
  }
  async function load(quiet = false, guardado = null, maxEdad = undefined) {
    if (!pos || loading) return;
    loading = true; spin(true);
    try {
      const [lat, lon] = pos;
      const d = guardado || await api(`/cercanas?lat=${lat.toFixed(6)}&lon=${lon.toFixed(6)}&radio=600&max_paradas=6`, { maxEdad });
      if (!guardado) cercaGuardada = { pos, d, t: Date.now() };
      if (!d.paradas?.length) { el.innerHTML = emptyHTML(ICON.pin, 'No hay paradas a menos de 600 m', 'Prueba a buscar una parada por su nombre o número, o mira el mapa.', '<a class="btn" href="#mapa">Ver el mapa</a>'); return; }
      // La página se monta una vez (con el minimapa) y luego solo se cambian la lista y los puntos
      if (!$('#c-lista', el)) {
        el.innerHTML = `<div class="stack"><div class="page-head row-between"><div><h1>Cerca de ti</h1><p>Paradas a menos de 600 m.</p></div><a class="btn ghost sm" href="#ruta">${ICON.route}Cómo llegar</a></div>
          ${settings.modoSencillo ? '' : '<div class="map-wrap cerca-mapa"><div class="map-box" id="c-map"></div></div>'}
          <div id="c-lista" class="stack"></div><p class="updated" id="c-upd"></p></div>`;
        bm?.remove(); bm = null; marcas = null;
      }
      $('#c-lista', el).innerHTML = d.paradas.map((p, i) => stopCardHTML(p, { tiempos: p.tiempos || [], status: p.tiempos_status, distancia: p.distancia, orden: settings.modoSencillo ? 0 : i + 1 })).join('');
      $('#c-upd', el).textContent = `Actualizado a las ${fmtClock()} · ${refreshNote()}`;
      pintarMapa(d.paradas);
    } catch (e) {
      if (!quiet) { el.innerHTML = errorHTML(e, 'retry-cerca'); $('#retry-cerca', el).onclick = () => load(); } else toast(textoError(e));
    } finally { loading = false; spin(false); }
  }
  // Al volver de una parada (o de otra pestaña) poco después, se enseña lo de antes al momento en vez de
  // volver a buscar la posición; luego se actualizan los tiempos y, si te has movido, las paradas.
  if (cercaGuardada && Date.now() - cercaGuardada.t < 3 * 60_000) {
    pos = cercaGuardada.pos;
    load(false, cercaGuardada.d).then(() => {
      if (dead) return;
      stop ??= autoRefresh(() => load(true, null, EDAD_REFRESCO));
      load(true);
      getPosition().then((p) => { if (!dead && haversine(p, pos) > 40) { pos = p; load(true); } }).catch(() => {});
    });
  } else if (store.get('geoOk', false)) locate(); else intro();
  return { cleanup: () => { dead = true; stop?.(); resumeHandlers.delete(alVolver); marcas?.clear(); bm?.remove(); }, refresh: () => (pos ? load(false, null, EDAD_BOTON) : locate()) };
};

/* ---------- Ajustes ---------- */
/* Iconos de la app (deben coincidir con los «activity-alias» del AndroidManifest) */
const ICONOS_APP = [['Clasico', 'Clásico'], ['Noche', 'Noche'], ['Azulejo', 'Azulejo'], ['Feria', 'Feria'], ['SemanaSanta', 'Semana Santa'], ['Giralda', 'Giralda'], ['Verde', 'Verde'], ['Estaciones', 'Estaciones']];
/* «Estaciones»: la app pone sola el icono de la estación en curso (Primavera, Verano, Otono, Invierno son iconos
   internos de Android; en Ajustes solo se ve «Estaciones»). Al empezar otra estación avisa y lo cambia al abrir. */
const ESTACIONES = { Primavera: 'la primavera', Verano: 'el verano', Otono: 'el otoño', Invierno: 'el invierno' };
function estacionActual(d = new Date()) {
  const m = d.getMonth() + 1, dia = d.getDate(), md = m * 100 + dia;
  return md >= 1221 || md < 320 ? 'Invierno' : md < 621 ? 'Primavera' : md < 922 ? 'Verano' : 'Otono';
}
function proximaEstacion(d = new Date()) {   // fecha en que empieza la siguiente, a las 10:00
  const y = d.getFullYear(), ini = [[2, 20, 'Primavera'], [5, 21, 'Verano'], [8, 22, 'Otono'], [11, 21, 'Invierno']].map(([mm, dd, k]) => [new Date(y, mm, dd, 10, 0), k]);
  return ini.find(([f]) => f > d) || [new Date(y + 1, 2, 20, 10, 0), 'Primavera'];
}
async function revisarEstacion() {
  try {
    if (settings.iconoApp !== 'Estaciones' || !isNative() || !window.Capacitor?.isPluginAvailable?.('BusSevApariencia')) return;
    const e = estacionActual();
    const r = await window.Capacitor.nativePromise('BusSevApariencia', 'getIcono', {});
    if (r?.icono !== e) {
      await window.Capacitor.nativePromise('BusSevApariencia', 'setIcono', { icono: e });
      const antes = store.get('estacionIcono', null);
      store.set('estacionIcono', e);
      pintarLogo();
      if (antes && antes !== e) openModal(`<div class="ic-conf">${iconoAppSVG(e)}<h2>¡Ha empezado ${ESTACIONES[e]}!</h2>
        <p class="help">Tu icono de BusSev ya es el de ${ESTACIONES[e].replace(/^(la|el) /, '')}. Si ha desaparecido de la pantalla de inicio, búscala en el cajón de aplicaciones y arrástrala otra vez a su sitio.</p></div>
        <div class="actions"><button class="btn" type="button" id="est-ok">Vale</button></div>`, (m, close) => { $('#est-ok', m).onclick = close; });
    }
    // Aviso al empezar la siguiente estación (para que abras la app y se cambie el icono)
    const [cuando, k] = proximaEstacion();
    if (store.get('estacionAviso', '') !== cuando.toISOString() && window.Capacitor.isPluginAvailable('LocalNotifications')) {
      const perm = await window.Capacitor.nativePromise('LocalNotifications', 'checkPermissions').catch(() => ({}));
      if (perm.display === 'granted') {
        await window.Capacitor.nativePromise('LocalNotifications', 'schedule', { notifications: [{ id: 771001, title: `🌿 Empieza ${ESTACIONES[k]}`,
          body: `Abre BusSev y tu icono pasará a ser el de ${ESTACIONES[k].replace(/^(la|el) /, '')}.`, schedule: { at: cuando.toISOString(), allowWhileIdle: true }, smallIcon: 'ic_stat_bus', iconColor: '#2F8F4E' }] });
        store.set('estacionAviso', cuando.toISOString());
      }
    }
  } catch { /* si falla, se intenta la próxima vez */ }
}
// Las claves se mantienen (son los nombres de los archivos); los sonidos son los nuevos de scripts/sonidos_aviso.py
const SONIDOS_AVISO = [['sistema', 'El del móvil'], ['campana', 'Campanas'], ['bocina', 'Ding-dong'], ['suave', 'Marimba'], ['pitido', 'Estación'], ['vibrar', 'Solo vibrar']];
let iconoActual = settings.iconoApp || 'Clasico';
/* ICONOS_APP_ARTE:INICIO */
const ICONOS_APP_ARTE = {
  Clasico: '<path d="M0,0h108v108h-108z" fill="#D41C2B"/><path d="M-26,24a56,56 0 1 0 112,0a56,56 0 1 0 -112,0z" fill="#FFFFFF" fill-opacity="0.07"/><path d="M39,75h3a2,2 0 0 1 2,2v4a2,2 0 0 1 -2,2h-3a2,2 0 0 1 -2,-2v-4a2,2 0 0 1 2,-2zM66,75h3a2,2 0 0 1 2,2v4a2,2 0 0 1 -2,2h-3a2,2 0 0 1 -2,-2v-4a2,2 0 0 1 2,-2z" fill="#FFFFFF"/><path d="M41,27h26a8,8 0 0 1 8,8v34a8,8 0 0 1 -8,8h-26a8,8 0 0 1 -8,-8v-34a8,8 0 0 1 8,-8z" fill="#FFFFFF"/><path d="M41,37h26a3.5,3.5 0 0 1 3.5,3.5v11a3.5,3.5 0 0 1 -3.5,3.5h-26a3.5,3.5 0 0 1 -3.5,-3.5v-11a3.5,3.5 0 0 1 3.5,-3.5z" fill="#D41C2B"/><path d="M38.9,66a3.6,3.6 0 1 0 7.2,0a3.6,3.6 0 1 0 -7.2,0zM61.9,66a3.6,3.6 0 1 0 7.2,0a3.6,3.6 0 1 0 -7.2,0z" fill="#F2A20C"/>',
  Noche: '<path d="M0,0h108v108h-108z" fill="#0B1533"/><path d="M-16,120a70,70 0 1 0 140,0a70,70 0 1 0 -140,0z" fill="#1E3A8A" fill-opacity="0.55"/><path d="M6,120a48,48 0 1 0 96,0a48,48 0 1 0 -96,0z" fill="#2B4CB0" fill-opacity="0.35"/><path d="M30,29.6L30.67,31.33L32.4,32L30.67,32.67L30,34.4L29.33,32.67L27.6,32L29.33,31.33z" fill="#FFFFFF" fill-opacity="0.9"/><path d="M42,24.5L42.42,25.58L43.5,26L42.42,26.42L42,27.5L41.58,26.42L40.5,26L41.58,25.58z" fill="#FFFFFF" fill-opacity="0.9"/><path d="M80,48.4L80.45,49.55L81.6,50L80.45,50.45L80,51.6L79.55,50.45L78.4,50L79.55,49.55z" fill="#FFFFFF" fill-opacity="0.9"/><path d="M27,50.7L27.36,51.64L28.3,52L27.36,52.36L27,53.3L26.64,52.36L25.7,52L26.64,51.64z" fill="#FFFFFF" fill-opacity="0.9"/><path d="M80,70.6L80.39,71.61L81.4,72L80.39,72.39L80,73.4L79.61,72.39L78.6,72L79.61,71.61z" fill="#FFFFFF" fill-opacity="0.9"/><path d="M30,72.3L30.48,73.52L31.7,74L30.48,74.48L30,75.7L29.52,74.48L28.3,74L29.52,73.52z" fill="#FFFFFF" fill-opacity="0.9"/><path d="M66.5,33a7.5,7.5 0 1 0 15,0a7.5,7.5 0 1 0 -15,0z" fill="#FDE68A"/><path d="M71.4,30a6.6,6.6 0 1 0 13.2,0a6.6,6.6 0 1 0 -13.2,0z" fill="#0B1533"/><path d="M42.3,74.38h2.34a1.56,1.56 0 0 1 1.56,1.56v3.12a1.56,1.56 0 0 1 -1.56,1.56h-2.34a1.56,1.56 0 0 1 -1.56,-1.56v-3.12a1.56,1.56 0 0 1 1.56,-1.56zM63.36,74.38h2.34a1.56,1.56 0 0 1 1.56,1.56v3.12a1.56,1.56 0 0 1 -1.56,1.56h-2.34a1.56,1.56 0 0 1 -1.56,-1.56v-3.12a1.56,1.56 0 0 1 1.56,-1.56z" fill="#FACC15"/><path d="M43.86,36.94h20.28a6.24,6.24 0 0 1 6.24,6.24v26.52a6.24,6.24 0 0 1 -6.24,6.24h-20.28a6.24,6.24 0 0 1 -6.24,-6.24v-26.52a6.24,6.24 0 0 1 6.24,-6.24z" fill="#FACC15"/><path d="M43.86,44.74h20.28a2.73,2.73 0 0 1 2.73,2.73v8.58a2.73,2.73 0 0 1 -2.73,2.73h-20.28a2.73,2.73 0 0 1 -2.73,-2.73v-8.58a2.73,2.73 0 0 1 2.73,-2.73z" fill="#1E2A55"/><path d="M42.22,67.36a2.81,2.81 0 1 0 5.62,0a2.81,2.81 0 1 0 -5.62,0zM60.16,67.36a2.81,2.81 0 1 0 5.62,0a2.81,2.81 0 1 0 -5.62,0z" fill="#FFF7D6"/><path d="M45.42,39.67h17.16a1.56,1.56 0 0 1 1.56,1.56v0a1.56,1.56 0 0 1 -1.56,1.56h-17.16a1.56,1.56 0 0 1 -1.56,-1.56v-0a1.56,1.56 0 0 1 1.56,-1.56z" fill="#FFFFFF"/><path d="M46.3,51a1.2,1.2 0 1 0 2.4,0a1.2,1.2 0 1 0 -2.4,0zM51.3,51a1.2,1.2 0 1 0 2.4,0a1.2,1.2 0 1 0 -2.4,0zM56.3,51a1.2,1.2 0 1 0 2.4,0a1.2,1.2 0 1 0 -2.4,0zM61.3,51a1.2,1.2 0 1 0 2.4,0a1.2,1.2 0 1 0 -2.4,0z" fill="#FDE68A" fill-opacity="0.9"/>',
  Azulejo: '<path d="M0,0h108v108h-108z" fill="#F6EFDC"/><path d="M0,-9c3.78,4.05 3.78,6.75 0,9c-3.78,-2.25 -3.78,-4.95 0,-9zM0,9c3.78,-4.05 3.78,-6.75 0,-9c-3.78,2.25 -3.78,4.95 0,9zM-9,0c4.05,-3.78 6.75,-3.78 9,0c-2.25,3.78 -4.95,3.78 -9,0zM9,0c-4.05,-3.78 -6.75,-3.78 -9,0c2.25,3.78 4.95,3.78 9,0zM0,18c3.78,4.05 3.78,6.75 0,9c-3.78,-2.25 -3.78,-4.95 0,-9zM0,36c3.78,-4.05 3.78,-6.75 0,-9c-3.78,2.25 -3.78,4.95 0,9zM-9,27c4.05,-3.78 6.75,-3.78 9,0c-2.25,3.78 -4.95,3.78 -9,0zM9,27c-4.05,-3.78 -6.75,-3.78 -9,0c2.25,3.78 4.95,3.78 9,0zM0,45c3.78,4.05 3.78,6.75 0,9c-3.78,-2.25 -3.78,-4.95 0,-9zM0,63c3.78,-4.05 3.78,-6.75 0,-9c-3.78,2.25 -3.78,4.95 0,9zM-9,54c4.05,-3.78 6.75,-3.78 9,0c-2.25,3.78 -4.95,3.78 -9,0zM9,54c-4.05,-3.78 -6.75,-3.78 -9,0c2.25,3.78 4.95,3.78 9,0zM0,72c3.78,4.05 3.78,6.75 0,9c-3.78,-2.25 -3.78,-4.95 0,-9zM0,90c3.78,-4.05 3.78,-6.75 0,-9c-3.78,2.25 -3.78,4.95 0,9zM-9,81c4.05,-3.78 6.75,-3.78 9,0c-2.25,3.78 -4.95,3.78 -9,0zM9,81c-4.05,-3.78 -6.75,-3.78 -9,0c2.25,3.78 4.95,3.78 9,0zM0,99c3.78,4.05 3.78,6.75 0,9c-3.78,-2.25 -3.78,-4.95 0,-9zM0,117c3.78,-4.05 3.78,-6.75 0,-9c-3.78,2.25 -3.78,4.95 0,9zM-9,108c4.05,-3.78 6.75,-3.78 9,0c-2.25,3.78 -4.95,3.78 -9,0zM9,108c-4.05,-3.78 -6.75,-3.78 -9,0c2.25,3.78 4.95,3.78 9,0zM27,-9c3.78,4.05 3.78,6.75 0,9c-3.78,-2.25 -3.78,-4.95 0,-9zM27,9c3.78,-4.05 3.78,-6.75 0,-9c-3.78,2.25 -3.78,4.95 0,9zM18,0c4.05,-3.78 6.75,-3.78 9,0c-2.25,3.78 -4.95,3.78 -9,0zM36,0c-4.05,-3.78 -6.75,-3.78 -9,0c2.25,3.78 4.95,3.78 9,0zM27,18c3.78,4.05 3.78,6.75 0,9c-3.78,-2.25 -3.78,-4.95 0,-9zM27,36c3.78,-4.05 3.78,-6.75 0,-9c-3.78,2.25 -3.78,4.95 0,9zM18,27c4.05,-3.78 6.75,-3.78 9,0c-2.25,3.78 -4.95,3.78 -9,0zM36,27c-4.05,-3.78 -6.75,-3.78 -9,0c2.25,3.78 4.95,3.78 9,0zM27,45c3.78,4.05 3.78,6.75 0,9c-3.78,-2.25 -3.78,-4.95 0,-9zM27,63c3.78,-4.05 3.78,-6.75 0,-9c-3.78,2.25 -3.78,4.95 0,9zM18,54c4.05,-3.78 6.75,-3.78 9,0c-2.25,3.78 -4.95,3.78 -9,0zM36,54c-4.05,-3.78 -6.75,-3.78 -9,0c2.25,3.78 4.95,3.78 9,0zM27,72c3.78,4.05 3.78,6.75 0,9c-3.78,-2.25 -3.78,-4.95 0,-9zM27,90c3.78,-4.05 3.78,-6.75 0,-9c-3.78,2.25 -3.78,4.95 0,9zM18,81c4.05,-3.78 6.75,-3.78 9,0c-2.25,3.78 -4.95,3.78 -9,0zM36,81c-4.05,-3.78 -6.75,-3.78 -9,0c2.25,3.78 4.95,3.78 9,0zM27,99c3.78,4.05 3.78,6.75 0,9c-3.78,-2.25 -3.78,-4.95 0,-9zM27,117c3.78,-4.05 3.78,-6.75 0,-9c-3.78,2.25 -3.78,4.95 0,9zM18,108c4.05,-3.78 6.75,-3.78 9,0c-2.25,3.78 -4.95,3.78 -9,0zM36,108c-4.05,-3.78 -6.75,-3.78 -9,0c2.25,3.78 4.95,3.78 9,0zM54,-9c3.78,4.05 3.78,6.75 0,9c-3.78,-2.25 -3.78,-4.95 0,-9zM54,9c3.78,-4.05 3.78,-6.75 0,-9c-3.78,2.25 -3.78,4.95 0,9zM45,0c4.05,-3.78 6.75,-3.78 9,0c-2.25,3.78 -4.95,3.78 -9,0zM63,0c-4.05,-3.78 -6.75,-3.78 -9,0c2.25,3.78 4.95,3.78 9,0zM54,18c3.78,4.05 3.78,6.75 0,9c-3.78,-2.25 -3.78,-4.95 0,-9zM54,36c3.78,-4.05 3.78,-6.75 0,-9c-3.78,2.25 -3.78,4.95 0,9zM45,27c4.05,-3.78 6.75,-3.78 9,0c-2.25,3.78 -4.95,3.78 -9,0zM63,27c-4.05,-3.78 -6.75,-3.78 -9,0c2.25,3.78 4.95,3.78 9,0zM54,45c3.78,4.05 3.78,6.75 0,9c-3.78,-2.25 -3.78,-4.95 0,-9zM54,63c3.78,-4.05 3.78,-6.75 0,-9c-3.78,2.25 -3.78,4.95 0,9zM45,54c4.05,-3.78 6.75,-3.78 9,0c-2.25,3.78 -4.95,3.78 -9,0zM63,54c-4.05,-3.78 -6.75,-3.78 -9,0c2.25,3.78 4.95,3.78 9,0zM54,72c3.78,4.05 3.78,6.75 0,9c-3.78,-2.25 -3.78,-4.95 0,-9zM54,90c3.78,-4.05 3.78,-6.75 0,-9c-3.78,2.25 -3.78,4.95 0,9zM45,81c4.05,-3.78 6.75,-3.78 9,0c-2.25,3.78 -4.95,3.78 -9,0zM63,81c-4.05,-3.78 -6.75,-3.78 -9,0c2.25,3.78 4.95,3.78 9,0zM54,99c3.78,4.05 3.78,6.75 0,9c-3.78,-2.25 -3.78,-4.95 0,-9zM54,117c3.78,-4.05 3.78,-6.75 0,-9c-3.78,2.25 -3.78,4.95 0,9zM45,108c4.05,-3.78 6.75,-3.78 9,0c-2.25,3.78 -4.95,3.78 -9,0zM63,108c-4.05,-3.78 -6.75,-3.78 -9,0c2.25,3.78 4.95,3.78 9,0zM81,-9c3.78,4.05 3.78,6.75 0,9c-3.78,-2.25 -3.78,-4.95 0,-9zM81,9c3.78,-4.05 3.78,-6.75 0,-9c-3.78,2.25 -3.78,4.95 0,9zM72,0c4.05,-3.78 6.75,-3.78 9,0c-2.25,3.78 -4.95,3.78 -9,0zM90,0c-4.05,-3.78 -6.75,-3.78 -9,0c2.25,3.78 4.95,3.78 9,0zM81,18c3.78,4.05 3.78,6.75 0,9c-3.78,-2.25 -3.78,-4.95 0,-9zM81,36c3.78,-4.05 3.78,-6.75 0,-9c-3.78,2.25 -3.78,4.95 0,9zM72,27c4.05,-3.78 6.75,-3.78 9,0c-2.25,3.78 -4.95,3.78 -9,0zM90,27c-4.05,-3.78 -6.75,-3.78 -9,0c2.25,3.78 4.95,3.78 9,0zM81,45c3.78,4.05 3.78,6.75 0,9c-3.78,-2.25 -3.78,-4.95 0,-9zM81,63c3.78,-4.05 3.78,-6.75 0,-9c-3.78,2.25 -3.78,4.95 0,9zM72,54c4.05,-3.78 6.75,-3.78 9,0c-2.25,3.78 -4.95,3.78 -9,0zM90,54c-4.05,-3.78 -6.75,-3.78 -9,0c2.25,3.78 4.95,3.78 9,0zM81,72c3.78,4.05 3.78,6.75 0,9c-3.78,-2.25 -3.78,-4.95 0,-9zM81,90c3.78,-4.05 3.78,-6.75 0,-9c-3.78,2.25 -3.78,4.95 0,9zM72,81c4.05,-3.78 6.75,-3.78 9,0c-2.25,3.78 -4.95,3.78 -9,0zM90,81c-4.05,-3.78 -6.75,-3.78 -9,0c2.25,3.78 4.95,3.78 9,0zM81,99c3.78,4.05 3.78,6.75 0,9c-3.78,-2.25 -3.78,-4.95 0,-9zM81,117c3.78,-4.05 3.78,-6.75 0,-9c-3.78,2.25 -3.78,4.95 0,9zM72,108c4.05,-3.78 6.75,-3.78 9,0c-2.25,3.78 -4.95,3.78 -9,0zM90,108c-4.05,-3.78 -6.75,-3.78 -9,0c2.25,3.78 4.95,3.78 9,0zM108,-9c3.78,4.05 3.78,6.75 0,9c-3.78,-2.25 -3.78,-4.95 0,-9zM108,9c3.78,-4.05 3.78,-6.75 0,-9c-3.78,2.25 -3.78,4.95 0,9zM99,0c4.05,-3.78 6.75,-3.78 9,0c-2.25,3.78 -4.95,3.78 -9,0zM117,0c-4.05,-3.78 -6.75,-3.78 -9,0c2.25,3.78 4.95,3.78 9,0zM108,18c3.78,4.05 3.78,6.75 0,9c-3.78,-2.25 -3.78,-4.95 0,-9zM108,36c3.78,-4.05 3.78,-6.75 0,-9c-3.78,2.25 -3.78,4.95 0,9zM99,27c4.05,-3.78 6.75,-3.78 9,0c-2.25,3.78 -4.95,3.78 -9,0zM117,27c-4.05,-3.78 -6.75,-3.78 -9,0c2.25,3.78 4.95,3.78 9,0zM108,45c3.78,4.05 3.78,6.75 0,9c-3.78,-2.25 -3.78,-4.95 0,-9zM108,63c3.78,-4.05 3.78,-6.75 0,-9c-3.78,2.25 -3.78,4.95 0,9zM99,54c4.05,-3.78 6.75,-3.78 9,0c-2.25,3.78 -4.95,3.78 -9,0zM117,54c-4.05,-3.78 -6.75,-3.78 -9,0c2.25,3.78 4.95,3.78 9,0zM108,72c3.78,4.05 3.78,6.75 0,9c-3.78,-2.25 -3.78,-4.95 0,-9zM108,90c3.78,-4.05 3.78,-6.75 0,-9c-3.78,2.25 -3.78,4.95 0,9zM99,81c4.05,-3.78 6.75,-3.78 9,0c-2.25,3.78 -4.95,3.78 -9,0zM117,81c-4.05,-3.78 -6.75,-3.78 -9,0c2.25,3.78 4.95,3.78 9,0zM108,99c3.78,4.05 3.78,6.75 0,9c-3.78,-2.25 -3.78,-4.95 0,-9zM108,117c3.78,-4.05 3.78,-6.75 0,-9c-3.78,2.25 -3.78,4.95 0,9zM99,108c4.05,-3.78 6.75,-3.78 9,0c-2.25,3.78 -4.95,3.78 -9,0zM117,108c-4.05,-3.78 -6.75,-3.78 -9,0c2.25,3.78 4.95,3.78 9,0z" fill="#1D4F9C"/><path d="M-2.4,0a2.4,2.4 0 1 0 4.8,0a2.4,2.4 0 1 0 -4.8,0zM-2.4,27a2.4,2.4 0 1 0 4.8,0a2.4,2.4 0 1 0 -4.8,0zM-2.4,54a2.4,2.4 0 1 0 4.8,0a2.4,2.4 0 1 0 -4.8,0zM-2.4,81a2.4,2.4 0 1 0 4.8,0a2.4,2.4 0 1 0 -4.8,0zM-2.4,108a2.4,2.4 0 1 0 4.8,0a2.4,2.4 0 1 0 -4.8,0zM24.6,0a2.4,2.4 0 1 0 4.8,0a2.4,2.4 0 1 0 -4.8,0zM24.6,27a2.4,2.4 0 1 0 4.8,0a2.4,2.4 0 1 0 -4.8,0zM24.6,54a2.4,2.4 0 1 0 4.8,0a2.4,2.4 0 1 0 -4.8,0zM24.6,81a2.4,2.4 0 1 0 4.8,0a2.4,2.4 0 1 0 -4.8,0zM24.6,108a2.4,2.4 0 1 0 4.8,0a2.4,2.4 0 1 0 -4.8,0zM51.6,0a2.4,2.4 0 1 0 4.8,0a2.4,2.4 0 1 0 -4.8,0zM51.6,27a2.4,2.4 0 1 0 4.8,0a2.4,2.4 0 1 0 -4.8,0zM51.6,54a2.4,2.4 0 1 0 4.8,0a2.4,2.4 0 1 0 -4.8,0zM51.6,81a2.4,2.4 0 1 0 4.8,0a2.4,2.4 0 1 0 -4.8,0zM51.6,108a2.4,2.4 0 1 0 4.8,0a2.4,2.4 0 1 0 -4.8,0zM78.6,0a2.4,2.4 0 1 0 4.8,0a2.4,2.4 0 1 0 -4.8,0zM78.6,27a2.4,2.4 0 1 0 4.8,0a2.4,2.4 0 1 0 -4.8,0zM78.6,54a2.4,2.4 0 1 0 4.8,0a2.4,2.4 0 1 0 -4.8,0zM78.6,81a2.4,2.4 0 1 0 4.8,0a2.4,2.4 0 1 0 -4.8,0zM78.6,108a2.4,2.4 0 1 0 4.8,0a2.4,2.4 0 1 0 -4.8,0zM105.6,0a2.4,2.4 0 1 0 4.8,0a2.4,2.4 0 1 0 -4.8,0zM105.6,27a2.4,2.4 0 1 0 4.8,0a2.4,2.4 0 1 0 -4.8,0zM105.6,54a2.4,2.4 0 1 0 4.8,0a2.4,2.4 0 1 0 -4.8,0zM105.6,81a2.4,2.4 0 1 0 4.8,0a2.4,2.4 0 1 0 -4.8,0zM105.6,108a2.4,2.4 0 1 0 4.8,0a2.4,2.4 0 1 0 -4.8,0z" fill="#E8A317"/><path d="M11.9,13.5a1.6,1.6 0 1 0 3.2,0a1.6,1.6 0 1 0 -3.2,0zM11.9,40.5a1.6,1.6 0 1 0 3.2,0a1.6,1.6 0 1 0 -3.2,0zM11.9,67.5a1.6,1.6 0 1 0 3.2,0a1.6,1.6 0 1 0 -3.2,0zM11.9,94.5a1.6,1.6 0 1 0 3.2,0a1.6,1.6 0 1 0 -3.2,0zM11.9,121.5a1.6,1.6 0 1 0 3.2,0a1.6,1.6 0 1 0 -3.2,0zM38.9,13.5a1.6,1.6 0 1 0 3.2,0a1.6,1.6 0 1 0 -3.2,0zM38.9,40.5a1.6,1.6 0 1 0 3.2,0a1.6,1.6 0 1 0 -3.2,0zM38.9,67.5a1.6,1.6 0 1 0 3.2,0a1.6,1.6 0 1 0 -3.2,0zM38.9,94.5a1.6,1.6 0 1 0 3.2,0a1.6,1.6 0 1 0 -3.2,0zM38.9,121.5a1.6,1.6 0 1 0 3.2,0a1.6,1.6 0 1 0 -3.2,0zM65.9,13.5a1.6,1.6 0 1 0 3.2,0a1.6,1.6 0 1 0 -3.2,0zM65.9,40.5a1.6,1.6 0 1 0 3.2,0a1.6,1.6 0 1 0 -3.2,0zM65.9,67.5a1.6,1.6 0 1 0 3.2,0a1.6,1.6 0 1 0 -3.2,0zM65.9,94.5a1.6,1.6 0 1 0 3.2,0a1.6,1.6 0 1 0 -3.2,0zM65.9,121.5a1.6,1.6 0 1 0 3.2,0a1.6,1.6 0 1 0 -3.2,0zM92.9,13.5a1.6,1.6 0 1 0 3.2,0a1.6,1.6 0 1 0 -3.2,0zM92.9,40.5a1.6,1.6 0 1 0 3.2,0a1.6,1.6 0 1 0 -3.2,0zM92.9,67.5a1.6,1.6 0 1 0 3.2,0a1.6,1.6 0 1 0 -3.2,0zM92.9,94.5a1.6,1.6 0 1 0 3.2,0a1.6,1.6 0 1 0 -3.2,0zM92.9,121.5a1.6,1.6 0 1 0 3.2,0a1.6,1.6 0 1 0 -3.2,0zM119.9,13.5a1.6,1.6 0 1 0 3.2,0a1.6,1.6 0 1 0 -3.2,0zM119.9,40.5a1.6,1.6 0 1 0 3.2,0a1.6,1.6 0 1 0 -3.2,0zM119.9,67.5a1.6,1.6 0 1 0 3.2,0a1.6,1.6 0 1 0 -3.2,0zM119.9,94.5a1.6,1.6 0 1 0 3.2,0a1.6,1.6 0 1 0 -3.2,0zM119.9,121.5a1.6,1.6 0 1 0 3.2,0a1.6,1.6 0 1 0 -3.2,0z" fill="#2F8F5B"/><path d="M26,54a28,28 0 1 0 56,0a28,28 0 1 0 -56,0zM28.6,54a25.4,25.4 0 1 1 50.8,0a25.4,25.4 0 1 1 -50.8,0z" fill="#E8A317"/><path d="M28.6,54a25.4,25.4 0 1 0 50.8,0a25.4,25.4 0 1 0 -50.8,0z" fill="#1D4F9C"/><path d="M44.1,68.86h1.98a1.32,1.32 0 0 1 1.32,1.32v2.64a1.32,1.32 0 0 1 -1.32,1.32h-1.98a1.32,1.32 0 0 1 -1.32,-1.32v-2.64a1.32,1.32 0 0 1 1.32,-1.32zM61.92,68.86h1.98a1.32,1.32 0 0 1 1.32,1.32v2.64a1.32,1.32 0 0 1 -1.32,1.32h-1.98a1.32,1.32 0 0 1 -1.32,-1.32v-2.64a1.32,1.32 0 0 1 1.32,-1.32z" fill="#FFFFFF"/><path d="M45.42,37.18h17.16a5.28,5.28 0 0 1 5.28,5.28v22.44a5.28,5.28 0 0 1 -5.28,5.28h-17.16a5.28,5.28 0 0 1 -5.28,-5.28v-22.44a5.28,5.28 0 0 1 5.28,-5.28z" fill="#FFFFFF"/><path d="M45.42,43.78h17.16a2.31,2.31 0 0 1 2.31,2.31v7.26a2.31,2.31 0 0 1 -2.31,2.31h-17.16a2.31,2.31 0 0 1 -2.31,-2.31v-7.26a2.31,2.31 0 0 1 2.31,-2.31z" fill="#1D4F9C"/><path d="M44.03,62.92a2.38,2.38 0 1 0 4.75,0a2.38,2.38 0 1 0 -4.75,0zM59.21,62.92a2.38,2.38 0 1 0 4.75,0a2.38,2.38 0 1 0 -4.75,0z" fill="#E8A317"/>',
  Feria: '<path d="M0,0h108v108h-108z" fill="#D0142F"/><path d="M0,34a40,40 0 1 0 80,0a40,40 0 1 0 -80,0z" fill="#E2263F"/><path d="M24.8,31a5.2,5.2 0 1 0 10.4,0a5.2,5.2 0 1 0 -10.4,0zM74.8,37a4.2,4.2 0 1 0 8.4,0a4.2,4.2 0 1 0 -8.4,0zM23.4,60a3.6,3.6 0 1 0 7.2,0a3.6,3.6 0 1 0 -7.2,0zM77.8,66a5.2,5.2 0 1 0 10.4,0a5.2,5.2 0 1 0 -10.4,0zM35,83a4,4 0 1 0 8,0a4,4 0 1 0 -8,0zM66.8,84a3.2,3.2 0 1 0 6.4,0a3.2,3.2 0 1 0 -6.4,0zM54.4,23.5a2.6,2.6 0 1 0 5.2,0a2.6,2.6 0 1 0 -5.2,0zM21.8,44a2.2,2.2 0 1 0 4.4,0a2.2,2.2 0 1 0 -4.4,0zM85.8,50a2.2,2.2 0 1 0 4.4,0a2.2,2.2 0 1 0 -4.4,0zM52.8,88a2.2,2.2 0 1 0 4.4,0a2.2,2.2 0 1 0 -4.4,0z" fill="#FFFFFF"/><path d="M43.2,70.12h2.16a1.44,1.44 0 0 1 1.44,1.44v2.88a1.44,1.44 0 0 1 -1.44,1.44h-2.16a1.44,1.44 0 0 1 -1.44,-1.44v-2.88a1.44,1.44 0 0 1 1.44,-1.44zM62.64,70.12h2.16a1.44,1.44 0 0 1 1.44,1.44v2.88a1.44,1.44 0 0 1 -1.44,1.44h-2.16a1.44,1.44 0 0 1 -1.44,-1.44v-2.88a1.44,1.44 0 0 1 1.44,-1.44z" fill="#FFFFFF"/><path d="M44.64,35.56h18.72a5.76,5.76 0 0 1 5.76,5.76v24.48a5.76,5.76 0 0 1 -5.76,5.76h-18.72a5.76,5.76 0 0 1 -5.76,-5.76v-24.48a5.76,5.76 0 0 1 5.76,-5.76z" fill="#FFFFFF"/><path d="M44.64,42.76h18.72a2.52,2.52 0 0 1 2.52,2.52v7.92a2.52,2.52 0 0 1 -2.52,2.52h-18.72a2.52,2.52 0 0 1 -2.52,-2.52v-7.92a2.52,2.52 0 0 1 2.52,-2.52z" fill="#D0142F"/><path d="M43.13,63.64a2.59,2.59 0 1 0 5.18,0a2.59,2.59 0 1 0 -5.18,0zM59.69,63.64a2.59,2.59 0 1 0 5.18,0a2.59,2.59 0 1 0 -5.18,0z" fill="#FFC93C"/>',
  SemanaSanta: '<path d="M0,0h108v108h-108z" fill="#3A1557"/><path d="M-16,30a70,70 0 1 0 140,0a70,70 0 1 0 -140,0z" fill="#5B2A86" fill-opacity="0.5"/><path d="M10,20a44,44 0 1 0 88,0a44,44 0 1 0 -88,0z" fill="#7A3BA8" fill-opacity="0.35"/><path d="M25,54a29,29 0 1 0 58,0a29,29 0 1 0 -58,0zM26.3,54a27.7,27.7 0 1 1 55.4,0a27.7,27.7 0 1 1 -55.4,0z" fill="#E8C46A" fill-opacity="0.9"/><path d="M28,54a26,26 0 1 0 52,0a26,26 0 1 0 -52,0zM28.7,54a25.3,25.3 0 1 1 50.6,0a25.3,25.3 0 1 1 -50.6,0z" fill="#E8C46A" fill-opacity="0.5"/><path d="M43.5,68.7h2.1a1.4,1.4 0 0 1 1.4,1.4v2.8a1.4,1.4 0 0 1 -1.4,1.4h-2.1a1.4,1.4 0 0 1 -1.4,-1.4v-2.8a1.4,1.4 0 0 1 1.4,-1.4zM62.4,68.7h2.1a1.4,1.4 0 0 1 1.4,1.4v2.8a1.4,1.4 0 0 1 -1.4,1.4h-2.1a1.4,1.4 0 0 1 -1.4,-1.4v-2.8a1.4,1.4 0 0 1 1.4,-1.4z" fill="#E8C46A"/><path d="M44.9,35.1h18.2a5.6,5.6 0 0 1 5.6,5.6v23.8a5.6,5.6 0 0 1 -5.6,5.6h-18.2a5.6,5.6 0 0 1 -5.6,-5.6v-23.8a5.6,5.6 0 0 1 5.6,-5.6z" fill="#E8C46A"/><path d="M44.9,42.1h18.2a2.45,2.45 0 0 1 2.45,2.45v7.7a2.45,2.45 0 0 1 -2.45,2.45h-18.2a2.45,2.45 0 0 1 -2.45,-2.45v-7.7a2.45,2.45 0 0 1 2.45,-2.45z" fill="#2E1145"/><path d="M43.43,62.4a2.52,2.52 0 1 0 5.04,0a2.52,2.52 0 1 0 -5.04,0zM59.53,62.4a2.52,2.52 0 1 0 5.04,0a2.52,2.52 0 1 0 -5.04,0z" fill="#FFF4D8"/>',
  Giralda: '<path d="M0,0h108v108h-108z" fill="#F28F3B"/><path d="M0,0h108v40h-108z" fill="#C2496A"/><path d="M0,36h108v14h-108z" fill="#D86A52"/><path d="M30,74a24,24 0 1 0 48,0a24,24 0 1 0 -48,0z" fill="#FFD17A"/><path d="M37,74a17,17 0 1 0 34,0a17,17 0 1 0 -34,0z" fill="#FFE7A8"/><path d="M0,86h108v22h-108z" fill="#5A2346"/><g transform="translate(54 59) scale(0.76) translate(-54 -54)"><path d="M46,46h16v44h-16zM47.5,34h13v13h-13zM49.5,25h9v10h-9zM51,19h6v7h-6zM51,19q3,-7 6,0zM53.3,10h1.4v6h-1.4zM44.5,45h19v2h-19zM46,33h16v1.6h-16zM48.5,24.2h11v1.4h-11z" fill="#3A1D3F"/><path d="M54.7,11l4,2.2l-4,1.4z" fill="#3A1D3F"/><path d="M49,37h2v5h-2zM53,37h2v5h-2zM57,37h2v5h-2zM51,28h2v4h-2zM55,28h2v4h-2z" fill="#FFCF7A" fill-opacity="0.9"/><path d="M50.5,56h2.4v6h-2.4zM55.1,56h2.4v6h-2.4zM50.5,70h2.4v6h-2.4zM55.1,70h2.4v6h-2.4z" fill="#FFCF7A" fill-opacity="0.5"/></g>',
  Verde: '<path d="M0,0h108v108h-108z" fill="#0B6E2F"/><path d="M-10,0h9l-40,108h-9z" fill="#FFFFFF" fill-opacity="0.07"/><path d="M16,0h9l-40,108h-9z" fill="#FFFFFF" fill-opacity="0.07"/><path d="M42,0h9l-40,108h-9z" fill="#FFFFFF" fill-opacity="0.07"/><path d="M68,0h9l-40,108h-9z" fill="#FFFFFF" fill-opacity="0.07"/><path d="M94,0h9l-40,108h-9z" fill="#FFFFFF" fill-opacity="0.07"/><path d="M120,0h9l-40,108h-9z" fill="#FFFFFF" fill-opacity="0.07"/><path d="M146,0h9l-40,108h-9z" fill="#FFFFFF" fill-opacity="0.07"/><path d="M27.5,54a26.5,26.5 0 1 0 53,0a26.5,26.5 0 1 0 -53,0z" fill="#0E8A3B"/><path d="M43.5,69.7h2.1a1.4,1.4 0 0 1 1.4,1.4v2.8a1.4,1.4 0 0 1 -1.4,1.4h-2.1a1.4,1.4 0 0 1 -1.4,-1.4v-2.8a1.4,1.4 0 0 1 1.4,-1.4zM62.4,69.7h2.1a1.4,1.4 0 0 1 1.4,1.4v2.8a1.4,1.4 0 0 1 -1.4,1.4h-2.1a1.4,1.4 0 0 1 -1.4,-1.4v-2.8a1.4,1.4 0 0 1 1.4,-1.4z" fill="#FFFFFF"/><path d="M44.9,36.1h18.2a5.6,5.6 0 0 1 5.6,5.6v23.8a5.6,5.6 0 0 1 -5.6,5.6h-18.2a5.6,5.6 0 0 1 -5.6,-5.6v-23.8a5.6,5.6 0 0 1 5.6,-5.6z" fill="#FFFFFF"/><path d="M44.9,43.1h18.2a2.45,2.45 0 0 1 2.45,2.45v7.7a2.45,2.45 0 0 1 -2.45,2.45h-18.2a2.45,2.45 0 0 1 -2.45,-2.45v-7.7a2.45,2.45 0 0 1 2.45,-2.45z" fill="#0B6E2F"/><path d="M43.43,63.4a2.52,2.52 0 1 0 5.04,0a2.52,2.52 0 1 0 -5.04,0zM59.53,63.4a2.52,2.52 0 1 0 5.04,0a2.52,2.52 0 1 0 -5.04,0z" fill="#FFD54A"/>',
  Primavera: '<path d="M0,0h108v108h-108z" fill="#5DB565"/><path d="M-16,0a70,70 0 1 0 140,0a70,70 0 1 0 -140,0z" fill="#8FD18A" fill-opacity="0.55"/><path d="M18.9,19.5a3.1,3.1 0 1 0 6.2,0a3.1,3.1 0 1 0 -6.2,0zM23.18,22.61a3.1,3.1 0 1 0 6.2,0a3.1,3.1 0 1 0 -6.2,0zM21.55,27.64a3.1,3.1 0 1 0 6.2,0a3.1,3.1 0 1 0 -6.2,0zM16.25,27.64a3.1,3.1 0 1 0 6.2,0a3.1,3.1 0 1 0 -6.2,0zM14.62,22.61a3.1,3.1 0 1 0 6.2,0a3.1,3.1 0 1 0 -6.2,0zM85.4,26.22a2.6,2.6 0 1 0 5.21,0a2.6,2.6 0 1 0 -5.21,0zM88.99,28.83a2.6,2.6 0 1 0 5.21,0a2.6,2.6 0 1 0 -5.21,0zM87.62,33.06a2.6,2.6 0 1 0 5.21,0a2.6,2.6 0 1 0 -5.21,0zM83.17,33.06a2.6,2.6 0 1 0 5.21,0a2.6,2.6 0 1 0 -5.21,0zM81.8,28.83a2.6,2.6 0 1 0 5.21,0a2.6,2.6 0 1 0 -5.21,0zM17.4,80.22a2.6,2.6 0 1 0 5.21,0a2.6,2.6 0 1 0 -5.21,0zM20.99,82.83a2.6,2.6 0 1 0 5.21,0a2.6,2.6 0 1 0 -5.21,0zM19.62,87.06a2.6,2.6 0 1 0 5.21,0a2.6,2.6 0 1 0 -5.21,0zM15.17,87.06a2.6,2.6 0 1 0 5.21,0a2.6,2.6 0 1 0 -5.21,0zM13.8,82.83a2.6,2.6 0 1 0 5.21,0a2.6,2.6 0 1 0 -5.21,0zM82.9,75.5a3.1,3.1 0 1 0 6.2,0a3.1,3.1 0 1 0 -6.2,0zM87.18,78.61a3.1,3.1 0 1 0 6.2,0a3.1,3.1 0 1 0 -6.2,0zM85.55,83.64a3.1,3.1 0 1 0 6.2,0a3.1,3.1 0 1 0 -6.2,0zM80.25,83.64a3.1,3.1 0 1 0 6.2,0a3.1,3.1 0 1 0 -6.2,0zM78.62,78.61a3.1,3.1 0 1 0 6.2,0a3.1,3.1 0 1 0 -6.2,0zM82.14,51.3a1.86,1.86 0 1 0 3.72,0a1.86,1.86 0 1 0 -3.72,0zM84.71,53.17a1.86,1.86 0 1 0 3.72,0a1.86,1.86 0 1 0 -3.72,0zM83.73,56.18a1.86,1.86 0 1 0 3.72,0a1.86,1.86 0 1 0 -3.72,0zM80.55,56.18a1.86,1.86 0 1 0 3.72,0a1.86,1.86 0 1 0 -3.72,0zM79.57,53.17a1.86,1.86 0 1 0 3.72,0a1.86,1.86 0 1 0 -3.72,0zM22.14,51.3a1.86,1.86 0 1 0 3.72,0a1.86,1.86 0 1 0 -3.72,0zM24.71,53.17a1.86,1.86 0 1 0 3.72,0a1.86,1.86 0 1 0 -3.72,0zM23.73,56.18a1.86,1.86 0 1 0 3.72,0a1.86,1.86 0 1 0 -3.72,0zM20.55,56.18a1.86,1.86 0 1 0 3.72,0a1.86,1.86 0 1 0 -3.72,0zM19.57,53.17a1.86,1.86 0 1 0 3.72,0a1.86,1.86 0 1 0 -3.72,0z" fill="#FFFFFF"/><path d="M77.89,16.94a2.11,2.11 0 1 0 4.22,0a2.11,2.11 0 1 0 -4.22,0zM80.8,19.05a2.11,2.11 0 1 0 4.22,0a2.11,2.11 0 1 0 -4.22,0zM79.69,22.48a2.11,2.11 0 1 0 4.22,0a2.11,2.11 0 1 0 -4.22,0zM76.09,22.48a2.11,2.11 0 1 0 4.22,0a2.11,2.11 0 1 0 -4.22,0zM74.98,19.05a2.11,2.11 0 1 0 4.22,0a2.11,2.11 0 1 0 -4.22,0zM28.02,89.12a1.98,1.98 0 1 0 3.97,0a1.98,1.98 0 1 0 -3.97,0zM30.76,91.11a1.98,1.98 0 1 0 3.97,0a1.98,1.98 0 1 0 -3.97,0zM29.71,94.33a1.98,1.98 0 1 0 3.97,0a1.98,1.98 0 1 0 -3.97,0zM26.32,94.33a1.98,1.98 0 1 0 3.97,0a1.98,1.98 0 1 0 -3.97,0zM25.28,91.11a1.98,1.98 0 1 0 3.97,0a1.98,1.98 0 1 0 -3.97,0zM54.39,87.66a1.61,1.61 0 1 0 3.22,0a1.61,1.61 0 1 0 -3.22,0zM56.61,89.28a1.61,1.61 0 1 0 3.22,0a1.61,1.61 0 1 0 -3.22,0zM55.76,91.89a1.61,1.61 0 1 0 3.22,0a1.61,1.61 0 1 0 -3.22,0zM53.01,91.89a1.61,1.61 0 1 0 3.22,0a1.61,1.61 0 1 0 -3.22,0zM52.16,89.28a1.61,1.61 0 1 0 3.22,0a1.61,1.61 0 1 0 -3.22,0z" fill="#FFD1E3"/><path d="M19.5,24a2.5,2.5 0 1 0 5,0a2.5,2.5 0 1 0 -5,0zM85.9,30a2.1,2.1 0 1 0 4.2,0a2.1,2.1 0 1 0 -4.2,0zM17.9,84a2.1,2.1 0 1 0 4.2,0a2.1,2.1 0 1 0 -4.2,0zM83.5,80a2.5,2.5 0 1 0 5,0a2.5,2.5 0 1 0 -5,0zM82.5,54a1.5,1.5 0 1 0 3,0a1.5,1.5 0 1 0 -3,0zM22.5,54a1.5,1.5 0 1 0 3,0a1.5,1.5 0 1 0 -3,0zM78.3,20a1.7,1.7 0 1 0 3.4,0a1.7,1.7 0 1 0 -3.4,0zM28.4,92a1.6,1.6 0 1 0 3.2,0a1.6,1.6 0 1 0 -3.2,0zM54.7,90a1.3,1.3 0 1 0 2.6,0a1.3,1.3 0 1 0 -2.6,0z" fill="#F2B21B"/><path d="M43.2,70.12h2.16a1.44,1.44 0 0 1 1.44,1.44v2.88a1.44,1.44 0 0 1 -1.44,1.44h-2.16a1.44,1.44 0 0 1 -1.44,-1.44v-2.88a1.44,1.44 0 0 1 1.44,-1.44zM62.64,70.12h2.16a1.44,1.44 0 0 1 1.44,1.44v2.88a1.44,1.44 0 0 1 -1.44,1.44h-2.16a1.44,1.44 0 0 1 -1.44,-1.44v-2.88a1.44,1.44 0 0 1 1.44,-1.44z" fill="#FFFFFF"/><path d="M44.64,35.56h18.72a5.76,5.76 0 0 1 5.76,5.76v24.48a5.76,5.76 0 0 1 -5.76,5.76h-18.72a5.76,5.76 0 0 1 -5.76,-5.76v-24.48a5.76,5.76 0 0 1 5.76,-5.76z" fill="#FFFFFF"/><path d="M44.64,42.76h18.72a2.52,2.52 0 0 1 2.52,2.52v7.92a2.52,2.52 0 0 1 -2.52,2.52h-18.72a2.52,2.52 0 0 1 -2.52,-2.52v-7.92a2.52,2.52 0 0 1 2.52,-2.52z" fill="#2F8F4E"/><path d="M43.13,63.64a2.59,2.59 0 1 0 5.18,0a2.59,2.59 0 1 0 -5.18,0zM59.69,63.64a2.59,2.59 0 1 0 5.18,0a2.59,2.59 0 1 0 -5.18,0z" fill="#F2B21B"/>',
  Verano: '<path d="M0,0h108v108h-108z" fill="#45BDE8"/><path d="M0,0h108v40h-108z" fill="#2FB0E3"/><path d="M0,70h108v38h-108z" fill="#1C8BC2"/><path d="M24,50a30,30 0 1 0 60,0a30,30 0 1 0 -60,0z" fill="#FFD23F"/><path d="M20,51.6L12,51.6L12,48.4L20,48.4zM23.76,34.39L16.83,30.39L18.43,27.61L25.36,31.61zM35.61,21.36L31.61,14.43L34.39,12.83L38.39,19.76zM52.4,16L52.4,8L55.6,8L55.6,16zM69.61,19.76L73.61,12.83L76.39,14.43L72.39,21.36zM82.64,31.61L89.57,27.61L91.17,30.39L84.24,34.39zM88,48.4L96,48.4L96,51.6L88,51.6z" fill="#FFD23F"/><path d="M0,70h108v2.4h-108z" fill="#FFFFFF" fill-opacity="0.55"/><path d="M43.2,70.12h2.16a1.44,1.44 0 0 1 1.44,1.44v2.88a1.44,1.44 0 0 1 -1.44,1.44h-2.16a1.44,1.44 0 0 1 -1.44,-1.44v-2.88a1.44,1.44 0 0 1 1.44,-1.44zM62.64,70.12h2.16a1.44,1.44 0 0 1 1.44,1.44v2.88a1.44,1.44 0 0 1 -1.44,1.44h-2.16a1.44,1.44 0 0 1 -1.44,-1.44v-2.88a1.44,1.44 0 0 1 1.44,-1.44z" fill="#FFFFFF"/><path d="M44.64,35.56h18.72a5.76,5.76 0 0 1 5.76,5.76v24.48a5.76,5.76 0 0 1 -5.76,5.76h-18.72a5.76,5.76 0 0 1 -5.76,-5.76v-24.48a5.76,5.76 0 0 1 5.76,-5.76z" fill="#FFFFFF"/><path d="M44.64,42.76h18.72a2.52,2.52 0 0 1 2.52,2.52v7.92a2.52,2.52 0 0 1 -2.52,2.52h-18.72a2.52,2.52 0 0 1 -2.52,-2.52v-7.92a2.52,2.52 0 0 1 2.52,-2.52z" fill="#E8792B"/><path d="M43.13,63.64a2.59,2.59 0 1 0 5.18,0a2.59,2.59 0 1 0 -5.18,0zM59.69,63.64a2.59,2.59 0 1 0 5.18,0a2.59,2.59 0 1 0 -5.18,0z" fill="#F2B21B"/>',
  Otono: '<path d="M0,0h108v108h-108z" fill="#E8692B"/><path d="M-30,20a60,60 0 1 0 120,0a60,60 0 1 0 -120,0z" fill="#F4A340" fill-opacity="0.6"/><path d="M27.59,16.13L28.4,23.13L35.03,23.31L29.92,28.15L32.43,33.54L25.52,31.02L22.38,36.59L21.49,32.91L18.44,35.15L19.6,28.87L12.7,26.36L18.08,23.85L17.27,16.85L22.48,20.98zM84.18,69.66L88.37,75.32L94.21,72.15L92.2,78.91L97.07,82.31L89.83,83.59L89.89,89.98L87.28,87.24L85.76,90.71L83.63,84.68L76.39,85.96L79.8,81.09L75.6,75.44L82.17,76.41zM22.14,55.4L25.84,57L27.82,53.77L28.76,57.69L32.14,57.98L28.92,60.68L30.78,63.82L28.7,63.22L28.94,65.37L26.16,63L22.95,65.7L23.24,62.31L19.55,60.71L23.08,59.32z" fill="#FFD23F"/><path d="M81.75,20.64L86.51,23.78L90.08,19.76L90.42,25.45L95.06,26.69L89.91,29.67L91.72,34.51L88.97,33.15L88.78,36.21L85.49,32.22L80.34,35.19L81.58,30.55L76.82,27.41L82.09,26.33zM30.51,78.54L28.24,83.77L32.82,86.58L27.28,87.91L26.86,92.7L23.03,88.14L18.58,90.77L19.44,87.82L16.4,88.16L19.76,84.23L15.93,79.67L20.72,80.09L22.99,74.86L24.97,79.86zM56.87,87.08L57.82,90.29L60.95,89.83L58.95,92.52L60.58,94.84L57.13,94.23L56.12,97.1L55.39,95.45L54.15,96.75L54.18,93.71L50.73,93.1L53.05,91.48L52.09,88.26L54.87,89.77z" fill="#C8321F"/><path d="M87.54,49.79L86.68,53.38L89.91,54.65L86.53,56.12L86.8,59.22L83.85,56.75L81.31,58.92L81.53,56.95L79.62,57.51L81.32,54.62L78.37,52.15L81.47,51.88L82.33,48.29L84.15,51.25z" fill="#FFF2C4"/><path d="M43.2,70.12h2.16a1.44,1.44 0 0 1 1.44,1.44v2.88a1.44,1.44 0 0 1 -1.44,1.44h-2.16a1.44,1.44 0 0 1 -1.44,-1.44v-2.88a1.44,1.44 0 0 1 1.44,-1.44zM62.64,70.12h2.16a1.44,1.44 0 0 1 1.44,1.44v2.88a1.44,1.44 0 0 1 -1.44,1.44h-2.16a1.44,1.44 0 0 1 -1.44,-1.44v-2.88a1.44,1.44 0 0 1 1.44,-1.44z" fill="#FFFFFF"/><path d="M44.64,35.56h18.72a5.76,5.76 0 0 1 5.76,5.76v24.48a5.76,5.76 0 0 1 -5.76,5.76h-18.72a5.76,5.76 0 0 1 -5.76,-5.76v-24.48a5.76,5.76 0 0 1 5.76,-5.76z" fill="#FFFFFF"/><path d="M44.64,42.76h18.72a2.52,2.52 0 0 1 2.52,2.52v7.92a2.52,2.52 0 0 1 -2.52,2.52h-18.72a2.52,2.52 0 0 1 -2.52,-2.52v-7.92a2.52,2.52 0 0 1 2.52,-2.52z" fill="#D9452A"/><path d="M43.13,63.64a2.59,2.59 0 1 0 5.18,0a2.59,2.59 0 1 0 -5.18,0zM59.69,63.64a2.59,2.59 0 1 0 5.18,0a2.59,2.59 0 1 0 -5.18,0z" fill="#F2B21B"/>',
  Invierno: '<path d="M0,0h108v108h-108z" fill="#2A5FAE"/><path d="M-22,120a76,76 0 1 0 152,0a76,76 0 1 0 -152,0z" fill="#5A9BE0" fill-opacity="0.6"/><path d="M15.5,22.9L28.5,22.9L28.5,25.1L15.5,25.1zM19.7,17.82L26.2,29.08L24.3,30.18L17.8,18.92zM26.2,18.92L19.7,30.18L17.8,29.08L24.3,17.82zM80.5,27L91.5,27L91.5,29L80.5,29zM84.12,22.74L89.62,32.26L87.88,33.26L82.38,23.74zM89.62,23.74L84.12,33.26L82.38,32.26L87.88,22.74zM16.5,83L27.5,83L27.5,85L16.5,85zM20.12,78.74L25.62,88.26L23.88,89.26L18.38,79.74zM25.62,79.74L20.12,89.26L18.38,88.26L23.88,78.74zM79.5,80.9L92.5,80.9L92.5,83.1L79.5,83.1zM83.7,75.82L90.2,87.08L88.3,88.18L81.8,76.92zM90.2,76.92L83.7,88.18L81.8,87.08L88.3,75.82z" fill="#FFFFFF"/><path d="M80.8,53.3L87.2,53.3L87.2,54.7L80.8,54.7zM83.01,50.88L86.21,56.42L84.99,57.12L81.79,51.58zM86.21,51.58L83.01,57.12L81.79,56.42L84.99,50.88zM20.8,53.3L27.2,53.3L27.2,54.7L20.8,54.7zM23.01,50.88L26.21,56.42L24.99,57.12L21.79,51.58zM26.21,51.58L23.01,57.12L21.79,56.42L24.99,50.88zM51.2,91.3L56.8,91.3L56.8,92.7L51.2,92.7zM53.21,89.23L56.01,94.07L54.79,94.77L51.99,89.93zM56.01,89.93L53.21,94.77L51.99,94.07L54.79,89.23z" fill="#FFFFFF" fill-opacity="0.75"/><path d="M43.2,70.12h2.16a1.44,1.44 0 0 1 1.44,1.44v2.88a1.44,1.44 0 0 1 -1.44,1.44h-2.16a1.44,1.44 0 0 1 -1.44,-1.44v-2.88a1.44,1.44 0 0 1 1.44,-1.44zM62.64,70.12h2.16a1.44,1.44 0 0 1 1.44,1.44v2.88a1.44,1.44 0 0 1 -1.44,1.44h-2.16a1.44,1.44 0 0 1 -1.44,-1.44v-2.88a1.44,1.44 0 0 1 1.44,-1.44z" fill="#FFFFFF"/><path d="M44.64,35.56h18.72a5.76,5.76 0 0 1 5.76,5.76v24.48a5.76,5.76 0 0 1 -5.76,5.76h-18.72a5.76,5.76 0 0 1 -5.76,-5.76v-24.48a5.76,5.76 0 0 1 5.76,-5.76z" fill="#FFFFFF"/><path d="M44.64,42.76h18.72a2.52,2.52 0 0 1 2.52,2.52v7.92a2.52,2.52 0 0 1 -2.52,2.52h-18.72a2.52,2.52 0 0 1 -2.52,-2.52v-7.92a2.52,2.52 0 0 1 2.52,-2.52z" fill="#2A5FAE"/><path d="M43.13,63.64a2.59,2.59 0 1 0 5.18,0a2.59,2.59 0 1 0 -5.18,0zM59.69,63.64a2.59,2.59 0 1 0 5.18,0a2.59,2.59 0 1 0 -5.18,0z" fill="#F2B21B"/><path d="M38.8,36a3.2,3.2 0 1 0 6.4,0a3.2,3.2 0 1 0 -6.4,0zM43.7,34.2a3.8,3.8 0 1 0 7.6,0a3.8,3.8 0 1 0 -7.6,0zM49.4,33.6a4.1,4.1 0 1 0 8.2,0a4.1,4.1 0 1 0 -8.2,0zM55.7,34a3.8,3.8 0 1 0 7.6,0a3.8,3.8 0 1 0 -7.6,0zM62.3,35.6a3.2,3.2 0 1 0 6.4,0a3.2,3.2 0 1 0 -6.4,0zM39.5,35h29v3h-29z" fill="#FFFFFF"/><path d="M40,37.6h28v1.1h-28z" fill="#CFE3F6"/>',
};
/* ICONOS_APP_ARTE:FIN */
// Miniatura del icono (los mismos dibujos que los iconos de Android: scripts/iconos_app.py)
const iconoAppSVG = (k) => (k === 'Estaciones'
  // En Ajustes, «Estaciones» enseña las cuatro a la vez
  ? `<svg viewBox="18 18 72 72" aria-hidden="true"><defs><clipPath id="est-q"><rect x="18" y="18" width="72" height="72"/></clipPath></defs>${['Primavera', 'Verano', 'Otono', 'Invierno'].map((e, i) => `<g transform="translate(${18 + (i % 2) * 36} ${18 + (i >> 1) * 36}) scale(.5) translate(-18 -18)"><g clip-path="url(#est-q)">${ICONOS_APP_ARTE[e]}</g></g>`).join('')}</svg>`
  : `<svg viewBox="18 18 72 72" aria-hidden="true">${ICONOS_APP_ARTE[k] || ICONOS_APP_ARTE.Clasico}</svg>`);
/* Ajustes por categorías: la portada enseña la lista y cada una abre su página (#ajustes-apariencia…) */
const AJ_IC = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const AJ_CATS = [
  { id: 'apariencia', grupo: 'Personalizar', nombre: 'Apariencia', pista: 'Tema, color, fondo, icono, fiestas y cielo', ic: AJ_IC('<path d="M18.5 3.5a2.1 2.1 0 0 1 3 3L12 16l-4 1 1-4Z"/><path d="M8 17c-1.5 0-3 1-3 3 0 .6-.5 1-1 1 2 1.5 6 1 6-2.5"/>') },
  { id: 'favoritas', grupo: 'Personalizar', nombre: 'Favoritas', pista: 'Consejos, la más cercana arriba y lo que tardas andando', ic: AJ_IC('<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9Z"/>') },
  { id: 'mapa', grupo: 'Personalizar', nombre: 'Mapa', pista: 'Estilo, paradas, recorridos, Metro, Cercanías y Sevici', ic: AJ_IC('<path d="m3 6 6-2.5 6 2.5 6-2.5v14.5L15 20.5 9 18l-6 2.5Z M9 3.5V18M15 6v14.5"/>') },
  { id: 'avisos', grupo: 'Funcionamiento', nombre: 'Tiempos y avisos', pista: 'Actualizar, batería, datos, sonido y avisos de TUSSAM', ic: AJ_IC('<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15Z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>') },
  { id: 'accesibilidad', grupo: 'Funcionamiento', nombre: 'Accesibilidad', pista: 'Voz, tamaño del texto, contraste y vibración', ic: AJ_IC('<circle cx="12" cy="4.5" r="1.8"/><path d="M5 8.5l7 1.5 7-1.5M12 10v4.5l-3 6M12 14.5l3 6"/>') },
  { id: 'datos', grupo: 'Sobre la app', nombre: 'Datos y versión', pista: 'Actualizaciones, copia de seguridad y privacidad', ic: AJ_IC('<ellipse cx="12" cy="6" rx="7" ry="2.8"/><path d="M5 6v12c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8V6M5 12c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8"/>') },
];
let buscarAj = '', irAjuste = '';
/* Títulos de todos los ajustes (para el buscador de la portada) */
function indiceAjustes(S) {
  const out = [], vistos = new Set();
  for (const k of AJ_CATS) {
    for (const m of S[k.id]().matchAll(/<h3(?![^>]*mt-g)[^>]*>([\s\S]*?)<\/h3>/g)) {
      const t = m[1].replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, ' ').trim();
      if (t && !t.includes('${') && !vistos.has(t)) { vistos.add(t); out.push({ t, cat: k.id }); }
    }
  }
  return out;
}
/* Páginas de Ajustes: cada caja con su icono y una explicación de una línea; el texto largo, en «Más info» */
const AJ_P = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const AJ_ICONOS = {
  'Tema': '<path d="M12 3a9 9 0 1 0 0 18Z" fill="currentColor"/><circle cx="12" cy="12" r="9"/>',
  'Temáticas en fechas festivas': '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  'Vehículos de fiesta en el mapa': '<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 10h14M8 20v-3M16 20v-3M10 6.5h4"/>',
  'Color de la app': '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z"/>',
  'Cielo de Sevilla': '<path d="M7 18h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 18Z"/>',
  'Color de fondo': '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 15l6-6 12 12"/>',
  'Icono de la app': '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
  'Favoritas': '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9Z"/>',
  'Actualizar los tiempos': '<path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/>',
  'Ahorro de batería': '<rect x="3" y="7" width="16" height="10" rx="2"/><path d="M21 11v2M7 10v4"/>',
  'Ahorro de datos': '<path d="M8 20V8M4 12l4-4 4 4M16 4v12M12 12l4 4 4-4"/>',
  'Revisar al abrir la app': '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 9.5h19M6 15h4"/>',
  'Sonido del aviso de llegada': '<path d="M5 9v6h4l5 4V5L9 9Z"/><path d="M17 9a4 4 0 0 1 0 6"/>',
  'Avisos que se repiten': '<path d="M17 2l3 3-3 3M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3M20 13v2a4 4 0 0 1-4 4H4"/>',
  'Avisos de TUSSAM (desvíos, obras, horarios especiales)': '<path d="M12 3 2 20h20Z"/><path d="M12 10v4M12 17h.01"/>',
  'Tarifas y títulos de viaje': '<circle cx="12" cy="12" r="9"/><path d="M15 8.5a4 4 0 1 0 0 7M7.5 11h6M7.5 13.5h6"/>',
  'Leer en voz alta': '<path d="M5 9v6h4l5 4V5L9 9Z"/><path d="M17 9a4 4 0 0 1 0 6M19.5 6.5a8 8 0 0 1 0 11"/>',
  'Leer al abrir una parada': '<path d="M4 4h16v12H8l-4 4Z"/><path d="M8 9h8M8 12h5"/>',
  'Modo sencillo': '<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>',
  'Tamaño del texto': '<path d="M4 18 9 6l5 12M5.5 14h7M15 18l3-7 3 7M16 16h4"/>',
  'Botones más grandes': '<path d="M9 11V5a2 2 0 0 1 4 0v6M13 10a2 2 0 0 1 4 0v1a2 2 0 0 1 3 1.5V16a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-2.7L5 16a2 2 0 0 1 3-2.5L9 15"/>',
  'Alto contraste': '<circle cx="12" cy="12" r="9"/><path d="M12 3v18" /><path d="M12 3a9 9 0 0 1 0 18Z" fill="currentColor"/>',
  'Reducir animaciones': '<path d="M3 12h4l3-7 4 14 3-7h4"/>',
  'Vibración': '<rect x="8" y="4" width="8" height="16" rx="2"/><path d="M4 9v6M20 9v6M1.5 11v2M22.5 11v2"/>',
  'Copia de seguridad': '<path d="M7 18a5 5 0 0 1-.8-9.9 6.5 6.5 0 0 1 12.6 1.4A4 4 0 0 1 18 18"/><path d="M12 12v9M9 15l3-3 3 3"/>',
  'Tu servidor: saldo y tiempos (avanzado)': '<rect x="4" y="3" width="16" height="7" rx="2"/><rect x="4" y="14" width="16" height="7" rx="2"/><path d="M8 6.5h.01M8 17.5h.01"/>',
  'Privacidad y seguridad': '<path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6Z"/><path d="m9 12 2 2 4-4"/>',
  'Datos de líneas y paradas': '<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.5 6H15a3 3 0 0 1 0 6H9a3 3 0 0 0 0 6h6.5"/>',
};
const AJ_CORTO = {
  'Tema': 'Automático sigue el modo claro u oscuro de tu móvil.',
  'Temáticas en fechas festivas': 'Cambia sola en Navidad, Semana Santa, Feria y Halloween.',
  'Vehículos de fiesta en el mapa': 'Los autobuses del mapa, vestidos para cada fiesta.',
  'El cielo de Sevilla arriba': 'La barra de arriba con el cielo real de Sevilla.',
  'Color de fondo': 'Los cuatro primeros son claros y el resto, oscuros.',
  'Icono de la app': 'Al cambiarlo hay que volver a ponerlo en la pantalla de inicio.',
  'Consejos': 'Como mucho, un truco de la app al día en Favoritas.',
  'La más cercana, arriba': 'Tus favoritas se ordenan solas según dónde estés.',
  'Lo que tardas andando': 'Los minutos andando hasta cada favorita.',
  'Actualizar los tiempos': 'Menos a menudo gasta menos batería y datos.',
  'Ahorro de batería': 'Se pone solo cuando le queda poca batería al móvil.',
  'Ahorro de datos': 'Sigue al «Ahorro de datos» de Android.',
  'Revisar al abrir la app': 'Mira el saldo y la caducidad de tus tarjetas.',
  'Avisos de TUSSAM (desvíos, obras, horarios especiales)': 'Te avisa cuando TUSSAM publica un desvío o una obra.',
  '🌙 Silencio de noche': 'Los avisos de noche te llegan por la mañana.',
  'Copia de seguridad': 'Tus favoritas, tarjetas, avisos que se repiten y ajustes en un archivo.',
  'Tu servidor: saldo y tiempos (avanzado)': 'Solo si has montado tu propio servidor del saldo.',
  'Pedir también los tiempos a mi servidor': 'Normalmente no funciona: TUSSAM lo bloquea.',
  'Privacidad y seguridad': 'Sin anuncios ni seguimiento: todo se queda en tu móvil.',
  'Datos de líneas y paradas': 'Paradas y recorridos oficiales de TUSSAM.',
};
const ajCorto = (t) => AJ_CORTO[t] ?? (/^BusSev /.test(t || '') ? 'Cada versión nueva trae los horarios y recorridos más recientes.' : null);
function ajIcono(h) {
  const t = h?.textContent.trim();
  if (!h || !AJ_ICONOS[t] || h.querySelector('.aj-hic')) return;
  h.insertAdjacentHTML('afterbegin', `<span class="aj-hic">${AJ_P(AJ_ICONOS[t])}</span>`);
  h.classList.add('aj-tit');
}
/* Pone la explicación corta delante de esos nodos y los esconde tras «Más info» */
function ajMasInfo(nodos, corto, clave, abiertos) {
  const primero = nodos[0];
  const p = document.createElement('p');
  p.className = 'aj-corto';
  const lead = primero.firstElementChild?.tagName === 'B' && primero.firstChild === primero.firstElementChild ? primero.firstElementChild : null;
  if (lead) { p.append(lead, ' '); }   // lo que está pasando ahora (p. ej. «Ahorrando ahora») se sigue viendo
  p.append(corto + ' ');
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'aj-mas';
  const caja = document.createElement('div');
  caja.className = 'aj-largo';
  primero.before(p);
  p.after(caja);
  caja.append(...nodos);
  const pintar = () => { const on = abiertos.has(clave); caja.hidden = !on; b.textContent = on ? 'Menos' : 'Más info'; b.setAttribute('aria-expanded', String(on)); };
  b.onclick = () => { if (abiertos.has(clave)) abiertos.delete(clave); else abiertos.add(clave); pintar(); };
  p.append(b);
  pintar();
}
function ajOrdenar(el, abiertos) {
  el.querySelectorAll('.set-group').forEach((g) => {
    const tg = g.querySelector(':scope > h3');
    ajIcono(tg);
    if (!tg) g.querySelectorAll(':scope > .switch-row h3').forEach(ajIcono);   // cajas que son una lista de interruptores
    g.querySelectorAll('.switch-row').forEach((r) => {
      const t = r.querySelector('h3')?.textContent.trim(), p = r.querySelector('p'), c = ajCorto(t);
      if (p && c) ajMasInfo([p], c, 'sw:' + t, abiertos);
    });
    const t = (tg || g.querySelector('.ver-fila h3'))?.textContent.trim(), c = ajCorto(t);
    if (!c) return;
    const largos = [...g.children].filter((x) => (x.matches('p:not(.datos-mes):not(.aj-corto)') && x.textContent.trim().length > 60) || x.matches('ul'));
    if (largos.length) ajMasInfo(largos, c, 'g:' + t, abiertos);
  });
}
views.ajustes = (el, cat) => {
  if (isNative() && window.Capacitor?.isPluginAvailable?.('BusSevApariencia')) {
    window.Capacitor.nativePromise('BusSevApariencia', 'getIcono', {}).then((r) => { if (r?.icono && ESTACIONES[r.icono] && settings.iconoApp === 'Estaciones') r = { icono: 'Estaciones' }; if (r?.icono && r.icono !== iconoActual) { iconoActual = r.icono; el.__repintar?.(); } if (r?.icono && r.icono !== settings.iconoApp) { settings.iconoApp = r.icono; saveSettings(); applyTheme(); } }).catch(() => null);
  }
  const segBtns = (name, opts, cur) => `<div class="seg" role="group">${opts.map(([v, t]) => `<button type="button" data-set="${name}" data-v="${v}" aria-pressed="${String(cur) === String(v)}">${t}</button>`).join('')}</div>`;
  const sw = (id, on, titulo, texto) => `<div class="switch-row"><div><h3>${titulo}</h3>${texto ? `<p>${texto}</p>` : ''}</div><input class="switch" type="checkbox" data-sw="${id}" ${on ? 'checked' : ''} aria-label="${esc(titulo)}"></div>`;
  const fechaCorta = (d) => d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
  const ajAbiertos = new Set();   // «Más info» abiertos (se mantienen al repintar)
  el.__repintar = () => render();
  function render() {
    const tem = tematicaActiva();
    const y = new Date().getFullYear();
    const F = fechasTematicas(y), F2 = fechasTematicas(y + 1);
    const prox = (k) => { const [i, f] = F[k][1] >= new Date() ? F[k] : F2[k]; return `${fechaCorta(i)} – ${fechaCorta(f)}`; };
    const dc = window.BusSevBackend?.caduca ? new Date(window.BusSevBackend.caduca + 'T12:00') : null;
    const S = {
      apariencia: () => `<div class="set-group"><h3>Tema</h3>${segBtns('theme', [['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Oscuro']], settings.theme)}
        <p>Automático sigue el modo claro u oscuro de tu móvil. El oscuro gasta menos batería en pantallas OLED.</p></div>
      <div class="set-group"><h3>Tipo de letra</h3>${segBtns('letra', [['atkinson', 'Atkinson'], ['nunito', 'Nunito'], ['lexend', 'Lexend']], settings.letra || 'atkinson').replace('class="seg"', 'class="seg letras"')}
        <p>Atkinson es la de siempre, pensada para leerse muy bien. Nunito es más redondeada y Lexend, más abierta. Las horas y los números de línea no cambian.</p></div>
      <div class="set-group">
        ${sw('tematicaAuto', settings.tematicaAuto, 'Temáticas en fechas festivas', `Cambia sola en Navidad, Semana Santa, Feria y Halloween, con sorpresas el día de Navidad, Nochevieja, Año Nuevo y Reyes. Ahora: <b>${esc(TEMATICAS[tem].nombre)}</b>.`)}
        <div class="tem-grid">${Object.entries(TEMATICAS).map(([k, t]) => `<button type="button" class="tem${tem === k ? ' on' : ''}" data-tem="${k}" aria-pressed="${!settings.tematicaAuto && settings.tematica === k}">
          <span class="tem-prev" data-t="${k}"><img src="/img/buses/${t.bus}.webp" alt="" loading="lazy"></span><b>${esc(t.nombre)}</b>
          <small>${k === 'normal' ? 'Resto del año' : F[k] ? prox(k) : 'Cuando tú quieras'}</small></button>`).join('')}</div>
        ${sw('felicitaciones', settings.felicitaciones !== false, 'Felicitación en Favoritas', 'El cuadro de cada fiesta (Navidad, Feria, Reyes…) que sale arriba, bajo el título, con el horario de ese día. Si lo apagas, el horario sale en su propio aviso.')}
        <p>Toca una para ponerla a mano (se queda hasta que vuelvas a activar el cambio automático). Las fechas de la Feria se calculan a partir de la Semana Santa; si un año no coinciden, ponla a mano.</p>
        <div class="dia-prueba"><div class="dp-cab"><b>Días especiales de Navidad</b>${pruebaDia ? '<button type="button" class="dp-quitar" data-dia="">Quitar</button>' : ''}</div>
          <div class="dp-grid">${[['papanoel', '🎅', 'Navidad', '25 dic'], ['nochevieja', '🍇', 'Nochevieja', '31 dic'], ['anonuevo', '🎆', 'Año Nuevo', '1 ene'], ['reyes', '👑', 'Reyes', '6 ene']].map(([k, e, t, f]) => `<button type="button" class="dp-dia${pruebaDia === k ? ' on' : ''}" data-dia="${k}" aria-pressed="${pruebaDia === k}"><span class="dp-e" aria-hidden="true">${e}</span><b>${t}</b><small>${f}</small></button>`).join('')}</div>
          <small class="dp-nota">Toca uno para ver cómo queda. Vuelve a lo de siempre al cerrar la app.</small></div>
        ${sw('vehiculosFiesta', settings.vehiculosFiesta, 'Vehículos de fiesta en el mapa', `Cambia los autobuses del mapa según la temática: pasos en Semana Santa, coches de caballos en la Feria, coches de miedo en Halloween, carrozas en Navidad y, el resto del año, el «Butano», el autobús naranja de TUSSAM de toda la vida. Cada autobús lleva uno al azar. Con la Expo 92 sale siempre su autobús.${VEHICULOS_FIESTA[tem] ? ` Ahora: <b>${esc(VEHICULOS_FIESTA[tem].nombre)}</b>.` : ''}`)}</div>
      <div class="set-group"><h3>Color de la app</h3>
        <div class="swatches">${Object.entries(PALETTES).sort(([a], [b]) => (b === 'movil') - (a === 'movil')).map(([k, p]) => `<button class="swatch${p.movil ? ' swatch-movil' : ''}" type="button" data-color="${k}" aria-pressed="${settings.color === k}" aria-label="${p.label}" style="background:${p[resolvedTheme][0]};color:${p[resolvedTheme][2]}">${settings.color === k ? ICON.check : ''}</button>`).join('')}</div>
        ${PALETTES.movil ? '<p>El primero (📱) es <b>«Como mi móvil»</b>: el color sale de tu fondo de pantalla y cambia si lo cambias.</p>' : ''}
        ${tem !== 'normal' ? '<p>Mientras haya una temática puesta, la app usa sus colores. Con la temática Normal vuelve tu color.</p>' : '<p>Los pasteles llevan el texto oscuro encima para que se lea bien.</p>'}</div>
      <div class="set-group"><h3>Cielo de Sevilla</h3>${sw('cieloSevilla', settings.cieloSevilla === true, 'El cielo de Sevilla arriba', 'La barra de arriba se pinta con el cielo real de Sevilla: amanecer, día, atardecer o noche con la luna, y nubes o lluvia si las hay. Con una temática (Feria, Navidad…) manda la temática.')}</div>
      <div class="set-group"><h3>Color de fondo</h3>
        <div class="fondos">
          <button type="button" class="fondo" data-fondo="" aria-pressed="${!settings.fondo}"><span style="background:${resolvedTheme === 'dark' ? '#111214' : '#f4f4f6'}"></span><small>Normal</small></button>
          ${Object.entries(FONDOS).map(([k, f]) => `<button type="button" class="fondo" data-fondo="${k}" aria-pressed="${settings.fondo === k}"><span style="background:${f.patron ? `var(--azulejo-mini) center / 18px 18px, ${f.bg}` : f.bg};border-color:${f.line}"><i style="background:${f.surface}"></i></span><small>${esc(f.label)}</small></button>`).join('')}
        </div>
        <p>Los cuatro primeros son claros y el resto oscuros: al elegir uno, el tema cambia solo a claro u oscuro.</p></div>
      ${isNative() && window.Capacitor?.isPluginAvailable?.('BusSevApariencia') ? `<div class="set-group"><h3>Icono de la app</h3>
        <div class="iconos-app">${ICONOS_APP.map(([k, n]) => `<button type="button" class="icono-app" data-icono="${k}" aria-pressed="${iconoActual === k}">${iconoAppSVG(k)}<small>${n}</small><span class="sel-ok" aria-hidden="true"></span></button>`).join('')}</div>
        <p>Ojo: al cambiarlo, Android quita BusSev de la pantalla de inicio y hay que volver a ponerlo (la app sigue en el cajón de aplicaciones). Es cosa de Android y no se puede evitar.</p></div>` : ''}`,
      favoritas: () => `<div class="set-group"><h3>Favoritas</h3>${sw('consejos', settings.consejos !== false, 'Consejos', 'De vez en cuando (como mucho uno al día) una tarjetita en Favoritas con algo que la app hace y quizá no sabes.')}${sw('favsAndar', settings.favsAndar !== false, 'Lo que tardas andando', 'En cada favorita, los minutos andando hasta ella (o «Estás aquí»). Usa la última ubicación del móvil, sin preguntar, y no sale de tu móvil.')}${sw('favsCerca', settings.favsCerca === true, 'La más cercana, arriba', 'Tus favoritas se ordenan solas según dónde estés: en casa sale primero «Casa» y en el trabajo, «Trabajo». Si una está en un grupo, sube el grupo entero. Usa la última ubicación del móvil, sin preguntar; si no la hay, se queda tu orden.')}</div>`,
      mapa: () => mapaAjustesHTML(),
      avisos: () => `<div class="set-group"><h3>Actualizar los tiempos</h3>${segBtns('refresh', [[30, 'Cada 30 s'], [60, 'Cada minuto'], [0, 'Al pulsar ⟳'], ['otro', ![30, 60, 0].includes(settings.refresh) ? `${settings.refresh} s` : 'Otro']], [30, 60, 0].includes(settings.refresh) && !ajAbiertos.has('refresh-otro') ? settings.refresh : 'otro').replace('class="seg"', 'class="seg dos"')}
        ${![30, 60, 0].includes(settings.refresh) || ajAbiertos.has('refresh-otro') ? `<div class="field" style="display:flex;align-items:center;gap:8px;margin-top:10px"><span>Cada</span><input id="s-refresh-n" class="mini-input" style="width:5em" type="number" inputmode="numeric" min="${REFRESH_MIN}" max="${REFRESH_MAX}" step="1" value="${settings.refresh || 30}" aria-label="Segundos entre cada actualización"><span>segundos</span><button class="btn ghost" type="button" id="s-refresh-ok">Guardar</button></div>
        <p class="small muted">De ${REFRESH_MIN} s a ${REFRESH_MAX / 60} min. Por debajo de 30 s TUSSAM puede limitar las consultas y la batería y los datos se gastan antes.</p>` : ''}
        <p>Cuanto menos a menudo, menos batería y datos. Con la app en segundo plano nunca se actualiza, y si la dejas abierta sin tocarla va más despacio (cada 2 min, y pasado un cuarto de hora cada 5): en cuanto la tocas, se actualiza al momento.</p></div>
      <div class="set-group"><h3>Ahorro de batería</h3>${segBtns('ahorroBateria', [['auto', 'Automático'], ['siempre', 'Siempre'], ['nunca', 'Nunca']], settings.ahorroBateria || 'auto')}
        <p>${energia.bateria() ? `<b>🔋 Ahorrando ahora${energia.motivo() ? ` (${esc(energia.motivo())})` : ''}.</b> ` : ''}En automático se pone solo cuando el móvil está en ahorro de batería o le queda un 15 % o menos sin cargar. Los tiempos se piden como mucho cada minuto, el cielo de la barra y el brillo de la tarjeta al inclinarla se quedan quietos, y el widget y el GPS de los viajes gastan menos. El resto de animaciones siguen igual.</p></div>
      <div class="set-group"><h3>Ahorro de datos</h3>${segBtns('ahorroDatos', [['auto', 'Automático'], ['siempre', 'Siempre'], ['nunca', 'Nunca']], settings.ahorroDatos || 'auto')}
        <p>${energia.datos() ? '<b>📶 Ahorrando datos ahora.</b> ' : ''}En automático sigue al «Ahorro de datos» de Android. Los tiempos se piden como mucho cada 45 s, el cielo y Sevici se consultan menos, y la versión nueva se busca solo con wifi.</p>
        ${energia.resumenDatos() ? `<p class="datos-mes">📊 ${energia.resumenDatos()}</p>` : ''}</div>
      <div class="set-group"><h3>Revisar al abrir la app</h3>${segBtns('revisarCada', [[0, 'Nunca'], [1, 'Cada hora'], [3, 'Cada 3 h'], [6, 'Cada 6 h']], settings.revisarCada)}
        <p>Comprueba el saldo y la caducidad de tus tarjetas guardadas al abrir la app, como mucho con esta frecuencia, y te avisa si el saldo está bajo.</p></div>
      <div class="set-group"><h3>Sonido del aviso de llegada</h3>${segBtns('sonidoAviso', SONIDOS_AVISO, settings.sonidoAviso || 'sistema')}
        ${isNative() && settings.sonidoAviso && !['sistema', 'vibrar'].includes(settings.sonidoAviso) ? '<button class="btn ghost" type="button" id="s-oir">🔊 Escuchar</button>' : ''}
        <p>El que suena cuando tu autobús está a punto de llegar. «Solo vibrar» no hace ruido.</p></div>
      ${(window.repetidos?.list() || []).length ? `<div class="set-group"><h3>Avisos que se repiten</h3>${window.repetidos.list().map((r) => `<div class="row-flat rep-fila">${badge(r.linea, lineaFor(r.linea)?.color, { sm: true })}<div><b>${esc(r.parada)}</b><p class="help">${esc(window.repetidos.texto(r))}</p></div><button class="btn ghost sm" type="button" data-rep-quitar="${r.id}">Quitar</button></div>`).join('')}</div>` : ''}
      <div class="set-group"><h3>Avisos de TUSSAM (desvíos, obras, horarios especiales)</h3>${segBtns('avisosTussam', [['mias', 'De mis líneas'], ['todas', 'Todos'], ['no', 'No avisar']], settings.avisosTussam)}
        <p>Notificaciones: al abrir la app (como mucho una vez por hora) mira la web de TUSSAM y te avisa si hay un aviso nuevo. «Mis líneas» son las que paran en tus favoritas.</p>
        ${settings.avisosTussam !== 'no' ? `${sw('avisosSilencio', settings.avisosSilencio !== false, '🌙 Silencio de noche', 'Los avisos de TUSSAM que salgan de noche no suenan: te llegan por la mañana, a la hora en que acaba el silencio.')}
        ${settings.avisosSilencio !== false ? `<div class="silencio-horas"><div><small>Desde</small>${horaPickerHTML('sil-desde', settings.silencioDesde || '23:00', { paso: 15 })}</div><div><small>Hasta</small>${horaPickerHTML('sil-hasta', settings.silencioHasta || '08:00', { paso: 15 })}</div></div>` : ''}` : ''}
        <h3 style="margin-top:14px">Dónde ver los avisos en la app</h3>
        ${sw('avisosResumen', settings.avisosResumen !== false, 'Botón en Favoritas', 'El botón «Ver avisos de TUSSAM» arriba de tus favoritas.')}
        ${sw('avisosTarjetas', settings.avisosTarjetas !== false, 'En cada parada favorita', 'Una línea con el aviso dentro de la tarjeta de la parada a la que afecta.')}
        ${sw('avisosParada', settings.avisosParada !== false, 'Al abrir una parada', 'El aviso arriba del todo si afecta a esa parada.')}
        ${sw('avisosLinea', settings.avisosLinea !== false, 'Al abrir una línea', 'El aviso arriba del recorrido de la línea.')}
        <a class="btn ghost" href="#avisos">Ver los avisos</a></div>
      <div class="set-group"><h3>Tarifas y títulos de viaje</h3><p>Los precios actuales de TUSSAM, leídos de su web (se actualizan solos).</p><a class="btn ghost" href="#tarifas">Ver las tarifas</a></div>`,
      accesibilidad: () => `<div class="set-group">
        ${sw('voz', settings.voz, 'Leer en voz alta', 'Muestra el botón «Escuchar» en las paradas.')}
        ${settings.voz ? sw('vozAuto', settings.vozAuto, 'Leer al abrir una parada', 'Lee los tiempos nada más abrirla.') : ''}
        ${sw('modoSencillo', settings.modoSencillo, 'Modo sencillo', 'Todo más grande y sin adornos: pensado para quien quiere lo justo y claro.')}
        <div class="switch-row"><div><h3>Tamaño del texto</h3><p>Agranda la letra de toda la app.</p></div></div>
        ${segBtns('escalaTexto', [[1, 'Normal'], [1.22, 'Grande'], [1.35, 'Más'], [1.5, 'Máximo']], settings.letraGrande ? settings.escalaTexto : 1)}
        ${sw('botonesGrandes', settings.botonesGrandes, 'Botones más grandes', 'Más fáciles de tocar.')}
        ${sw('altoContraste', settings.altoContraste, 'Alto contraste', 'Textos y bordes más marcados.')}
        ${sw('menosAnimaciones', settings.menosAnimaciones, 'Reducir animaciones', 'Sin movimientos ni transiciones; también ahorra batería.')}
        ${sw('vibrar', settings.vibrar, 'Vibración', 'Al guardar favoritas y al leer la tarjeta.')}
      </div>`,
      datos: () => `<div class="set-group">
        <div class="ver-fila"><div><h3>BusSev ${esc(actualizaciones.nombre())}</h3>
          <p>${actualizaciones.version().fecha ? `Compilada el ${new Date(actualizaciones.version().fecha + 'T12:00').toLocaleDateString('es-ES')}. ` : ''}Paradas y recorridos oficiales de TUSSAM${dc ? `, válidos hasta el <b>${dc.toLocaleDateString('es-ES')}</b>` : ''}.</p></div></div>
        <div id="s-ver-res"></div>
        <button class="btn block btn-upd" type="button" id="s-ver">${ICON.actualizar}<span>Buscar actualización</span></button>
        <p>Cada versión nueva lleva el código de la app y los datos de cuando se compiló (los datos nuevos llegan aparte, por internet: mira más abajo). Se instala encima, sin perder nada.</p>
        ${sw('avisarVersion', settings.avisarVersion, 'Avisarme si hay una versión nueva', 'Lo mira al abrir la app y cada vez que vuelves a ella.')}
      </div>
      <div class="set-group"><h3>Datos por internet</h3>
        <p>Cada día GitHub mira si TUSSAM, Metro o Renfe han cambiado horarios, paradas o recorridos, y la app los baja sola, sin instalar nada. Se usan al abrir la app. ${window.BUSSEV_OTA?.usando() ? `Ahora usa los datos del <b>${esc(datosNet.fecha(window.BUSSEV_OTA.usando()))}</b>.` : 'Ahora usa los que lleva la app.'}</p>
        ${sw('datosInternet', settings.datosInternet !== false, 'Bajar los datos por internet', 'Si lo apagas, la app solo usa los datos de la versión que tienes instalada.')}
        <div class="btn-row"><button class="btn ghost" type="button" id="s-datos-ya">Buscar ahora</button></div>
        <p class="help" id="s-datos-res">${esc(window.BUSSEV_OTA?.estado()?.texto || 'Aún no se ha mirado.')}</p>
      </div>
      <div class="set-group"><h3>Copia de seguridad</h3>
        <p>Guarda tus favoritas, tarjetas y ajustes en un archivo para no perderlos si cambias de móvil.</p>
        <div class="btn-row"><button class="btn ghost" type="button" id="s-exp">Guardar copia</button><label class="btn ghost" for="s-imp" style="cursor:pointer">Recuperar copia</label></div>
        <input type="file" id="s-imp" accept="application/json,.json" hidden></div>
      <div class="set-group"><h3>Tu servidor: saldo y tiempos (avanzado)</h3>
        <p>Si has montado tu propio servidor (carpeta <i>servidor-saldo</i>), pega aquí su dirección y BusSev te enseñará el saldo de la tarjeta. Déjalo vacío para no usarlo.</p>
        <div class="field"><input id="s-saldo-url" class="mini-input" style="width:100%" inputmode="url" autocomplete="off" placeholder="https://tu-servidor.deno.dev" value="${esc(settings.saldoURL || '')}"></div>
        <div class="btn-row"><button class="btn ghost" type="button" id="s-saldo-save">Guardar</button>${settings.saldoURL ? '<button class="btn ghost" type="button" id="s-saldo-test">Probar</button>' : ''}</div>${settings.saldoURL ? sw('tiemposServidor', settings.tiemposServidor === true, 'Pedir también los tiempos a mi servidor', 'Normalmente NO funciona: TUSSAM bloquea a los servidores de internet con Cloudflare. Actívalo solo si tu servidor está en un sitio que TUSSAM deja pasar (pulsa «Probar»).') : ''}</div>
      <div class="set-group"><h3>Privacidad y seguridad</h3>
        <p>BusSev solo se conecta con:</p>
        <ul class="priv-lista">
          <li><b>TUSSAM</b>: tiempos, saldo de la tarjeta, tarifas y avisos.</li>
          <li><b>OpenFreeMap</b> (el mapa) y, si eliges el mapa satélite, las fotos aéreas del <b>IGN</b>.</li>
          <li><b>CartoCiudad</b> y <b>Photon</b>: para encontrar calles y sitios en el buscador y en Cómo llegar.</li>
          <li><b>OSRM</b>: para dibujar por las calles el recorrido de un desvío. Solo se mandan las paradas, nunca dónde estás.</li>
          <li><b>Open-Meteo</b>: el tiempo de Sevilla, solo si tienes encendido el Cielo de Sevilla.</li>
          <li><b>CityBikes</b>: las bicis de Sevici, solo si las activas.</li>
          <li><b>GitHub</b>: para buscar e instalar las versiones nuevas y para bajar los horarios, paradas y recorridos nuevos. No se envía nada tuyo.</li>
          <li>Tu propio servidor del saldo, solo si lo configuras.</li>
        </ul>
        <p>No tiene anuncios ni seguimiento, y no envía a nadie tu ubicación. Tus favoritas, tarjetas y ajustes se guardan solo en este móvil (y en la copia de seguridad si la haces).</p>
        <p>Permisos: internet; ubicación (opcional, solo mientras usas la app); NFC (solo con la pestaña Tarjeta abierta); notificaciones (solo si activas algún aviso); alarmas exactas (para que los avisos suenen a su hora) e instalar apps (solo para actualizar BusSev).</p></div>
      <div class="set-group"><h3>Datos de líneas y paradas</h3><p>Datos oficiales de TUSSAM ${dc ? `válidos hasta el ${dc.toLocaleDateString('es-ES')}` : ''}. ${window.BusSevBackend?.caducados?.() ? 'Ya han caducado: la app pide los recorridos a TUSSAM en directo.' : 'Cuando caduquen, la app pedirá los recorridos a TUSSAM en directo.'} Recorridos por calle: ${Object.keys(window.BUSSEV_RECORRIDOS || {}).length ? 'sí' : 'en línea recta'}. Mapas: © OpenStreetMap, OpenFreeMap, OpenMapTiles.</p>
        <p class="help">Paradas en vivo (mapa de una línea): ${esc(window.BusSevBackend?.diagVivo || 'aún no se ha consultado ninguna línea.')}</p>
        <p>BusSev es una app personal, sin relación con TUSSAM.</p></div>`,
    };
    const c = AJ_CATS.find((x) => x.id === cat);
    if (!c) {
      // Portada: las categorías, cada una con lo que lleva dentro, y un buscador de ajustes
      const lista = () => {
        const q = norm(buscarAj);
        if (q.length < 2) {
          // Agrupadas: pegadas dentro de su grupo y con hueco y título entre grupos
          const grupos = [...new Set(AJ_CATS.map((k) => k.grupo))];
          return grupos.map((g) => `<section class="aj-grupo"><h2 class="aj-grupo-t">${g}</h2><div class="aj-cats">${AJ_CATS.filter((k) => k.grupo === g).map((k) => `<a class="row" href="#ajustes-${k.id}"><span class="aj-ic" aria-hidden="true">${k.ic}</span><div class="row-main"><b>${k.nombre}</b><span>${k.pista}</span></div>${ICON.chev}</a>`).join('')}</div></section>`).join('');
        }
        const hits = indiceAjustes(S).filter((x) => norm(x.t).includes(q)).slice(0, 12);
        return hits.length ? `<div class="list">${hits.map((x) => `<a class="row" href="#ajustes-${x.cat}" data-ir="${esc(x.t)}"><div class="row-main"><b>${esc(x.t)}</b><span>${esc(AJ_CATS.find((k) => k.id === x.cat).nombre)}</span></div>${ICON.chev}</a>`).join('')}</div>`
          : '<p class="help" style="margin:0 2px">No hay ningún ajuste con ese nombre.</p>';
      };
      el.innerHTML = `<div class="stack view-anim">
      ${backHead('<div class="grow"><h2>Ajustes</h2></div>')}
      <label class="search aj-buscar" for="aj-q">${ICON.lupa}<input id="aj-q" type="search" autocomplete="off" enterkeyhint="search" placeholder="Buscar un ajuste" value="${esc(buscarAj)}"></label>
      <div id="aj-res">${lista()}</div>
    </div>`;
      $('.back-btn', el).onclick = goBack;
      const res = $('#aj-res', el);
      const marcar = () => res.querySelectorAll('[data-ir]').forEach((a) => { a.addEventListener('click', () => { irAjuste = a.dataset.ir; }); });
      $('#aj-q', el).oninput = (e) => { buscarAj = e.target.value; res.innerHTML = lista(); marcar(); };
      marcar();
      return;
    }
    el.innerHTML = `<div class="stack view-anim">
      ${backHead(`<div class="grow"><h2>${c.nombre}</h2></div>`)}
      ${S[c.id]()}
    </div>`;
    if (c.id === 'mapa') bindMapaAjustes(el, mapState.bm);
    ajOrdenar(el, ajAbiertos);
    if (irAjuste) {
      // Desde el buscador: se baja hasta ese ajuste y se marca un momento
      const t = irAjuste; irAjuste = '';
      const h = [...el.querySelectorAll('h3')].find((x) => x.textContent.trim() === t);
      const caja = h?.closest('.switch-row') || h?.closest('.mt-tile') || h?.closest('.set-group');
      if (caja) requestAnimationFrame(() => { caja.scrollIntoView({ block: 'center' }); caja.classList.add('aj-marca'); setTimeout(() => caja.classList.remove('aj-marca'), 1600); });
    }
    $('.back-btn', el).onclick = goBack;
    el.querySelectorAll('[data-set]').forEach((b) => { b.onclick = () => {
      const k = b.dataset.set;
      if (k === 'refresh' && b.dataset.v === 'otro') { ajAbiertos.add('refresh-otro'); render(); requestAnimationFrame(() => $('#s-refresh-n', el)?.focus()); return; }
      if (k === 'refresh') ajAbiertos.delete('refresh-otro');
      settings[k] = ['refresh', 'revisarCada', 'escalaTexto'].includes(k) ? Number(b.dataset.v) : b.dataset.v;
      if (k === 'theme' && FONDOS[settings.fondo] && (b.dataset.v === 'auto' || FONDOS[settings.fondo].base !== b.dataset.v)) settings.fondo = '';
      if (k === 'escalaTexto') settings.letraGrande = Number(b.dataset.v) > 1;
      saveSettings();
      if (k === 'sonidoAviso' && isNative()) window.Capacitor?.nativePromise?.('BusSevApariencia', 'probarSonido', { sonido: b.dataset.v }).catch(() => null);
      if (k === 'theme' || k === 'mapStyle' || k === 'escalaTexto' || k === 'ahorroBateria' || k === 'letra') applyTheme();
      if (k === 'escalaTexto') requestAnimationFrame(ajustarPestanas);
      if (k === 'avisosTussam' && b.dataset.v !== 'no' && isNative()) window.avisos?.permisoOk?.();
      render();
    }; });
    if ($('#s-refresh-ok', el)) {
      const guardar = () => {
        const n = Math.round(Number($('#s-refresh-n', el).value));
        if (!Number.isFinite(n) || n < REFRESH_MIN || n > REFRESH_MAX) { toast(`Pon un número entre ${REFRESH_MIN} y ${REFRESH_MAX} segundos`); return; }
        settings.refresh = n; ajAbiertos.delete('refresh-otro'); saveSettings(); toast(n === 30 || n === 60 ? 'Guardado' : `Se actualizará cada ${n} s`); render();
      };
      $('#s-refresh-ok', el).onclick = guardar;
      $('#s-refresh-n', el).onkeydown = (e) => { if (e.key === 'Enter') guardar(); };
    }
    el.querySelectorAll('[data-rep-quitar]').forEach((b) => { b.onclick = async () => { await window.repetidos.quitar(Number(b.dataset.repQuitar)); toast('Aviso quitado'); render(); }; });
    el.querySelectorAll('[data-sw]').forEach((b) => { b.onchange = () => {
      settings[b.dataset.sw] = b.checked;
      // Modo sencillo enciende «Reducir animaciones»; al quitarlo, se apaga.
      if (b.dataset.sw === 'modoSencillo') settings.menosAnimaciones = b.checked;
      saveSettings(); applyTheme(); render(); aplicarCapasMapa(mapState.bm);
    }; });
    el.querySelectorAll('[data-tem]').forEach((b) => { b.onclick = () => { pruebaDia = null; settings.tematicaAuto = false; settings.tematica = b.dataset.tem; saveSettings(); applyTheme(); render(); }; });
    el.querySelectorAll('[data-dia]').forEach((b) => { b.onclick = () => { pruebaDia = b.dataset.dia || null; applyTheme(); render(); }; });
    el.querySelectorAll('[data-color]').forEach((b) => { b.onclick = () => { settings.color = b.dataset.color; saveSettings(); applyTheme(); render(); }; });
    el.querySelectorAll('[data-icono]').forEach((b) => { b.onclick = () => {
      const k = b.dataset.icono;
      if (k === iconoActual) return;
      const nombre = ICONOS_APP.find(([x]) => x === k)?.[1] || k;
      openModal(`<div class="ic-conf">${iconoAppSVG(k)}<h2>¿Cambiar al icono ${esc(nombre)}?</h2>
        <p class="help">Android quitará BusSev de tu pantalla de inicio al cambiar el icono. Después búscala en el cajón de aplicaciones y arrástrala otra vez a su sitio. No se pierde nada: tus favoritas, tarjetas y avisos siguen igual.</p>${k === 'Estaciones' ? '<p class="help"><b>Con «Estaciones» pasará cuatro veces al año</b>, al empezar cada estación: te aviso ese día y el icono cambia en cuanto abras BusSev.</p>' : ''}</div>
        <div class="actions"><button class="btn ghost" type="button" id="ic-no">Cancelar</button><button class="btn" type="button" id="ic-si">Cambiar icono</button></div>`, (m, close) => {
        $('#ic-no', m).onclick = close;
        $('#ic-si', m).onclick = async () => {
          close();
          try { await window.Capacitor.nativePromise('BusSevApariencia', 'setIcono', { icono: k === 'Estaciones' ? estacionActual() : k }); iconoActual = k; settings.iconoApp = k; if (k === 'Estaciones') store.set('estacionIcono', estacionActual()); saveSettings(); applyTheme(); vibrar(15); toast('Icono cambiado. Vuelve a ponerlo en la pantalla de inicio.'); render(); if (k === 'Estaciones') revisarEstacion(); }
          catch (e) { toast(e?.message || 'No se ha podido cambiar el icono'); }
        };
      });
    }; });
    $('#s-oir', el)?.addEventListener('click', () => window.Capacitor.nativePromise('BusSevApariencia', 'probarSonido', { sonido: settings.sonidoAviso }).catch(() => null));
    el.querySelectorAll('[data-fondo]').forEach((b) => { b.onclick = () => {
      settings.fondo = b.dataset.fondo;
      if (FONDOS[settings.fondo]) settings.theme = FONDOS[settings.fondo].base;
      saveSettings(); applyTheme(); render();
    }; });
    if ($('#s-ver', el)) $('#s-ver', el).onclick = async () => {
      const box = $('#s-ver-res', el), b = $('#s-ver', el);
      b.disabled = true; b.classList.add('buscando');
      box.innerHTML = cargandoHTML('Buscando versiones nuevas…');
      try {
        const r = await actualizaciones.buscar();
        if (r.estado === 'nueva') {
          box.innerHTML = `<div class="ver-res nueva"><b>✨ ${r.mismoNombre ? `Hay una actualización de la ${esc(r.nueva)}` : `Hay una versión nueva: la ${esc(r.nueva)}`}</b><span>Se descarga e instala desde aquí mismo, encima de esta, sin perder nada.</span>${novedades.pendientes(r.novedades) ? `<div class="nov-caja"><b>Qué cambia en las líneas y paradas</b>${novedades.html(r.novedades)}</div>` : ''}<button class="btn" type="button" id="s-ver-bajar">Descargar e instalar</button></div>`;
          $('#s-ver-bajar', el).onclick = () => instalarActualizacion(r.url);
        } else if (r.estado === 'al-dia') {
          box.innerHTML = '<div class="ver-res"><b>✅ Tienes la última versión</b></div>';
        } else {
          const pag = actualizaciones.paginaVersiones();
          box.innerHTML = `<div class="ver-res"><b>Tu repositorio de GitHub es privado</b><span>La app no puede mirarlo sola. Ábrelo y entra con tu cuenta: si el número de la última versión es mayor que el tuyo, descarga <b>BusSev.apk</b>.</span>${pag ? '<button class="btn ghost" type="button" id="s-ver-gh">Abrir las versiones en GitHub</button>' : ''}</div>`;
          $('#s-ver-gh', el)?.addEventListener('click', () => openWeb(pag));
        }
      } catch (e) {
        box.innerHTML = `<div class="ver-res"><b>No se ha podido comprobar</b><span>${esc(e.name === 'AbortError' ? 'GitHub está tardando demasiado.' : (e.message || 'Revisa la conexión.'))}</span></div>`;
      } finally { b.disabled = false; b.classList.remove('buscando'); }
    };
    if ($('#s-datos-ya', el)) $('#s-datos-ya', el).onclick = async () => {
      const res = $('#s-datos-res', el), b = $('#s-datos-ya', el);
      b.disabled = true; res.textContent = 'Mirando…';
      const r = await datosNet.mirar(true);
      b.disabled = false;
      res.textContent = r || window.BUSSEV_OTA?.estado()?.texto || 'No se ha podido mirar.';
    };
    if ($('#s-saldo-save', el)) $('#s-saldo-save', el).onclick = () => {
      const v = $('#s-saldo-url', el).value.trim().replace(/\/+$/, '');
      if (v && !/^https:\/\/[^\s/]+\.[^\s/]+/.test(v)) { toast('Pon una dirección que empiece por https://'); return; }
      settings.saldoURL = v; saveSettings(); toast(v ? 'Servidor del saldo guardado' : 'Servidor del saldo quitado'); render();
    };
    $('#s-saldo-test', el)?.addEventListener('click', async () => {
      toast('Probando el servidor…');
      try {
        const base = String(settings.saldoURL || '').replace(/\/+$/, '');
        const r = await fetch(`${base}/tiempos?p=2,3`, { headers: { Accept: 'application/json' } });
        if (r.status === 404 || r.status === 400) {
          const r2 = await fetch(`${base}/`, { headers: { Accept: 'text/html' } });
          toast(r2.ok ? 'Tu servidor responde, pero es la versión antigua: pon el código nuevo (mira su LEEME) para que dé los tiempos.' : `Responde con error ${r2.status}`);
        } else {
          const j = await r.json().catch(() => null);
          toast(j?.version >= 2 ? (Object.values(j.paradas || {}).some((x) => x?.ok) ? 'Tu servidor responde y además da los tiempos ✅' : 'Tu servidor responde ✅ (el saldo va), pero TUSSAM no le deja pedir los tiempos') : `Responde con error ${r.status}`);
        }
      } catch { toast('No se ha podido conectar con tu servidor'); }
    });
    window.horaPicker?.(el, 'sil-desde', (v) => { if (v) { settings.silencioDesde = v; saveSettings(); } });
    window.horaPicker?.(el, 'sil-hasta', (v) => { if (v) { settings.silencioHasta = v; saveSettings(); } });
    if ($('#s-exp', el)) $('#s-exp', el).onclick = () => copia.exportar().catch(() => toast('No se ha podido guardar la copia.'));
    if ($('#s-imp', el)) $('#s-imp', el).onchange = async (e) => {
      try {
        const d = await copia.importar(e.target.files?.[0]);
        openModal(`<h2>Recuperar copia</h2><p class="help">Contiene ${d.favs.length} paradas favoritas, ${d.cards.length} tarjetas${d.repetidos ? ` y ${d.repetidos.length} avisos que se repiten` : ''}. Sustituirá lo que tienes ahora en BusSev.</p>
          <div class="actions"><button class="btn ghost" type="button" id="imp-no">Cancelar</button><button class="btn" type="button" id="imp-ok">Recuperar</button></div>`, (m, close) => {
          $('#imp-no', m).onclick = close;
          $('#imp-ok', m).onclick = () => { copia.aplicar(d); close(); toast('Copia recuperada'); render(); };
        });
      } catch (err) { toast(textoError(err)); }
      e.target.value = '';
    };
  }
  render();
  active.rerender = render;   // al cambiar la batería o el color del móvil con Ajustes abierto, se repinta
  return {};
};

/* ---------- Búsqueda ---------- */
const searchEl = $('#q');
const searchView = $('#view-buscar');
let searchSeq = 0;
/* Texto de cada parada ya preparado para buscar (sin tildes, en minúsculas). Se prepara una sola vez por
   parada: antes se rehacía para las más de mil paradas con cada letra que escribías. */
const textosBusqueda = new WeakMap();
function textoBusqueda(p) {
  let h = textosBusqueda.get(p);
  if (h === undefined) { h = norm(`${p.nombre} ${p.direccion_completa || ''} ${p.calle || ''}`); textosBusqueda.set(p, h); }
  return h;
}
/* Erratas: «macarnea» encuentra «macarena». Distancia de edición con tope (1 letra; 2 en palabras largas) */
function casiIgual(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return false;
  let prev = Array.from({ length: b.length + 1 }, (_, k) => k), pp = null;
  for (let x = 1; x <= a.length; x++) {
    const cur = [x]; let mejor = x;
    for (let y = 1; y <= b.length; y++) {
      const c = a[x - 1] === b[y - 1] ? 0 : 1;
      cur[y] = Math.min(prev[y] + 1, cur[y - 1] + 1, prev[y - 1] + c);
      if (pp && y > 1 && a[x - 1] === b[y - 2] && a[x - 2] === b[y - 1]) cur[y] = Math.min(cur[y], pp[y - 2] + 1);   // letras cambiadas de sitio
      mejor = Math.min(mejor, cur[y]);
    }
    if (mejor > max) return false;
    pp = prev; prev = cur;
  }
  return prev[b.length] <= max;
}
const palabrasDe = new WeakMap();
function palabrasBusqueda(p) { let w = palabrasDe.get(p); if (!w) { w = [...new Set(textoBusqueda(p).split(/[^a-z0-9ñ]+/).filter((x) => x.length >= 3))]; palabrasDe.set(p, w); } return w; }
function paradasConErratas(paradas, words) {
  const ws = words.filter((w) => w.length >= 4);
  if (!ws.length || ws.length !== words.length) return [];
  return paradas.filter((p) => { const pw = palabrasBusqueda(p); return ws.every((w) => pw.some((x) => x.startsWith(w) || casiIgual(w, x, w.length >= 9 ? 2 : 1))); });
}

/* Búsquedas recientes: lo que abriste desde el buscador (paradas, líneas y sitios), al tocar el campo vacío */
const busqRecientes = {
  list() { return store.get('busqRecientes', []); },
  add(x) {
    if (!x?.tipo) return;
    const k = (o) => `${o.tipo}|${o.codigo || o.numero || o.nombre}`;
    store.set('busqRecientes', [x, ...this.list().filter((o) => k(o) !== k(x))].slice(0, 8));
  },
  borrar() { store.set('busqRecientes', []); },
};
const recAttr = (o) => ` data-rec="${esc(JSON.stringify(o))}"`;
function filaParada(p) {
  const f = favs.get(p.codigo);
  return `<a class="row" href="#parada-${esc(p.codigo)}"${recAttr({ tipo: 'parada', codigo: p.codigo, nombre: f?.alias || p.nombre })}><span class="stop-num">${esc(p.codigo)}</span><div class="row-main"><b>${f ? '★ ' : ''}${esc(f?.alias || p.nombre)}</b><span>${esc(f?.alias ? p.nombre : (p.direccion_completa || ''))}</span></div>${ICON.chev}</a>`;
}
function filaLinea(l) {
  return `<a class="row" href="#linea-${esc(l.numero)}"${recAttr({ tipo: 'linea', numero: l.numero, nombre: l.nombre })}>${badge(l.numero, l.color)}<div class="row-main"><b>${esc(l.nombre)}</b><span>Línea</span></div>${ICON.chev}</a>`;
}
let sitiosEnPantalla = [];
function filaSitio(x) {
  const i = sitiosEnPantalla.push(x) - 1;
  return `<button class="row sitio-row" type="button" data-sitio="${i}"><span class="sitio-ico" aria-hidden="true">${x.local ? '🏛️' : '📍'}</span><div class="row-main"><b>${esc(x.nombre)}</b><span>${esc(x.detalle || 'Sevilla')}</span></div>${ICON.chev}</button>`;
}
/* Sitios conocidos (Giralda, Plaza de España, aeropuerto…): salen al momento, sin conexión */
function sitiosConocidos(nq) {
  if (nq.length < 3) return [];
  return (window.LUGARES_SEVILLA || []).filter((l) => norm(l[1]).includes(nq) || norm(l[1]).split(/\s+/).some((w) => w.length >= 4 && casiIgual(nq, w, nq.length >= 9 ? 2 : 1)))
    .slice(0, 3).map((l) => ({ nombre: l[1], detalle: 'Sitio de Sevilla', pos: [l[2], l[3]], local: true }));
}
/* Ficha de un sitio: las paradas más cercanas y «Cómo llegar aquí» */
async function fichaSitio(x) {
  let pos = x.pos;
  if (!pos && x.cc && typeof posDeCartoCiudad === 'function') pos = await posDeCartoCiudad(x).catch(() => null);
  if (!pos) { toast('No he podido situar ese sitio en el mapa'); return; }
  busqRecientes.add({ tipo: 'sitio', nombre: x.nombre, detalle: x.detalle || '', pos });
  const ps = (await getParadas()).map((p) => [p, haversine(pos, [p.latitud, p.longitud])]).sort((a, b) => a[1] - b[1]).slice(0, 4);
  openModal(`<h2>${esc(x.nombre)}</h2><p class="help">${esc(x.detalle || 'Sevilla')}</p>
    <div class="set-group"><h3>Paradas más cerca</h3>${ps.map(([p, d]) => `<a class="row-flat sitio-parada" href="#parada-${esc(p.codigo)}"><span class="stop-num">${esc(p.codigo)}</span><div style="flex:1;min-width:0"><b>${esc(favs.get(p.codigo)?.alias || p.nombre)}</b><p class="help">${fmtDist(d)} · ${Math.max(1, Math.round(d / 75))} min andando</p></div></a>`).join('')}</div>
    <div class="actions"><button class="btn ghost" type="button" id="si-x">Cerrar</button>${settings.modoSencillo ? '' : '<button class="btn" type="button" id="si-ruta">Cómo llegar aquí</button>'}</div>`, (m, close) => {
    $('#si-x', m).onclick = close;
    $('#si-ruta', m)?.addEventListener('click', () => { close(); clearSearch(); irARuta({ tipo: 'lugar', nombre: x.nombre, pos }); });
    m.querySelectorAll('.sitio-parada').forEach((a) => a.addEventListener('click', () => { close(); clearSearch(); }));
  });
}
function mostrarRecientes() {
  const rs = busqRecientes.list();
  if (searchEl.value.trim() || !rs.length) return;
  sitiosEnPantalla = [];
  document.querySelectorAll('.view').forEach((v) => { v.hidden = v !== searchView; });
  searchView.innerHTML = `<div class="stack"><div class="row-between"><h2 class="section-title" style="margin:0">Búsquedas recientes</h2><button class="btn ghost sm" type="button" id="rec-borrar">Borrar</button></div><div class="list">${rs.map((o) => {
    if (o.tipo === 'parada') { const p = (window.BUSSEV_DATA?.paradas || []).find((x) => x.codigo === o.codigo); return p ? filaParada(p) : `<a class="row" href="#parada-${esc(o.codigo)}"${recAttr(o)}><span class="stop-num">${esc(o.codigo)}</span><div class="row-main"><b>${esc(o.nombre)}</b></div>${ICON.chev}</a>`; }
    if (o.tipo === 'linea') { const l = lineaFor(o.numero); return l ? filaLinea(l) : ''; }
    if (o.tipo === 'sitio' && Array.isArray(o.pos)) return filaSitio({ nombre: o.nombre, detalle: o.detalle, pos: o.pos });
    return '';
  }).join('')}</div></div>`;
  $('#rec-borrar', searchView).onclick = () => { busqRecientes.borrar(); ocultarRecientes(); searchEl.focus(); };
}
function ocultarRecientes() {
  if (searchEl.value.trim() || searchView.hidden) return;
  searchView.hidden = true;
  document.querySelectorAll('.view').forEach((v) => { if (v.dataset.active === '1') v.hidden = false; });
}
let sitiosSeq = 0;
async function runSearch() {
  const q = searchEl.value.trim();
  $('#q-clear').hidden = !q;
  if (!q) {
    if (document.activeElement === searchEl && busqRecientes.list().length) { mostrarRecientes(); return; }
    searchView.hidden = true; document.querySelectorAll('.view').forEach((v) => { if (v.dataset.active === '1') v.hidden = false; }); return;
  }
  document.querySelectorAll('.view').forEach((v) => { v.hidden = v !== searchView; });
  const seq = ++searchSeq;
  try {
    const [paradas, lineas] = await Promise.all([getParadas(), getLineas()]);
    if (seq !== searchSeq) return;
    const nq = norm(q);
    const isNum = /^\d+$/.test(q);
    let stops, erratas = false;
    if (isNum) stops = paradas.filter((p) => p.codigo.startsWith(q)).sort((a, b) => (a.codigo === q ? -1 : b.codigo === q ? 1 : a.codigo.length - b.codigo.length || a.codigo.localeCompare(b.codigo)));
    else {
      const words = nq.split(/\s+/), mias = new Map(favs.list().map((f) => [f.codigo, norm(f.alias || '')]));   // se leen una vez, no por cada parada
      // También por el nombre que le diste a tu favorita («Casa», «Trabajo»), y esas primero
      stops = paradas.filter((p) => { const h = textoBusqueda(p), al = mias.get(p.codigo) || ''; return words.every((w) => h.includes(w) || al.includes(w)); })
        .sort((a, b) => Number(mias.has(b.codigo)) - Number(mias.has(a.codigo)));
      if (!stops.length && !(window.LUGARES_SEVILLA || []).some((l) => norm(l[1]).includes(nq))) { stops = paradasConErratas(paradas, words); erratas = stops.length > 0; }
    }
    const lines = lineas.filter((l) => norm(l.numero) === nq || norm(l.numero).startsWith(nq) || (!isNum && norm(l.nombre).includes(nq)));
    sitiosEnPantalla = [];
    const conocidos = isNum ? [] : sitiosConocidos(nq);
    const buscarFuera = !isNum && q.length >= 3 && navigator.onLine !== false && typeof window.buscarLugares === 'function' && !settings.modoSencillo;
    const linesHTML = lines.slice(0, 8).map(filaLinea).join('');
    const stopsHTML = stops.slice(0, 40).map(filaParada).join('');
    const sitiosHTML = conocidos.map(filaSitio).join('');
    const nada = !lines.length && !stops.length && !conocidos.length;
    searchView.innerHTML = nada && !buscarFuera
      ? emptyHTML(ICON.bus, 'Sin resultados', `No hay paradas ni líneas que coincidan con «${esc(q)}». Prueba con el número del poste de la parada o con el nombre de la calle.`)
      : `<div class="stack">${lines.length ? `<h2 class="section-title">Líneas</h2><div class="list">${linesHTML}</div>` : ''}
        ${stops.length ? `<h2 class="section-title">Paradas${stops.length > 40 ? ` (40 de ${stops.length})` : ''}</h2>${erratas ? `<p class="help" style="margin:-6px 0 0">No hay nada con «${esc(q)}»: te enseño lo que se le parece.</p>` : ''}<div class="list">${stopsHTML}</div>` : ''}
        ${buscarFuera || conocidos.length ? `<h2 class="section-title">Sitios y calles</h2><div class="list" id="q-sitios">${sitiosHTML}${buscarFuera ? `<div class="row-flat q-buscando">${cargandoMini()} Buscando sitios y calles…</div>` : ''}</div>` : ''}</div>`;
    if (!buscarFuera) return;
    const my = ++sitiosSeq;
    await new Promise((r) => setTimeout(r, 380));                 // mientras escribes no se pregunta a internet
    if (my !== sitiosSeq || seq !== searchSeq) return;
    let fuera = [];
    try { fuera = await window.buscarLugares(q); } catch { fuera = []; }
    if (my !== sitiosSeq || seq !== searchSeq) return;
    const box = $('#q-sitios', searchView);
    if (!box) return;
    const nuevos = fuera.filter((x) => !conocidos.some((c) => (c.pos && x.pos && haversine(c.pos, x.pos) < 150) || norm(c.nombre) === norm(x.nombre)));
    box.querySelector('.q-buscando')?.remove();
    box.insertAdjacentHTML('beforeend', nuevos.map(filaSitio).join(''));
    if (!box.children.length) {
      if (nada) searchView.innerHTML = emptyHTML(ICON.bus, 'Sin resultados', `No encuentro paradas, líneas ni sitios con «${esc(q)}». Prueba con el número del poste o con el nombre de la calle.`);
      else { box.previousElementSibling?.remove(); box.remove(); }
    }
  } catch (e) {
    if (seq === searchSeq) { searchView.innerHTML = errorHTML(e, 'retry-q'); $('#retry-q').onclick = runSearch; }
  }
}
let searchDebounce;
searchEl.addEventListener('input', () => { clearTimeout(searchDebounce); searchDebounce = setTimeout(runSearch, 120); });
searchEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') searchEl.blur(); if (e.key === 'Escape') clearSearch(); });
searchEl.addEventListener('focus', () => { if (!searchEl.value.trim()) mostrarRecientes(); });
searchEl.addEventListener('blur', () => { setTimeout(() => { if (document.activeElement !== searchEl && !searchView.contains(document.activeElement)) ocultarRecientes(); }, 250); });
$('#q-clear').onclick = () => { clearSearch(); searchEl.focus(); };
function clearSearch() { searchEl.value = ''; runSearch(); }
searchView.addEventListener('pointerdown', () => { clearTimeout(searchDebounce); });
searchView.addEventListener('click', (e) => {
  const r = e.target.closest('[data-rec]');
  if (r) { try { busqRecientes.add(JSON.parse(r.dataset.rec)); } catch { /* nada */ } }
  const si = e.target.closest('[data-sitio]');
  if (si) { const x = sitiosEnPantalla[Number(si.dataset.sitio)]; if (x) fichaSitio(x); return; }
  if (e.target.closest('a[href^="#"]')) { searchEl.value = ''; $('#q-clear').hidden = true; searchView.hidden = true; }
});

/* ================================================================== */
/* Router                                                              */
/* ================================================================== */
/* Transición al abrir una parada o una línea (y al volver): la pantalla entra deslizándose y el nombre de la parada
   «vuela» de la tarjeta al título. La hace el navegador (View Transitions); si no la tiene, se cambia sin más. */
const VT_DETALLE = new Set(['parada', 'linea']);
let conTransicion = false;
function show(name, arg) {
  const usar = typeof document.startViewTransition === 'function' && !settings.menosAnimaciones && !quieto()
    && (VT_DETALLE.has(name) || VT_DETALLE.has(active?.name)) && name !== active?.name;
  if (!usar) { mostrar(name, arg); return; }
  const raiz = document.documentElement;
  raiz.dataset.vt = volviendo ? 'atras' : 'adelante';
  conTransicion = true;
  try {
    const t = document.startViewTransition(() => mostrar(name, arg));
    t.ready.catch(() => {});   // si se cambia de pantalla muy deprisa, el navegador se la salta: no es un error
    t.finished.catch(() => {}).then(() => { delete raiz.dataset.vt; conTransicion = false; });
  } catch { conTransicion = false; mostrar(name, arg); }
}
/* El nombre de la tarjeta que tocas es el que «vuela» hasta el título de la parada */
document.addEventListener('click', (e) => {
  const a = e.target.closest('a.card-head[href^="#parada-"]');
  if (!a) return;
  document.querySelectorAll('[style*="view-transition-name"]').forEach((x) => { x.style.viewTransitionName = ''; });
  const h = a.querySelector('h3, .card-title');
  if (h) h.style.viewTransitionName = 'vt-parada';
}, true);
function mostrar(name, arg) {
  // Al arrancar en #tuano (desde una notificación) su archivo aún no ha cargado: se espera un momento
  if (typeof views[name] !== 'function') { setTimeout(route, 0); return; }
  active.cleanup?.();
  const el = $(`#view-${name}`);
  document.querySelectorAll('.view').forEach((v) => { v.hidden = true; v.dataset.active = ''; });
  if (TABS.includes(name)) {
    lastTab = name;
    document.querySelectorAll('.view-detail').forEach((v) => { v.innerHTML = ''; v.__h = null; });
  }
  el.hidden = false; el.dataset.active = '1';
  try { window.anio?.vista?.(name, arg); } catch { /* nada */ }
  document.body.dataset.view = name;   // para ocultar el buscador en Ajustes (y lo que haga falta por pantalla)
  // Al volver atrás se deja la pantalla donde estaba (p. ej. Ajustes tras mirar Avisos o Tarifas); si no, arriba.
  const yVuelta = volviendo ? (posScroll.get(location.hash || '#favoritas') || 0) : 0;
  if (name !== 'mapa') el.scrollTop = 0;
  document.querySelectorAll('.tabbar a').forEach((a) => { if (a.dataset.tab === lastTab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  active = { name, cleanup: null, refresh: null, rerender: null, back: null };
  const r = views[name](el, arg) || {};
  active.cleanup = r.cleanup; active.refresh = active.refresh || r.refresh; active.back = r.back || null;
  if (!settings.menosAnimaciones && !conTransicion) { el.classList.remove('entrando'); void el.offsetWidth; el.classList.add('entrando'); }
  if (name !== 'mapa' && yVuelta > 0) {
    // Algunas pantallas terminan de pintarse un poco después (favoritas, parada): se reintenta un momento.
    let tocado = false;   // si la persona ya está moviendo la pantalla, no se le corrige
    ['touchstart', 'wheel'].forEach((t) => el.addEventListener(t, () => { tocado = true; }, { once: true, passive: true }));
    const poner = () => { if (!tocado && el.dataset.active === '1' && el.scrollTop < yVuelta - 2) el.scrollTop = yVuelta; };
    poner(); requestAnimationFrame(poner); setTimeout(poner, 150); setTimeout(poner, 500);
  }
}
/* Posición de scroll de cada pantalla, para recuperarla al volver atrás */
const posScroll = new Map();
let volviendo = false;
/* ---------- Botón Atrás de Android ---------- */
const navStack = [];
let ultimoAtras = 0;
window.busSevBack = () => {
  const modal = document.querySelector('.modal-bg');
  if (modal) { modal.remove(); return true; }
  const ov = document.querySelector('.scan-overlay');
  if (ov) { ov.querySelector('button')?.click(); ov.remove(); return true; }
  if (searchEl.value) { clearSearch(); return true; }
  if (!searchView.hidden) { ocultarRecientes(); searchEl.blur(); return true; }
  if (active.back?.()) return true;
  if (navStack.length > 1) { history.back(); return true; }
  if (active.name !== 'favoritas') { location.hash = 'favoritas'; return true; }
  if (Date.now() - ultimoAtras < 2000) return false;
  ultimoAtras = Date.now();
  toast('Pulsa otra vez Atrás para salir');
  return true;
};
function route() {
  routeCount++;
  const hh = location.hash || '#favoritas';
  const saliendo = navStack[navStack.length - 1], vistaAct = document.querySelector('.view[data-active="1"]');
  if (saliendo && vistaAct && saliendo !== hh) posScroll.set(saliendo, vistaAct.scrollTop);
  volviendo = navStack.length > 1 && navStack[navStack.length - 2] === hh;
  if (volviendo) posScroll.delete(saliendo);   // la pantalla de la que se sale ya no se recuerda
  if (navStack.length > 1 && navStack[navStack.length - 2] === hh) navStack.pop();
  else if (navStack[navStack.length - 1] !== hh) navStack.push(hh);
  if (navStack.length > 30) navStack.splice(0, navStack.length - 30);
  document.querySelector('.modal-bg')?.remove();
  window.BusSevBackend?.cancelarFondo?.();   // lo que se buscaba en la pantalla anterior ya no hace falta
  if (searchEl.value) { searchEl.value = ''; $('#q-clear').hidden = true; }
  const h = decodeURIComponent(location.hash.slice(1));
  // Modo sencillo: no hay Mapa, Cerca ni «Cómo llegar»; se redirige a Favoritas.
  if (settings.modoSencillo && (h === 'mapa' || h === 'cerca' || h === 'ruta')) { history.replaceState(null, '', '#favoritas'); return show('favoritas'); }
  let m;
  if ((m = h.match(/^parada-(\d{1,7})$/))) return show('parada', m[1]);
  if ((m = h.match(/^linea-([A-Za-z0-9]{1,8})$/))) return show('linea', m[1]);
  if (h === 'ajustes') return show('ajustes');
  if ((m = h.match(/^ajustes-([a-z]{3,15})$/)) && AJ_CATS.some((k) => k.id === m[1])) return show('ajustes', m[1]);
  if (h === 'ruta') return show('ruta');
  if (h === 'avisos') return show('avisos');
  if (h === 'viaje') return show('viaje');
  if (h === 'tuano') return show('tuano');
  if (h === 'tarifas') return show('tarifas');
  if (TABS.includes(h)) return show(h);
  history.replaceState(null, '', '#favoritas');
  return show('favoritas');
}
$('#btn-refresh').onclick = () => { if (active.refresh) active.refresh(); else toast('Esta pantalla ya está al día'); };
document.querySelectorAll('.tabbar a').forEach((a) => {
  a.addEventListener('click', (e) => { if (location.hash === `#${a.dataset.tab}`) { e.preventDefault(); clearSearch(); route(); } });
});
window.addEventListener('hashchange', route);
window.BusSevBackend?.precalentar?.();   // calienta el token OAuth nada más arrancar, para abrir más rápido
/* El móvil le quitó la gráfica a un mapa y no se la ha devuelto: se vuelve a crear la pantalla */
window.addEventListener('bussev-mapa-perdido', (e) => {
  const bm = e.detail;
  if (bm === mapState.bm) {
    const linea = mapState.linea;
    try { mapState.stopTimer?.(); mapState.line?.stop(); } catch { /* */ }
    try { bm.remove(); } catch { /* */ }
    const cont = $('#map-all'); if (cont) cont.innerHTML = '';
    const sh = $('#map-sheet'); if (sh) sh.hidden = true;
    Object.assign(mapState, { bm: null, me: null, sel: null, pin: null, markers: null, lineMarkers: null, line: null, stopTimer: null, reload: null, linea: null, pending: linea ? linea.numero : null });
  } else { try { bm.remove(); } catch { /* */ } }
  route();
});

