/* BusSev — «El alumbrado»: cada fiesta y cada día señalado de Sevilla es un arco de bombillas en la cabecera de
   Favoritas, con el horario del día en una barra. Todo son dibujos SVG hechos aquí (sin imágenes): una fila de bombillas
   es un trazo de puntos redondos. Las bombillas se encienden una vez al abrir la app y luego no se mueve nada, así que
   no gasta batería. Las fechas están en fechasTematicas() y DIAS_SENALADOS (app.js). */
'use strict';
const LUZ = '#ffe2a3';
const _luz = (d, c = LUZ, w = 4.5, paso = 9.5, halo = true) => `<g class="al-l">${halo ? `<path d="${d}" stroke="${c}" stroke-opacity=".15" stroke-width="${(w * 3.4).toFixed(1)}"/>` : ''}<path d="${d}" stroke="${c}" stroke-width="${w}" stroke-dasharray="0 ${paso}"/></g>`;
const _estrella = (x, y, r, c = LUZ) => {
  let s = '';
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; s += (i ? 'L' : 'M') + (x + Math.cos(a) * q).toFixed(1) + ' ' + (y + Math.sin(a) * q).toFixed(1); }
  return `<path class="al-l" d="${s}z" fill="${c}"/>`;
};
const _vela = (x, y) => `<rect x="${x - 3}" y="${y}" width="6" height="500" rx="1.5" fill="#fff3d6"/><g class="al-l"><path d="M${x} ${y - 15}c5 7 4 13 0 13s-5-6 0-13z" fill="#ffc24d"/><circle cx="${x}" cy="${y - 8}" r="13" fill="#ffc24d" fill-opacity=".16"/></g>`;
const _farolillo = (x, y, r, a, b) => `<g class="al-l"><path d="M${x} ${y - r - 8}V${y - r}" stroke="${LUZ}" stroke-width="1.5"/><circle cx="${x}" cy="${y}" r="${(r * 1.7).toFixed(1)}" fill="${a}" fill-opacity=".16"/><circle cx="${x}" cy="${y}" r="${r}" fill="${a}"/><path d="M${(x - r * 0.92).toFixed(1)} ${(y - r * 0.4).toFixed(1)}H${(x + r * 0.92).toFixed(1)}M${x - r} ${(y + r * 0.08).toFixed(1)}H${x + r}M${(x - r * 0.86).toFixed(1)} ${(y + r * 0.52).toFixed(1)}H${(x + r * 0.86).toFixed(1)}" stroke="${b}" stroke-width="${(r * 0.16).toFixed(1)}"/></g>`;
const _uva = (x, y) => `<g class="al-l"><circle cx="${x}" cy="${y}" r="15" fill="#b7e26a" fill-opacity=".16"/><circle cx="${x}" cy="${y}" r="8" fill="#b7e26a"/></g>`;
// Los pies de los arcos bajan mucho más de lo que se ve: con la letra grande la cabecera crece y no se quedan cortados
const _arco = (m, y, c, w, p, halo) => _luz(`M${m} 700V${y + 98}C${m} ${y + 32} ${m + 76} ${y} 195 ${y}S${390 - m} ${y + 32} ${390 - m} ${y + 98}V700`, c, w, p, halo);

const ESCENAS = {
  navidad: () => _arco(12, 128) + _luz('M70 189L85 158L100 189ZM290 189L305 158L320 189Z', '#7be08f', 3.6, 6.6, false) + _estrella(85, 153, 6) + _estrella(305, 153, 6) + _estrella(195, 122, 15),
  nochebuena: () => _arco(12, 128) + _arco(30, 146, '#f0626c', 4, 12, false) + _luz('M12 226Q21 240 30 232M12 256Q21 270 30 262M12 286Q21 300 30 292M378 226Q369 240 360 232M378 256Q369 270 360 262M378 286Q369 300 360 292', LUZ, 3, 6, false) + _estrella(195, 122, 15) + _estrella(60, 140, 6) + _estrella(330, 140, 6),
  nochevieja: () => {   // las doce uvas
    let s = _luz('M8 700V292A187 176 0 0 1 382 292V700');
    for (let i = 0; i < 12; i++) { const a = Math.PI * (1.02 + i * 0.96 / 11); s += _uva((195 + 168 * Math.cos(a)).toFixed(1), (292 + 156 * Math.sin(a)).toFixed(1)); }
    return s + _estrella(24, 140, 8) + _estrella(366, 140, 8) + _estrella(56, 122, 4) + _estrella(334, 122, 4);
  },
  anonuevo: () => {   // fuegos artificiales
    const f = (x, y, r, c = LUZ) => { let d = ''; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; d += `M${(x + Math.cos(a) * r * 0.3).toFixed(1)} ${(y + Math.sin(a) * r * 0.3).toFixed(1)}L${(x + Math.cos(a) * r).toFixed(1)} ${(y + Math.sin(a) * r).toFixed(1)}`; } return _luz(d, c, 3.6, 7.5, false); };
    return f(195, 134, 24, '#8fd0ff') + f(56, 170, 42) + f(338, 164, 44, '#ff8fb0') + f(22, 244, 24, '#8fd0ff') + f(368, 246, 24);
  },
  reyes: () => {   // las tres coronas
    const c = (x, y, s, k) => _luz(`M${x - 22 * s} ${y + 18 * s}L${x - 26 * s} ${y - 12 * s}L${x - 11 * s} ${y + 3 * s}L${x} ${y - 20 * s}L${x + 11 * s} ${y + 3 * s}L${x + 26 * s} ${y - 12 * s}L${x + 22 * s} ${y + 18 * s}Z`, k, 3.8, 7, false);
    return _luz('M12 700V240C12 176 60 150 120 140') + _luz('M378 700V240C378 176 330 150 270 140') + _estrella(195, 113, 8) + c(195, 146, 1.05, LUZ) + c(58, 204, 0.72, '#ff8fb0') + c(332, 204, 0.72, '#8fd0ff');
  },
  semanasanta: () => {   // un palio: bambalina con flecos, varales y candelería
    let b = 'M0 122H390V136', f = '';
    for (let x = 390; x > 0; x -= 39) b += `Q${x - 19.5} 160 ${x - 39} 136`;
    for (let x = 6; x < 390; x += 6.5) { const k = (x % 39) / 39; f += `M${x} ${(137 + 48 * k * (1 - k)).toFixed(1)}v7`; }
    return `<path d="${b}Z" fill="#5a2f8c"/><path d="${f}" stroke="#e9c46a" stroke-width="2"/>` + _luz('M0 126H390', LUZ, 4, 9.5, false) + '<path d="M8 122V700M382 122V700" stroke="#d9c9a0" stroke-width="5"/>'
      + [[20, 200], [32, 228], [44, 254]].map(([x, y]) => _vela(x, y) + _vela(390 - x, y)).join('');
  },
  feria: () => _arco(34, 134, LUZ) + _arco(49, 149, '#ff6b6b', 4, 12, false)   // la portada, con sus torres y farolillos
    + _luz('M4 700V184L13 156L22 184V700M368 700V184L377 156L386 184V700', '#7be08f', 4, 9, false) + _luz('M10 206H17M10 230H17M10 254H17M10 278H17M373 206H380M373 230H380M373 254H380M373 278H380', LUZ, 3.2, 6.6, false)
    + _estrella(195, 126, 11) + _farolillo(92, 132, 10, '#ff5a5f', '#fff') + _farolillo(298, 132, 10, '#ff5a5f', '#fff') + _farolillo(130, 122, 8, '#fff3d6', '#2f9e57') + _farolillo(260, 122, 8, '#fff3d6', '#2f9e57'),
  halloween: () => _arco(12, 128, '#ff9a3c') + _luz('M10 138q8-20 20-6q5-8 10 0q12-14 20 6M330 138q8-20 20-6q5-8 10 0q12-14 20 6', '#c79bff', 3.5, 6, false) + _luz('M88 170a18 14 0 1 0 .1 0M302 170a18 14 0 1 0 .1 0', '#ff9a3c', 3.6, 6.4, false) + _luz('M88 165V159M302 165V159', '#7be08f', 3.6, 6, false),
  andalucia: () => _arco(10, 122, '#7be08f') + _arco(23, 134, '#ffffff', 4, 9.5, false) + _arco(36, 146, '#7be08f', 4, 9.5, false),
  corpus: () => _luz('M12 700V216C40 216 40 176 78 176S120 146 150 146M378 700V216C350 216 350 176 312 176S270 146 240 146') + _luz('M30 700V240M360 700V240', '#7be08f', 4, 10, false) + _luz('M195 116a20 20 0 1 0 .1 0', LUZ, 4, 7, false) + _luz('M160 136H168M222 136H230M170 111L175 116M220 111L215 116', '#ffffff', 3.6, 6, false),
  vela: () => _luz('M0 150Q60 186 130 146T260 146T390 150') + _farolillo(34, 186, 12, '#ff5a5f', '#fff') + _farolillo(356, 186, 12, '#8fd0ff', '#fff'),
  virgen: () => {   // la corona de estrellas
    let s = _arco(12, 128, '#8fd0ff') + _arco(26, 143, LUZ, 4, 9.5, false);
    for (let i = 0; i < 12; i++) { const a = Math.PI * (1.06 + i * 0.88 / 11); const x = 195 + 157 * Math.cos(a), y = 270 + 114 * Math.sin(a); if (y < 162 || Math.abs(x - 195) > 128) s += _estrella(x, y, 5); }   // sin pisar el nombre
    return s;
  },
};
/* Colores: «g» el suelo de la cabecera (de noche también con el tema claro: las luces se ven encendidas), y los de la app
   mientras dura la fiesta: [acento, acento suave, texto sobre el acento] en claro y en oscuro. «noche»: el tramo nocturno
   de la barra. «baja»: temporadas largas, con la cabecera más corta para no quitar sitio a las paradas. «alto»: el dibujo baja más por el centro y el texto va algo más abajo. */
const _DORADO = (suave) => ['#ffd98c', suave, '#2a1c00'];
const ALUMBRADO = {
  navidad: { t: 'Navidad', g: '#0a2a25', noche: '#f0626c', baja: true, light: ['#0f5c4c', '#dff0ea', '#ffffff'], dark: _DORADO('#143a33') },
  nochebuena: { t: 'Nochebuena', g: '#0a2a25', noche: '#f0626c', light: ['#0f5c4c', '#dff0ea', '#ffffff'], dark: _DORADO('#143a33') },
  papanoel: { t: 'Navidad', escena: 'navidad', g: '#0a2a25', noche: '#f0626c', light: ['#0f5c4c', '#dff0ea', '#ffffff'], dark: _DORADO('#143a33') },
  nochevieja: { t: 'Nochevieja', alto: true, g: '#10182f', noche: '#b7e26a', light: ['#2b4a9b', '#e3e9f8', '#ffffff'], dark: _DORADO('#1c2a52') },
  anonuevo: { t: 'Año Nuevo', g: '#10182f', noche: '#ff8fb0', light: ['#2b4a9b', '#e3e9f8', '#ffffff'], dark: _DORADO('#1c2a52') },
  reyes: { t: 'Reyes', g: '#2b1036', noche: '#ff8fb0', light: ['#7a2a8e', '#f3e3f7', '#ffffff'], dark: _DORADO('#43204f') },
  semanasanta: { t: 'Semana Santa', g: '#1f1038', noche: '#c39be8', boton: 'Ver los desvíos de hoy', light: ['#5b2a86', '#efe6f7', '#ffffff'], dark: ['#e9c46a', '#35205a', '#24123f'] },
  feria: { t: 'Feria de Abril', alto: true, g: '#0d1b3f', noche: '#7be08f', boton: 'Ver los servicios de Feria', light: ['#1d4596', '#e2e9f7', '#ffffff'], dark: _DORADO('#1c2f63') },
  halloween: { t: 'Halloween', g: '#1c0f2b', noche: '#c79bff', baja: true, light: ['#a84700', '#fdebd9', '#ffffff'], dark: ['#ff9a3c', '#3a220d', '#1a0d00'] },
  andalucia: { t: 'Día de Andalucía', alto: true, g: '#07301d', noche: '#7be08f', light: ['#0b7a3b', '#dff3e6', '#ffffff'], dark: ['#7be08f', '#12351f', '#04140a'] },
  corpus: { t: 'Corpus Christi', alto: true, g: '#33121c', noche: '#7be08f', boton: 'Ver los cortes de hoy', light: ['#8a2138', '#f8e4e8', '#ffffff'], dark: _DORADO('#4a1c29') },
  vela: { t: 'Velá de Santa Ana', g: '#0d2342', noche: '#8fd0ff', boton: 'Ver los desvíos en Triana', light: ['#1b5a9b', '#e1edf8', '#ffffff'], dark: _DORADO('#1b3a63') },
  virgen: { t: 'Virgen de los Reyes', alto: true, g: '#101f4a', noche: '#8fd0ff', light: ['#2747a3', '#e3e9f8', '#ffffff'], dark: ['#8fd0ff', '#1b2f66', '#071230'] },
};
/* El dibujo de una fiesta. En la cabecera ocupa todo el ancho; en Ajustes, una miniatura. */
const escenaSVG = (k) => `<svg class="al-luz" viewBox="0 102 390 220" fill="none" stroke-linecap="round" aria-hidden="true">${ESCENAS[ALUMBRADO[k].escena || k]()}</svg>`;

/* ---------- La barra de horario ---------- */
const _hora = (m) => `${Math.floor(m / 60) % 24}:${String(Math.round(m) % 60).padStart(2, '0')}`;
/* De qué hora a qué hora hay autobuses ese día: { dia: [ini, fin], noche: [ini, fin] | null } en minutos (la madrugada
   pasa de 1440). Sale del horario oficial: la hora del medio entre todas las líneas, redondeada a 5 minutos. */
let _servicio = null;
function servicioDelDia(d = new Date()) {
  const clave = claveDia(diaServicio(d)), D = window.BUSSEV_DATA;
  if (_servicio?.clave === clave && _servicio.D === D && _servicio.esp === D?.esp) return _servicio.r;
  const m = (t) => { const x = Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)); return x < 240 ? x + 1440 : x; };
  const medio = (v) => { const o = v.sort((a, b) => a - b); return o.length ? Math.round(o[o.length >> 1] / 5) * 5 : null; };
  const dia = [[], []], noche = [[], []];
  for (const l of D?.lineas || []) {
    const hs = [1, 2].map((s) => horasNormales(l, s, d)).filter((h) => h.ini && h.fin);
    if (!hs.length) continue;
    if (l.nocturna || /^A\d/.test(l.numero)) {   // del Prado sale la primera y la última: la otra cabecera es media hora después
      noche[0].push(Math.min(...hs.map((h) => m(h.ini)))); noche[1].push(Math.min(...hs.map((h) => { const x = m(h.fin); return x < m(h.ini) ? x + 1440 : x; })));
    } else { dia[0].push(...hs.map((h) => m(h.ini))); dia[1].push(...hs.map((h) => m(h.fin))); }
  }
  const R = reglaDia(d), r = { dia: [medio(dia[0]), medio(dia[1])], noche: noche[0].length ? [medio(noche[0]), medio(noche[1])] : null };
  if (R?.desde) r.dia[0] = R.desde;
  if (R?.fin) r.dia[1] = R.fin;
  if (R?.noche) r.noche = [...R.noche];
  if (r.noche && r.noche[1] < r.noche[0]) r.noche[1] += 1440;
  _servicio = { clave, D, esp: D?.esp, r };
  return r;
}
/* La barra: el tramo de día, el de noche y una marca en la hora que es */
function barraDiaHTML(d = new Date(), ahora = new Date()) {
  const s = servicioDelDia(d);
  if (s.dia[0] == null || s.dia[1] == null) return '';
  const de = 240, hasta = Math.max(1680, (s.noche?.[1] || 0) + 30), pc = (x) => Math.round(((x - de) / (hasta - de)) * 1000) / 10;
  const tramo = ([a, b], c) => `<i class="${c}" style="left:${pc(a)}%;width:${(pc(b) - pc(a)).toFixed(1)}%"></i>`;
  const now = minutoServicio(ahora), txtD = `De día, ${_hora(s.dia[0])} a ${_hora(s.dia[1])}`, txtN = s.noche ? `Noche, ${_hora(s.noche[0])} a ${_hora(s.noche[1])}` : '';
  return `<div class="bd" role="img" aria-label="Autobuses de hoy. ${txtD}.${txtN ? ` ${txtN}.` : ''} Ahora son las ${_hora(now)}."><div class="bd-b">${tramo(s.dia, 'bd-d')}${s.noche ? tramo(s.noche, 'bd-n') : ''}<b style="left:${pc(now)}%"></b></div>
    <div class="bd-t"><span>${txtD}</span>${txtN ? `<span>${txtN}</span>` : ''}</div></div>`;
}

/* ---------- La cabecera de Favoritas ---------- */
/* Qué arco toca: el del día señalado o, si no, el de la temática. null = ninguno (temática Normal, Expo 92 o modo sencillo) */
function alumbradoActual() {
  const k = diaEspecial() || tematicaActiva();
  return ALUMBRADO[k] ? k : null;
}
/* Qué servicio hay ese día, en una línea */
function servicioEnUnaLinea(d) {
  const R = reglaDia(d), real = diaServicio(d);
  if (R) return R.noche && claveDia(real) !== claveDia(d) ? `Nocturnas hasta las ${_hora(R.noche[1])}` : R.corto;
  if (esEspecial(tipoHorarioHoy(d))) return 'Horario especial';
  const t = tipoHorarioHoy(d), dia = tipoDia(real);
  return dia === 'festivo' && t === 'dom' ? 'Horario de festivo' : t === 'dom' ? 'Horario de domingo' : t === 'sab' ? 'Horario de sábado' : '';
}
function alumbradoHTML(d = new Date()) {
  const k = alumbradoActual();
  if (!k || settings.felicitaciones === false) return '';
  const A = ALUMBRADO[k], sub = servicioEnUnaLinea(d);
  return `<section class="al${A.baja ? ' al-baja' : ''}${A.alto ? ' al-alto' : ''}${A.t.length > 13 ? ' al-largo' : ''}" style="--al-g:${A.g};--al-n:${A.noche}" data-al="${k}">${escenaSVG(k)}
    <div class="al-tx"><h2>${esc(A.t)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}${A.boton ? `<a class="al-btn" href="#avisos">${esc(A.boton)}</a>` : ''}${barraDiaHTML(d)}</div></section>`;
}
/* Las bombillas se encienden de izquierda a derecha una vez, al abrir la app (y otra si tocas el arco) */
let _encendido = '';
function encender(otraVez = false) {
  const s = document.querySelector('.al');
  if (!s || quieto() || (!otraVez && _encendido === s.dataset.al)) return;
  _encendido = s.dataset.al;
  s.querySelectorAll('.al-l').forEach((e, i) => e.style.setProperty('--i', i));
  s.classList.remove('al-on'); void s.offsetWidth; s.classList.add('al-on');
}
document.addEventListener('click', (e) => { if (e.target.closest('.al') && !e.target.closest('a')) { vibrar(10); encender(true); } });
