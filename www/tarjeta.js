/* BusSev — pestaña Tarjeta.
   - El NFC solo lee el número de serie de la tarjeta (no toca saldo ni claves).
   - El saldo se pide a la web oficial de recargas de TUSSAM desde un navegador interno
     (plugin TussamWeb), igual que al pulsar «Seleccionar» en esa web. */
'use strict';

/* Tipos de tarjeta: diseño propio de BusSev para reconocerlas de un vistazo */
const TIPOS = [
  { id: 'con-transbordo', nombre: 'Saldo con transbordo', re: /\bCT\b|con\s*transbordo/i, colores: ['#c3134f', '#7a0a32'] },
  { id: 'sin-transbordo', nombre: 'Saldo sin transbordo', re: /\bST\b|sin\s*transbordo|bono\S*\s*saldo(?!.*\bCT\b)/i, colores: ['#e5484d', '#8f1d22'] },
  { id: '30-dias', nombre: '30 días', re: /30\s*d[ií]as|abono\s*30|mensual(?!.*estudiante)/i, colores: ['#f08a24', '#d1342f'], foto: true },
  { id: 'anual', nombre: 'Anual', re: /anual/i, colores: ['#f2a65a', '#2bb3a3'], foto: true },
  { id: 'turistica-48h', nombre: 'Turística 48 horas', re: /48\s*h|tur[ií]stic\w*\s*1|1\s*d[ií]a/i, colores: ['#7fae3a', '#3d6a1d'] },
  { id: 'turistica-4d', nombre: 'Turística 4 días', re: /4\s*d[ií]as|tur[ií]stic\w*\s*3|3\s*d[ií]as/i, colores: ['#f08f84', '#a5463e'] },
  { id: 'estudiante-mensual', nombre: 'Estudiante mensual', re: /estudiante\s*mensual/i, colores: ['#6a43d8', '#30187e'], foto: true },
  { id: 'estudiante', nombre: 'Estudiante', re: /estudiant|universitari/i, colores: ['#8a52e8', '#3e1d8f'], foto: true },
  { id: 'joven', nombre: 'Joven', re: /joven/i, colores: ['#0f9f7a', '#055443'], foto: true },
  { id: 'pensionista', nombre: 'Pensionista', re: /pensionista|tercera\s*edad|jubilad|mayor/i, colores: ['#e0a100', '#8a5a00'], foto: true },
  { id: 'solidaria', nombre: 'Solidaria', re: /solidari/i, colores: ['#0b9bb0', '#045764'], foto: true },
];
const tipoPorId = (id) => TIPOS.find((t) => t.id === id) || null;
/* El tipo que dice TUSSAM (por el título) manda; el elegido a mano solo vale si TUSSAM no lo dice */
const tipoDeTarjeta = (c, res) => res?.tipo || c?.ultimo?.tipo || c?.tipo || null;
const tipoDetectado = (c, res) => res?.tipo || c?.ultimo?.tipo || null;
const tipoDeTitulo = (t) => (t ? TIPOS.find((x) => x.re.test(t)) || null : null);
const TIPO_GENERICO = { colores: ['#3a3f4b', '#16181d'] };
/* Solo los bonobús de saldo (con/sin transbordo) llevan saldo monedero.
   Si no sabemos el tipo pero hay saldo real (>0), también lo tratamos como de saldo. */
const TIPOS_SALDO = new Set(['con-transbordo', 'sin-transbordo']);
/* Widget de saldo: lo que enseña de tus primeras tarjetas (el saldo de la última consulta) */
function datosWidgetTarjetas() {
  return tarjeta.list().slice(0, 3).map((c) => {
    const u = c.ultimo || {}, tipoId = tipoDeTarjeta(c, u), tipo = tipoPorId(tipoId)?.nombre || u.titulo || '';
    const con = llevaSaldo(tipoId, u.saldo) && u.saldo != null;
    const precio = window.tarifas?.viaje?.(tipoId)?.precio || 0;
    return { nombre: c.name || tipo || 'Mi tarjeta', saldo: con ? fmtEuro(u.saldo) : u.sinSaldoWeb ? 'Sin saldo web' : '—',
      viajes: con && precio ? Math.max(0, Math.floor(u.saldo / precio + 1e-9)) : -1, tipo, fecha: Number(u.fecha) || 0, color: /^#[0-9a-f]{6}$/i.test(c.color || '') ? c.color : '#D41C2B' };
  });
}
window.datosWidgetTarjetas = datosWidgetTarjetas;
let avisoWidgetT = 0;
function avisarWidgetSaldo() { clearTimeout(avisoWidgetT); avisoWidgetT = setTimeout(() => window.actualizarWidget?.(), 300); }
const llevaSaldo = (tipoId, saldo) => TIPOS_SALDO.has(tipoId) || (!tipoId && saldo != null && saldo > 0);
/* Fechas centinela que TUSSAM usa para «no caduca» / «sin fin» */
const fechaCentinela = (x) => !!x && /(^|\D)31[/-]12[/-]20(63|99)\b/.test(String(x));

const tarjeta = {
  nfc: () => !!window.Capacitor?.isPluginAvailable?.('TarjetaNfc'),
  call: (m, o = {}) => window.Capacitor.nativePromise('TarjetaNfc', m, o),
  numeroDesdeUid(hex) {
    const h = String(hex || '').replace(/[^0-9a-f]/gi, '').toUpperCase();
    if (h.length < 8) throw new Error('Esta tarjeta no es compatible.');
    const rev = h.slice(6, 8) + h.slice(4, 6) + h.slice(2, 4) + h.slice(0, 2);
    return this.numeroVisible(String(parseInt(rev, 16)));
  },
  numeroVisible(input) {   // cálculo tomado de SeviBus (código abierto)
    const p = input.padStart(10, '0');
    const n = Number(p);
    const bin = n.toString(2).padStart(32, '0');
    const b = [0, 8, 16, 24].map((i) => parseInt(bin.slice(i, i + 8), 2));
    const bits = (((b[1] ^ b[0]) ^ b[2]) ^ b[3]).toString(2).padStart(8, '0');
    const shift = n % 7;
    const res = new Array(8);
    for (let i = 1; i <= 8; i++) { let ni = i - shift; if (ni < 0) ni += 8; else if (ni === 0) ni = 8; res[ni - 1] = bits[i - 1]; }
    const sh = res.join('');
    let a = parseInt(sh.slice(0, 4), 2); if (a > 9) a -= 7;
    let c = parseInt(sh.slice(4, 8), 2); if (c > 9) c -= 7;
    return p.slice(0, 5) + `${a}${c}` + p.slice(5, 10);
  },
  fmt: (num) => String(num).replace(/(\d{4})(?=\d)/g, '$1 '),
  /* Hasta cuándo sirve la tarjeta: la caducidad si la hay; si no, el «Válida hasta» del título (Solidaria, Joven…).
     { el: fecha en ms, valida: true si es la validez del título } o null si no hay fecha */
  fin(u) {
    if (!u) return null;
    if (!u.sinCaducidad && u.caducaEl) return { el: u.caducaEl, valida: false };
    if (u.validaHastaEl) return { el: u.validaHastaEl, valida: true };
    return null;
  },
  url: (num) => `https://recargas.tussam.es/TPW/index.html?client_id=APPTUSSAM&id_tarjeta=${encodeURIComponent(num)}`,
  list: () => store.get('cards', []),
  get(num) { return this.list().find((c) => c.num === num) || null; },
  // Si ya estaba, se queda en su sitio (antes subía la primera al guardar); si es nueva, va la primera
  save(card) { const l = this.list(); const i = l.findIndex((c) => c.num === card.num); if (i >= 0) l[i] = card; else l.unshift(card); store.set('cards', l.slice(0, 10)); avisarWidgetSaldo(); },
  move(num, d) { const l = this.list(); const i = l.findIndex((c) => c.num === num); const j = d === 'primera' ? 0 : i + d; if (i < 0 || j < 0 || j >= l.length || i === j) return; const [x] = l.splice(i, 1); l.splice(j, 0, x); store.set('cards', l); },
  update(num, patch) { store.set('cards', this.list().map((c) => (c.num === num ? { ...c, ...patch } : c))); avisarWidgetSaldo(); },
  remove(num) { store.set('cards', this.list().filter((c) => c.num !== num)); this.setFoto(num, ''); this.setFoto(num, '', 'retrato'); avisarWidgetSaldo(); },
  foto(num, cual = 'fondo') {
    try { const f = localStorage.getItem(`bussev.${cual === 'fondo' ? 'foto' : 'retrato'}.${num}`) || ''; return /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(f) ? f : ''; } catch { return ''; }
  },
  setFoto(num, data, cual = 'fondo') {
    try { const k = `bussev.${cual === 'fondo' ? 'foto' : 'retrato'}.${num}`; if (data) localStorage.setItem(k, data); else localStorage.removeItem(k); return true; } catch { return false; }
  },

  /* Consulta a TUSSAM. visible=true abre la página para pasar la comprobación de Cloudflare. */
  async consultar(num, { visible = false } = {}) {
    let html, diag = {};
    // 00) API de TUSSAM (la que usa su app móvil): sin web, sin Cloudflare, con saldo, título y caducidad.
    //     «visible» pide la comprobación de Cloudflare de la web, así que en ese caso se salta.
    if (!visible && window.BusSevBackend?.estadoTarjeta) {
      try {
        const res = this.desdeApi(await window.BusSevBackend.estadoTarjeta(num), num);
        res.diag = { via: 'API de TUSSAM', numero: num };
        return res;
      } catch (e) {
        // El número no existe: no tiene sentido probar las demás vías
        if (e?.status === 400 || e?.status === 404) {
          return { ok: false, saldo: null, titulo: null, tipo: null, caducidad: null, sinCaducidad: false, caducaEl: null, extra: [], sinSaldoWeb: false, numeroOk: false, error: 'TUSSAM no reconoce esta tarjeta. Comprueba el número.', fecha: Date.now(), diag: { via: 'API de TUSSAM', numero: num, api: e.message } };
        }
        diag.api = e?.message || 'no se pudo consultar la API de TUSSAM';
      }
    }
    // 0) Tu propio servidor del saldo, si lo has configurado (es lo más fiable: lo lee desde un servidor, no desde el móvil).
    if (settings.saldoURL && !visible) {
      try {
        const base = settings.saldoURL.replace(/\/+$/, '');
        const r = await fetch(`${base}/saldo/${encodeURIComponent(num)}`, { headers: { Accept: 'application/json' } });
        const j = await r.json().catch(() => ({}));
        if (j.html) { const res = this.interpretar(j.html, num); if (res.ok) { res.diag = { via: 'tu servidor', numero: num }; return res; } }
        diag.servidor = j.error || (j.cloudflare ? 'Cloudflare bloqueó a tu servidor' : 'tu servidor no devolvió el saldo');
      } catch (e) { diag.servidor = 'no se pudo conectar con tu servidor'; }
    }
    if (window.Capacitor?.isPluginAvailable?.('TussamWeb')) {
      // 1) Rápida: sin abrir ninguna web (menos batería y datos). Si TUSSAM no la acepta, 2) navegador interno.
      if (!visible) {
        const d = await window.Capacitor.nativePromise('TussamWeb', 'directo', { numero: num }).catch((e) => ({ error: String(e?.message || e) }));
        const rd = d?.html ? this.interpretar(d.html, num) : null;
        if (rd?.ok) { rd.diag = { via: 'directa', numero: num }; return rd; }
        diag.directa = d?.error ? d.error : `respuestas ${d?.paso1 ?? '-'}/${d?.paso2 ?? '-'}/${d?.codigo ?? '-'}${d?.cloudflare ? ' · Cloudflare' : ''}`;
      }
      try {
        const r = await window.Capacitor.nativePromise('TussamWeb', 'consultar', { numero: num, visible });
        html = r.html;
        diag = { api: diag.api, servidor: diag.servidor, directa: diag.directa, motivo: r.motivo || '', via: r.via || '', boton: !!r.boton, estado: r.estado || '', texto: String(r.diag || '').slice(0, 700), url: String(r.url || '').slice(0, 200), red: String(r.red || '').slice(0, 200) };
      } catch (e) {
        const code = e?.code || (/CLOUDFLARE/.test(String(e?.message)) ? 'CLOUDFLARE' : '');
        throw Object.assign(new Error(e?.message || 'No se ha podido consultar.'), { code });
      }
    } else {
      // Fuera de la app instalada (pruebas en el navegador)
      const r = await fetch(`https://recargas.tussam.es/TPW/Common/cardStatus.do?swNumber=${encodeURIComponent(num)}`, { method: 'POST' });
      html = new TextDecoder('iso-8859-1').decode(await r.arrayBuffer());
    }
    const res = this.interpretar(html, num);
    res.diag = { ...diag, numero: num, html: String(html || '').replace(/\s+/g, ' ').slice(0, 400) };
    return res;
  },
  /* Convierte la respuesta de la API de TUSSAM (estadoTarjeta) al mismo formato que «interpretar» */
  desdeApi(j, num) {
    const titulo = j?.nombreTitulo ? String(j.nombreTitulo).trim() : null;
    const saldo = j?.saldoMonedero != null ? Math.round(Number(j.saldoMonedero)) / 1000 : null;   // viene en milésimas de euro
    const cadRaw = [j?.caducidad, j?.finValidez].find((x) => x && String(x).trim()) || null;
    const sinCad = fechaCentinela(cadRaw) || (!!cadRaw && /sin\s*caducidad/i.test(String(cadRaw)));   // TussApp trata 31/12/2063 como «no caduca»
    const cadTxt = sinCad ? null : cadRaw;
    const f = cadTxt ? String(cadTxt).match(/(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})/) : null;
    const caducaEl = f ? new Date(Number(f[3].length === 2 ? '20' + f[3] : f[3]), Number(f[2]) - 1, Number(f[1])).getTime() : null;
    const extra = [];
    if (j?.saldoViajes != null) extra.push(['Viajes en la tarjeta', String(j.saldoViajes)]);
    if (j?.ultimaOperacion) extra.push(['Última operación', String(j.ultimaOperacion)]);
    // Validez: solo si viene y no es una fecha centinela («hasta» solo si no coincide ya con la caducidad)
    if (j?.inicioValidez && !fechaCentinela(j.inicioValidez)) extra.push(['Válida desde', String(j.inicioValidez)]);
    if (j?.finValidez && !fechaCentinela(j.finValidez) && String(j.finValidez) !== String(cadRaw)) extra.push(['Válida hasta', String(j.finValidez)]);
    if (j?.inicioAmpliacion || j?.finAmpliacion) extra.push(['Ampliación', [j.inicioAmpliacion, j.finAmpliacion].filter(Boolean).join(' – ')]);
    const ok = j?.numeroSerie != null || saldo != null || !!titulo;
    const fv = j?.finValidez && !fechaCentinela(j.finValidez) ? String(j.finValidez).match(/(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})/) : null;
    const validaHastaEl = fv ? new Date(Number(fv[3].length === 2 ? '20' + fv[3] : fv[3]), Number(fv[2]) - 1, Number(fv[1])).getTime() : null;
    return {
      ok, saldo, titulo, tipo: tipoDeTitulo(titulo)?.id || null,
      caducidad: sinCad ? null : cadTxt, sinCaducidad: sinCad, caducaEl, extra, validaHastaEl,
      sinSaldoWeb: ok && saldo == null && !titulo, numeroOk: true,
      error: ok ? null : 'TUSSAM no reconoce esta tarjeta. Comprueba el número.',
      fecha: Date.now(),
    };
  },
  /* Lee el bloque «cardStatus»: <label><b>Saldo monedero:</b></label><span class="cardStatusValue">… */
  interpretar(html, num) {
    const doc = new DOMParser().parseFromString(String(html || ''), 'text/html'); // no ejecuta nada
    const caja = doc.querySelector('#cardStatus') || doc.body;
    const clean = (s) => String(s || '').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
    const datos = [];
    caja?.querySelectorAll('b').forEach((b) => {
      const k = clean(b.textContent).replace(/:$/, '');
      const lab = b.closest('label') || b;
      let v = lab.nextElementSibling;
      while (v && v.tagName === 'BR') v = v.nextElementSibling;
      const val = clean(v?.classList?.contains('cardStatusValue') || v?.tagName === 'SPAN' ? v.textContent : '');
      if (k && val && k.length < 40 && val.length < 120) datos.push([k, val]);
    });
    const find = (re) => datos.find(([k]) => re.test(norm(k)))?.[1] || null;
    const saldoTxt = find(/saldo/);
    const m = saldoTxt?.match(/-?\d+(?:[.,]\d{1,2})?/);
    const saldo = m ? Number(m[0].replace(',', '.')) : null;
    const titulo = find(/titulo|tipo/);
    const cad = find(/caducidad|validez|vigencia/);
    const numero = find(/num|n\W{0,3}m\W*tarjeta|numero/);
    const extra = datos.filter(([k]) => !/saldo|titulo|tipo|caducidad|validez|vigencia|num/.test(norm(k)));
    const reconocida = !!numero && numero.replace(/\D/g, '') === num;
    const ok = saldo != null || !!titulo || reconocida;
    const sinSaldoWeb = ok && saldo == null && !titulo;   // p. ej. Tarjeta Solidaria: «no recargable vía web»
    const sinCad = cad && /sin\s*caducidad/i.test(cad);
    const fecha = cad?.match(/(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})/);
    const caducaEl = fecha ? new Date(Number(fecha[3].length === 2 ? '20' + fecha[3] : fecha[3]), Number(fecha[2]) - 1, Number(fecha[1])).getTime() : null;
    return {
      ok, saldo, titulo, tipo: tipoDeTitulo(titulo)?.id || null, caducidad: cad, sinCaducidad: !!sinCad, caducaEl, extra, sinSaldoWeb,
      numeroOk: !numero || numero.replace(/\D/g, '') === num,
      error: ok ? null : 'TUSSAM no reconoce esta tarjeta. Comprueba el número.',
      fecha: Date.now(),
    };
  },
};

/* ---------- Diseño de la tarjeta ---------- */
function cardBackground(c, tipoId) {
  const foto = c?.num ? tarjeta.foto(c.num) : '';
  const dis = !foto && disenoDe(c);
  if (dis) return `background:${dis.fondo}`;
  if (foto) return `background-image:linear-gradient(180deg, rgb(0 0 0 / .05), rgb(0 0 0 / .55)), url('${foto}');background-size:cover;background-position:center`;
  const col = c?.color ? safeColor(c.color) : null;
  const [a, b] = col ? [col, `color-mix(in srgb, ${col} 45%, #000)`] : (tipoPorId(tipoId)?.colores || TIPO_GENERICO.colores);
  return `background:radial-gradient(120% 90% at 100% 0%, rgb(255 255 255 / .2), transparent 55%), linear-gradient(135deg, ${a}, ${b})`;
}
const ondas = '<svg class="tc-waves" viewBox="0 0 400 250" preserveAspectRatio="none" aria-hidden="true"><path d="M0 190 C 90 150, 170 230, 260 185 S 360 140, 400 165 V250 H0Z" fill="rgb(255 255 255 / .12)"/><path d="M0 215 C 110 185, 200 250, 300 210 S 380 190, 400 200 V250 H0Z" fill="rgb(255 255 255 / .12)"/><circle cx="350" cy="40" r="90" fill="none" stroke="rgb(255 255 255 / .10)" stroke-width="18"/></svg>';
/* ---------- Acabados: brillo holográfico y purpurina ----------
   El brillo son 2–3 capas de arcoíris ya pintadas entre el dibujo y las letras: al mover la luz (con el dedo o
   inclinando el móvil) solo se DESLIZAN, que es lo que el móvil hace más rápido. Quieto, no gasta nada. */
const HOLOS = [['', 'Ninguno'], ['holo', 'Holo'], ['cosmos', 'Cosmos'], ['rayado', 'Rayado'], ['destello', 'Destello'], ['oro', 'Oro']];
/* El dibujo de la tarjeta (los que ya no están, como «Farolillos», pasan a su sustituto) */
const disenoDe = (c) => { const k = window.DISENOS_VIEJOS?.[c?.diseno] || c?.diseno; return (k && window.DISENOS_TARJETA?.[k]) || null; };
const FUERZAS = [[34, 'Suave'], [50, 'Media'], [70, 'Fuerte']];
const fuerzaCercana = (f) => FUERZAS.reduce((m, [v]) => (Math.abs(v - f) < Math.abs(m - f) ? v : m), 50);
const holoDe = (c) => (HOLOS.some(([k]) => k && k === c?.holo) ? c.holo : c?.brillo ? 'holo' : '');   // el brillo de antes pasa a Holo
const fuerzaDe = (c) => Math.max(20, Math.min(90, Number(c?.holoFuerza) || 48));
function holoHTML(k, fuerza) {
  if (!k) return '';
  return `<i class="tc-holo h-${k}" style="--fuerza:${(fuerza / 100).toFixed(2)}" aria-hidden="true"><i class="hf base"><i></i></i><i class="hf fuerte"><b class="foco"><i></i></b></i>${k === 'holo' ? '' : '<i class="hf patron"><b class="malla"><i></i></b></i>'}</i>`;
}
/* Purpurina: destellos diminutos repartidos siempre igual en cada tarjeta (según su número) */
function purpurinaHTML(num) {
  let h = 0;
  for (const ch of String(num)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const rnd = () => { h = (h * 1103515245 + 12345) >>> 0; return (h >>> 8) / 16777216; };
  let out = '';
  for (let i = 0; i < 14; i++) {
    const x = 4 + rnd() * 92, y = 6 + rnd() * 88, t = 3 + rnd() * 9, dur = 4 + rnd() * 5, del = -rnd() * dur;
    out += `<svg class="pp" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;width:${t.toFixed(1)}px;height:${t.toFixed(1)}px;--dur:${dur.toFixed(1)}s;--del:${del.toFixed(1)}s" viewBox="0 0 10 10"><path d="M5 0Q5.6 4.4 10 5Q5.6 5.6 5 10Q4.4 5.6 0 5Q4.4 4.4 5 0z"/></svg>`;
  }
  return `<i class="tc-purp" aria-hidden="true">${out}</i>`;
}
/* Mueve la luz del brillo: x, y de -1 a 1 (dónde «da el sol» sobre la tarjeta).
   En reposo (sin inclinar ni tocar) la luz está arriba a la derecha: brillo discreto que se aviva al moverla. */
const LUZ_REPOSO = [0.95, -0.9];
function luzHolo(raiz, x, y) {
  raiz.querySelectorAll('.tc-holo').forEach((hh) => {
    const w = hh.clientWidth || 320, alto = hh.clientHeight || 200;
    hh.style.setProperty('--fx', `${(-x * w * 0.55).toFixed(1)}px`); hh.style.setProperty('--fy', `${(-y * alto * 0.45).toFixed(1)}px`);
    hh.style.setProperty('--gx', `${(x * w * 0.6).toFixed(1)}px`); hh.style.setProperty('--gy', `${(y * alto * 0.8).toFixed(1)}px`);
  });
}

function tcardHTML(num, c, res, { mini = false } = {}) {
  const tipoId = tipoDeTarjeta(c, res);
  const tipo = tipoPorId(tipoId);
  const saldo = res?.saldo ?? c?.ultimo?.saldo;
  const sinSaldo = (res || c?.ultimo)?.sinSaldoWeb;
  const titulo = tipo?.nombre || res?.titulo || c?.ultimo?.titulo || 'Tarjeta TUSSAM';
  // Solo se enseña el saldo (o «— €») en tarjetas de saldo; en abonos/pases no, para que no salga «— €»
  const mostrarSaldo = llevaSaldo(tipoId, saldo);
  const saldoHTML = mostrarSaldo && saldo != null ? `<div class="tc-saldo">${fmtEuro(saldo)}</div>`
    : sinSaldo ? '<div class="tc-saldo tc-dim tc-sinsaldo">Sin saldo en la web</div>'
    : mostrarSaldo ? '<div class="tc-saldo tc-dim">— €</div>'
    : '';
  const foto = tarjeta.foto(num);
  const dis = !foto && disenoDe(c);
  const marco = c?.marco && (window.MARCOS_TARJETA || []).some(([k]) => k === c.marco) ? c.marco : '';
  // Número tapado (•••• 1234) si lo has pedido, para enseñar el móvil sin que se vea entero
  const numTxt = c?.ocultarNum ? `•••• •••• ${String(num).slice(-4)}` : tarjeta.fmt(num);
  const holo = holoDe(c);
  return `<div class="tcard${mini ? ' mini' : ''}${marco ? ' con-marco' : ''}${holo ? ' con-holo' : ''}${dis ? ` con-diseno${dis.claro ? ' dis-claro' : ''}` : ''}" style="${cardBackground(c || { num }, tipoId)}">
    ${foto ? '' : dis ? (dis.svg || '') : ondas}
    ${holoHTML(holo, fuerzaDe(c))}${c?.purpurina ? purpurinaHTML(num) : ''}
    ${marco ? `<i class="tc-marco mk-${marco}" aria-hidden="true"></i>` : ''}
    <div class="tc-top"><span class="tc-brand">${iconoSitioSVG(c?.emoji, 'tc-emoji ico-sitio')}${esc(c?.name || titulo)}</span>${ICON.nfc}</div>
    <div class="tc-mid">${saldoHTML}
      <div class="tc-tipo">${esc(c?.name ? titulo : (res?.titulo || c?.ultimo?.titulo || titulo))}</div></div>
    <div class="tc-num">${esc(numTxt)}</div></div>`;
}
function leerFoto(file) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type) || file.size > 25 * 1024 * 1024) { reject(new Error('Elige una imagen de menos de 25 MB.')); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 900 / Math.max(img.width, img.height));
      const cv = document.createElement('canvas');
      cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      resolve(cv.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('No se ha podido abrir la imagen.')); };
    img.src = url;
  });
}
const haceCuanto = (t) => {
  if (!t) return '';
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'ahora mismo';
  if (m < 60) return `hace ${m} min`;
  if (m < 1440) return `hace ${Math.round(m / 60)} h`;
  return `el ${new Date(t).toLocaleDateString('es-ES')}`;
};
/* De dónde salió el saldo: solo se dice si lo apuntaste tú a mano (de dónde lo saca la app no hace falta verlo) */
const viaLegible = (v) => {
  if (v === 'manual') return 'apuntado a mano';
  return '';
};

/* ---------- Historial del saldo ----------
   Cada consulta con saldo deja un punto [fecha, saldo] (solo si ha cambiado: entre medias el saldo es el mismo).
   Con lo que baja (las subidas son recargas) se calcula cuánto gastas al día y cuándo te quedarías a cero. */
const HIST_MAX = 200;
function historialDe(c) {
  const h = Array.isArray(c?.historial) ? c.historial.filter((x) => Array.isArray(x) && Number.isFinite(x[0]) && Number.isFinite(x[1])) : [];
  if (!h.length && Number.isFinite(c?.ultimo?.saldo) && Number(c?.ultimo?.fecha) > 0) h.push([Number(c.ultimo.fecha), c.ultimo.saldo]);
  return h.sort((a, b) => a[0] - b[0]);
}
function conPunto(c, t, saldo) {
  const h = historialDe(c);
  if (!Number.isFinite(saldo)) return h;
  const ult = h.at(-1);
  if (ult && Math.abs(ult[1] - saldo) < 0.005) return h;             // igual que antes: no hace falta otro punto
  if (ult && t - ult[0] < 60_000) h.pop();                           // dos consultas seguidas: vale la última
  h.push([t, Math.round(saldo * 100) / 100]);
  return h.slice(-HIST_MAX);
}
/* Gasto medio al día (últimas 6 semanas) y día en que te quedas sin saldo */
function previsionSaldo(h, ahora = Date.now()) {
  if (!h.length) return null;
  const saldo = h.at(-1)[1];
  const desde = ahora - 42 * 86400_000;
  const pts = h.filter((x) => x[0] >= desde);
  const base = pts.length && pts[0] !== h[0] ? [h[h.indexOf(pts[0]) - 1], ...pts] : pts;   // con el punto de antes, para no perder la primera bajada
  let gasto = 0, recargas = 0;
  for (let i = 1; i < base.length; i++) { const d = base[i - 1][1] - base[i][1]; if (d > 0) gasto += d; else recargas += -d; }
  const inicio = Math.max(base[0]?.[0] ?? ahora, desde);
  const dias = (ahora - inicio) / 86400_000;
  if (gasto <= 0 || dias < 2) return { saldo, gasto, recargas, alDia: null };
  const alDia = gasto / dias;
  const quedan = saldo / alDia;
  return { saldo, gasto, recargas, alDia, quedan, fecha: saldo > 0 ? ahora + quedan * 86400_000 : ahora };
}
function previsionHTML(p) {
  if (!p) return '';
  if (p.alDia == null) return '<p class="sg-prev">Cuando hayas consultado la tarjeta unos días, aquí verás cuánto gastas y cuándo te quedarías sin saldo.</p>';
  const semana = fmtEuro(p.alDia * 7);
  if (p.saldo <= 0) return `<p class="sg-prev mal">Ya no te queda saldo. Gastas unos <b>${semana} a la semana</b>.</p>`;
  if (p.quedan > 120) return `<p class="sg-prev">Gastas unos <b>${semana} a la semana</b>: tienes saldo para más de 4 meses.</p>`;
  const f = new Date(p.fecha);
  const dia = f.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
  const pronto = p.quedan < 4;
  return `<p class="sg-prev${pronto ? ' mal' : ''}">A tu ritmo (unos <b>${semana} a la semana</b>), te quedas sin saldo ${p.quedan < 1 ? '<b>hoy o mañana</b>' : `hacia el <b>${dia}</b>`}.${pronto ? ' Recarga antes.' : ''}</p>`;
}
/* Gráfica: escalones (el saldo no cambia entre consultas), recargas en verde y gastos en rojo.
   Al pasar el dedo por encima, arriba se lee el saldo de ese día y qué pasó (ver tocarGrafica). */
const fechaCorta = (t) => new Date(t).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }).replace('.', '');
function graficaSaldoHTML(h, color) {
  if (h.length < 2) return '';
  const ahora = Date.now();
  const t0 = Math.max(h[0][0], ahora - 90 * 86400_000);
  const vis = h.filter((x) => x[0] >= t0);
  const antes = h.filter((x) => x[0] < t0).at(-1);
  const pts = antes ? [[t0, antes[1]], ...vis] : vis;
  if (pts.length < 2 && !antes) return '';
  const W = 320, H = 136, L = 34, R = 10, T = 16, B = 24;
  const max = Math.max(1, ...pts.map((x) => x[1])) * 1.12;
  const X = (t) => L + ((t - t0) / Math.max(1, ahora - t0)) * (W - L - R);
  const Y = (v) => T + (1 - v / max) * (H - T - B);
  let d = `M${X(pts[0][0]).toFixed(1)} ${Y(pts[0][1]).toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) d += ` H${X(pts[i][0]).toFixed(1)} V${Y(pts[i][1]).toFixed(1)}`;
  d += ` H${X(ahora).toFixed(1)}`;
  const area = `${d} V${Y(0)} H${X(pts[0][0]).toFixed(1)} Z`;
  const cambios = pts.slice(1).map((x, i) => [x, x[1] - pts[i][1]]).filter(([, dif]) => Math.abs(dif) > 0.005);
  const marcas = [0, max / 1.12 / 2, max / 1.12].map((v) => `<text x="${L - 5}" y="${(Y(v) + 3.5).toFixed(1)}" text-anchor="end">${Math.round(v)} €</text><line x1="${L}" x2="${W - R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/>`).join('');
  // Cinco fechas repartidas por el eje (no solo el principio y hoy)
  const n = (ahora - t0) / 86400_000 >= 8 ? 4 : 1;
  const fechas = Array.from({ length: n + 1 }, (_, k) => {
    const t = t0 + ((ahora - t0) * k) / n, x = X(t).toFixed(1);
    return `<line class="sg-tic" x1="${x}" x2="${x}" y1="${H - B}" y2="${H - B + 3}"/><text x="${x}" y="${H - 7}" text-anchor="${k === 0 ? 'start' : k === n ? 'end' : 'middle'}">${k === n ? 'Hoy' : fechaCorta(t)}</text>`;
  }).join('');
  const datos = esc(JSON.stringify({ t0, ahora, max, W, L, R, T, B, H, pts }));
  return `<figure class="saldo-graf" style="--c:${color}" data-sg="${datos}">
      <div class="sg-lect" aria-live="polite"><b class="sg-val">${fmtEuro(pts.at(-1)[1])}</b><span class="sg-dia">Hoy</span><small class="sg-que">Pasa el dedo por la gráfica</small></div>
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Saldo en los últimos ${Math.round((ahora - t0) / 86400_000)} días">
      <g class="sg-ejes">${marcas}${fechas}</g>
      <path class="sg-area" d="${area}"/><path class="sg-linea" d="${d}"/>
      ${cambios.map(([x, dif]) => dif > 0
        ? `<g class="sg-recarga"><circle cx="${X(x[0]).toFixed(1)}" cy="${Y(x[1]).toFixed(1)}" r="3.6"/><text x="${X(x[0]).toFixed(1)}" y="${(Y(x[1]) - 7).toFixed(1)}" text-anchor="middle">+${Math.round(dif)} €</text></g>`
        : `<circle class="sg-gasto" cx="${X(x[0]).toFixed(1)}" cy="${Y(x[1]).toFixed(1)}" r="2.6"/>`).join('')}
      <circle class="sg-hoy" cx="${X(ahora).toFixed(1)}" cy="${Y(pts.at(-1)[1]).toFixed(1)}" r="4"/>
      <g class="sg-cursor" hidden><line class="sg-cl" y1="${T - 6}" y2="${H - B}"/><circle class="sg-cc" r="6.5"/></g></svg><div class="sg-burbuja" hidden></div></figure>`;
}
/* Dedo sobre la gráfica: el saldo de ese día y, si estás encima de un cambio, la recarga o el gasto */
function tocarGrafica(fig) {
  if (!fig || fig.__sg) return;
  fig.__sg = true;
  let g; try { g = JSON.parse(fig.dataset.sg); } catch { return; }
  const svg = fig.querySelector('svg'), cur = fig.querySelector('.sg-cursor'), cl = fig.querySelector('.sg-cl'), cc = fig.querySelector('.sg-cc');
  const val = fig.querySelector('.sg-val'), dia = fig.querySelector('.sg-dia'), que = fig.querySelector('.sg-que');
  const burbuja = fig.querySelector('.sg-burbuja');
  const X = (t) => g.L + ((t - g.t0) / Math.max(1, g.ahora - g.t0)) * (g.W - g.L - g.R);
  const Y = (v) => g.T + (1 - v / g.max) * (g.H - g.T - g.B);
  const precio = Number(fig.closest('[data-precio]')?.dataset.precio) || 0;
  const mover = (e) => {
    const r = svg.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * g.W;
    const t = Math.min(g.ahora, Math.max(g.t0, g.t0 + ((px - g.L) / (g.W - g.L - g.R)) * (g.ahora - g.t0)));
    let i = 0; while (i + 1 < g.pts.length && g.pts[i + 1][0] <= t) i++;
    const v = g.pts[i][1];
    cur.removeAttribute('hidden');
    cl.setAttribute('x1', X(t)); cl.setAttribute('x2', X(t)); cc.setAttribute('cx', X(t)); cc.setAttribute('cy', Y(v));
    val.textContent = fmtEuro(v); dia.textContent = fechaCorta(t);
    // Burbuja encima del punto (el dedo tapa la gráfica): saldo y día, sin salirse por los lados
    const fr = fig.getBoundingClientRect();
    const bx = r.left - fr.left + (X(t) / g.W) * r.width, by = r.top - fr.top + (Y(v) / g.H) * r.height;
    burbuja.hidden = false;
    burbuja.innerHTML = `${fmtEuro(v)}<small>${fechaCorta(t)}</small>`;
    const mitad = burbuja.offsetWidth / 2;
    burbuja.style.left = `${Math.min(fr.width - mitad, Math.max(mitad, bx))}px`;
    burbuja.style.top = `${Math.max(0, by - 14)}px`;
    const k = g.pts.findIndex((p, j) => j > 0 && Math.abs(X(p[0]) - X(t)) < 6 && Math.abs(p[1] - g.pts[j - 1][1]) > 0.005);
    que.className = 'sg-que';
    if (k > 0) {
      const dif = g.pts[k][1] - g.pts[k - 1][1];
      que.classList.add(dif > 0 ? 'sube' : 'baja');
      que.textContent = dif > 0 ? `Recarga de ${fmtEuro(dif)} el ${fechaCorta(g.pts[k][0])}`
        : `Gastaste ${fmtEuro(-dif)}${precio ? ` (unos ${Math.max(1, Math.round(-dif / precio))} viajes)` : ''} hasta el ${fechaCorta(g.pts[k][0])}`;
    } else que.textContent = 'Saldo de ese día';
  };
  const fin = () => { burbuja.hidden = true; cur.setAttribute('hidden', ''); val.textContent = fmtEuro(g.pts.at(-1)[1]); dia.textContent = 'Hoy'; que.className = 'sg-que'; que.textContent = 'Pasa el dedo por la gráfica'; };
  svg.addEventListener('pointerdown', (e) => { try { svg.setPointerCapture(e.pointerId); } catch { /* nada */ } mover(e); });
  svg.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || svg.hasPointerCapture?.(e.pointerId)) mover(e); });
  svg.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') fin(); });
  svg.addEventListener('pointercancel', fin);
  svg.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') fin(); });
}
/* Movimientos: cada recarga (cuánto y qué día) y cada gasto (cuánto y entre qué días; el saldo solo se sabe al consultar) */
function movimientosHTML(h, precio, todos = false) {
  const m = h.slice(1).map((x, i) => [x[0], x[1] - h[i][1], h[i][0]]).filter(([, d]) => Math.abs(d) > 0.005).reverse();
  if (!m.length) return '';
  const dia = (t) => new Date(t).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
  const filas = (todos ? m : m.slice(0, 6)).map(([t, d, ta]) => d > 0
    ? `<li class="mv-r"><i aria-hidden="true">+</i><span>Recarga<small>${dia(t)}</small></span><b>+${fmtEuro(d)}</b></li>`
    : `<li class="mv-g"><i aria-hidden="true">−</i><span>Gasto${precio ? ` · unos ${Math.max(1, Math.round(-d / precio))} ${Math.round(-d / precio) > 1 ? 'viajes' : 'viaje'}` : ''}<small>${fechaCorta(ta) === fechaCorta(t) ? `El ${fechaCorta(t)}` : `Entre el ${fechaCorta(ta)} y el ${fechaCorta(t)}`}</small></span><b>−${fmtEuro(-d)}</b></li>`).join('');
  return `<div class="movs"><h3>Movimientos</h3><ul>${filas}</ul>${!todos && m.length > 6 ? `<button type="button" class="btn ghost sm" data-movs-todos>Ver los ${m.length}</button>` : ''}</div>`;
}
function historialSaldoHTML(c, precio = 0, todos = false) {
  const h = historialDe(c);
  if (!h.length) return '';
  const color = /^#[0-9a-f]{6}$/i.test(c.color || '') ? c.color : 'var(--accent)';
  const p = previsionSaldo(h);
  return `<div class="set-group saldo-hist" data-precio="${precio || ''}"><h3>Tu saldo</h3>${graficaSaldoHTML(h, color)}${previsionHTML(p)}
    <p class="small muted" style="margin:6px 0 0">Se apunta cada vez que consultas la tarjeta. TUSSAM tarda hasta 24 h en descontar los viajes.</p></div>
    ${movimientosHTML(h, precio, todos) ? `<div class="set-group">${movimientosHTML(h, precio, todos)}</div>` : ''}`;
}
window.saldoHist = { historialDe, conPunto, previsionSaldo, graficaSaldoHTML, historialSaldoHTML, movimientosHTML };

/* Guarda el resultado de una consulta en la tarjeta y lanza los avisos */
function aplicarConsulta(num, res) {
  const c = tarjeta.get(num);
  if (!c || !res?.ok) return;
  try { window.anio?.apuntar?.('tarjeta'); window.anio?.saldo?.(c.ultimo?.saldo, res.saldo); } catch { /* nada */ }
  tarjeta.update(num, {
    historial: conPunto(c, Number(res.fecha) || Date.now(), typeof res.saldo === 'number' ? res.saldo : NaN),
    ultimo: { saldo: res.saldo, tipo: res.tipo, titulo: res.titulo, caducidad: res.caducidad, caducaEl: res.caducaEl, sinCaducidad: res.sinCaducidad, sinSaldoWeb: !!res.sinSaldoWeb, fecha: res.fecha, via: res.manual ? 'manual' : (res.diag?.via || null), extra: res.extra || [], validaHastaEl: res.validaHastaEl || null },
    // si TUSSAM dice el tipo, se quita el que se hubiera elegido a mano
    ...(res.tipo ? { tipo: '' } : {}),
  });
  window.avisosTarjeta?.comprobar(num);
}

/* ---------- Vista ---------- */
/* Último estado del NFC que se ha visto: al volver a la pestaña (p. ej. desde Tarifas) su aviso sale ya pintado
   desde el principio, así la pantalla no da un salto cuando aparece y vuelve a su sitio a la primera */
let nfcUltimo = null;
views.tarjeta = (el) => {
  let ultIncl = null;   // última inclinación del móvil (para el brillo holográfico)
  let detalle = null;   // { num, res, loading, err, code }
  let pestana = 'resumen', verTodos = false;   // pestaña abierta dentro de la tarjeta
  let lectorActivo = false, dead = false;
  const alCambiarNfc = (e) => {
    if (dead || detalle) return;
    const on = !!e?.activado;
    const box = $('#nfc-estado', el);
    if (on) { vibrar(20); armarLector(); } else if (box) { lectorActivo = false; box.innerHTML = nfcEstadoHTML('off'); bindNfc(); }
  };
  window.addEventListener('bussevNfc', alCambiarNfc);
  const alTarifas = () => { if (!dead && detalle) pintar(); };
  window.addEventListener('bussev-tarifas', alTarifas);
  window.tarifas?.cargar().catch(() => null);
  function bindNfc() { $('#nfc-ajustes', el)?.addEventListener('click', () => tarjeta.call('ajustesNfc').catch(() => toast('Abre los ajustes del móvil y enciende el NFC.'))); }

  /* Lector NFC activo mientras la pestaña esté abierta */
  async function armarLector() {
    if (dead || !tarjeta.nfc() || lectorActivo) return;
    let st = { disponible: true, activado: true };
    try { st = await tarjeta.call('estado'); } catch { /* seguimos */ }
    const box = $('#nfc-estado', el);
    if (!st.disponible) { if (box) box.innerHTML = nfcEstadoHTML('no'); return; }
    if (!st.activado) { if (box) { box.innerHTML = nfcEstadoHTML('off'); bindNfc(); } return; }
    if (box) box.innerHTML = nfcEstadoHTML('on');
    lectorActivo = true;
    try {
      const r = await tarjeta.call('leer');
      lectorActivo = false;
      if (dead) return;
      vibrar(60);
      abrir(tarjeta.numeroDesdeUid(r.uid), { consultar: true });
    } catch (e) {
      lectorActivo = false;
      if (dead || e?.code === 'CANCELADO' || /Cancelado/.test(e?.message)) return;
      if (e?.code === 'NFC_OFF') { const b = $('#nfc-estado', el); if (b) { b.innerHTML = nfcEstadoHTML('off'); bindNfc(); } return; }
      toast(textoError(e, 'No se ha podido leer la tarjeta. Prueba otra vez.'));
    }
    setTimeout(armarLector, 600);
  }
  function nfcEstadoHTML(st) {
    nfcUltimo = st;
    if (st === 'on') return `<div class="nfc-pill on"><span class="nfc-ic nfc-scan">${ICON.nfc}<i></i><i></i><i></i></span><div><b>Acerca tu tarjeta</b><small>Apóyala detrás del móvil para ver su saldo</small></div></div>`;
    if (st === 'off') return `<div class="nfc-pill"><span class="nfc-ic">${ICON.nfc}</span><div><b>NFC apagado</b><small>Actívalo y acerca tu tarjeta</small></div><button class="nfc-act" type="button" id="nfc-ajustes">Activar</button></div>`;
    return '';   // sin NFC: nada que decir (se añade por su número)
  }

  async function consultar(num, { visible = false } = {}) {
    detalle = { ...(detalle?.num === num ? detalle : {}), num, loading: true, err: null, code: null };
    pintar();
    try {
      const res = await tarjeta.consultar(num, { visible });
      if (dead) return;
      detalle = { num, res, loading: false };
      if (res.ok) { aplicarConsulta(num, res); store.set('cfPendiente', false); }
    } catch (e) {
      if (dead) return;
      if (e.code === 'CANCELADO') { detalle = { ...detalle, loading: false }; pintar(); return; }
      if (e.code === 'CLOUDFLARE') store.set('cfPendiente', true);
      detalle = { ...detalle, loading: false, code: e.code, err: e.code === 'CLOUDFLARE' ? 'TUSSAM pide una comprobación de seguridad antes de enseñar el saldo.' : textoError(e, 'No se ha podido consultar.') };
    }
    pintar();
  }
  /* «Actualizar» de la portada: consulta la tarjeta que se ve SIN entrar en ella; el icono gira mientras tanto.
     Si TUSSAM pide la comprobación de seguridad, entonces sí se abre la tarjeta para hacerla. */
  async function actualizarAqui() {
    const c = tarjeta.list()[activa];
    const b = $('#t-act', el);
    if (!c || !b || b.classList.contains('girando')) return;
    b.classList.add('girando'); b.setAttribute('aria-busy', 'true');
    try {
      const res = await tarjeta.consultar(c.num, {});
      if (dead) return;
      if (res.ok) { aplicarConsulta(c.num, res); store.set('cfPendiente', false); toast('Tarjeta actualizada'); pintar(); return; }
      toast(res.error || 'No se ha podido consultar la tarjeta.');
    } catch (e) {
      if (dead) return;
      if (e.code === 'CLOUDFLARE') { store.set('cfPendiente', true); abrir(c.num, { consultar: true }); return; }
      if (e.code !== 'CANCELADO') toast(textoError(e, 'No se ha podido consultar la tarjeta.'));
    }
    if (b.isConnected) { b.classList.remove('girando'); b.removeAttribute('aria-busy'); }
  }
  /* Como la app oficial: abre la web de recargas en el navegador. (Ya no se pregunta el saldo al volver.) */
  function abrirOficial(num) {
    openWeb(tarjeta.url(num));
  }
  function abrir(num, { consultar: c = false } = {}) {
    pestana = 'resumen'; verTodos = false;
    detalle = { num, res: null, loading: false };
    pintar();
    el.scrollTop = 0;
    if (c || !tarjeta.get(num)?.ultimo) consultar(num);
  }

  function detalleHTML() {
    const { num, res, loading, err, code } = detalle;
    const c = tarjeta.get(num);
    const u = res?.ok ? res : c?.ultimo;
    const filas = [];
    const tipoId = tipoDeTarjeta(c, u);
    if (u) {
      // El saldo solo tiene sentido en bonobús de saldo; en abonos/pases no se muestra
      if (llevaSaldo(tipoId, u.saldo)) filas.push(['Saldo', u.saldo != null ? fmtEuro(u.saldo) : '—']);
      else if (u.sinSaldoWeb) filas.push(['Saldo', 'TUSSAM no lo muestra']);
      filas.push(['Tipo', tipoPorId(tipoId)?.nombre || u.titulo || '—']);
      if (u.titulo && tipoPorId(tipoId)) filas.push(['Título en TUSSAM', u.titulo]);
      filas.push(['Caducidad', u.sinCaducidad ? 'No caduca' : (u.caducidad || '—')]);
    }
    filas.push(['Número', tarjeta.fmt(num)]);
    for (const [k, v] of (res?.ok ? res.extra : u?.extra) || []) filas.push([k, v]);
    // Viajes que quedan: solo en los bonobús de saldo (con y sin transbordo), con el precio actual de TUSSAM
    const infoViaje = window.tarifas?.viaje(tipoId) || null;
    const precio = infoViaje?.precio || 0;
    const viajes = precio && u?.saldo != null ? Math.max(0, Math.floor(u.saldo / precio + 1e-9)) : null;
    const bajo = c?.avisoSaldo?.on && u?.saldo != null && u.saldo < Number(c.avisoSaldo.importe || 0);
    return `<div class="detail-head" style="margin-bottom:4px"><button class="back-btn" type="button" id="t-back" aria-label="Volver">${ICON.back}</button><div class="grow"><h2>${esc(c?.name || 'Tu tarjeta')}</h2><p>${u?.fecha ? `Actualizada ${haceCuanto(u.fecha)}${viaLegible(res?.diag?.via || u?.via) ? ` · ${viaLegible(res?.diag?.via || u?.via)}` : ''}` : 'Sin consultar todavía'}</p></div>
      ${c ? `<button class="btn-mas" type="button" id="t-menu" aria-label="Más opciones">${ICON.mas}</button>` : ''}</div>
      <div class="tflip" id="t-flip"><div class="tgiro">${tcardHTML(num, c, res?.ok ? res : null)}${reversoHTML(num, c, u, tipoId, viajes)}</div></div>
      <p class="tflip-pista small muted">Toca la tarjeta para darle la vuelta${holoDe(c) ? ' · pasa el dedo para mover el brillo' : ''}</p>
      ${loading ? cargandoHTML('Consultando tu tarjeta en TUSSAM…', 'Puede tardar unos segundos.') : ''}
      ${bajo ? `<div class="alert warn">Te queda poco saldo: menos de ${fmtEuro(Number(c.avisoSaldo.importe))}.</div>` : ''}
      ${viajes != null && viajes <= 2 && !u?.sinSaldoWeb ? `<div class="alert warn">${viajes === 0 ? 'Te has quedado sin viajes. Recarga antes de montar.' : viajes === 1 ? 'Te queda 1 viaje: con esto no llegas a la vuelta. Recarga pronto.' : 'Te quedan 2 viajes: justo para ir y volver una vez. Recarga pronto.'}</div>` : ''}
      ${u?.sinSaldoWeb ? '<div class="alert info">TUSSAM no muestra el saldo de esta tarjeta porque no se recarga por internet (por ejemplo, la Tarjeta Solidaria). Sí puedes ver aquí su caducidad.</div>' : ''}
      ${err ? `<div class="set-group"><h3>${code === 'CLOUDFLARE' ? 'Hace falta una comprobación' : 'No se ha podido consultar'}</h3><p>${esc(err)}</p>
        ${code === 'CLOUDFLARE' ? '<button class="btn" type="button" id="t-cf">Hacer la comprobación</button>' : '<button class="btn" type="button" id="t-again2">Reintentar</button>'}
        <button class="btn ghost" type="button" data-web>Abrir la web de TUSSAM</button></div>` : ''}
      ${res && !res.ok && !err ? `<div class="set-group"><h3>No he podido leer el saldo</h3>
        <p>${res.diag?.motivo === 'TIEMPO' ? 'La web de TUSSAM no ha llegado a enseñar los datos de la tarjeta.' : esc(res.error)}</p>
        <p>Comprueba que el número de arriba es el mismo que pone detrás de tu tarjeta.</p>
        <div class="btn-row"><button class="btn" type="button" id="t-again2">Reintentar</button><button class="btn ghost" type="button" id="t-ver">Ver la consulta en pantalla</button></div>
        <details open><summary class="small">Detalles para enviar a quien te ayuda con la app</summary><div class="raw">${esc([
          `Número: ${res.diag?.numero || num}`,
          `Motivo: ${res.diag?.motivo || 'respuesta sin datos'} · Estado: ${res.diag?.estado || '-'} · Vía: ${res.diag?.via || '-'} · Botón «Seleccionar»: ${res.diag?.boton ? 'sí' : 'no encontrado'}`,
          `Dirección: ${res.diag?.url || '-'} · Red: ${res.diag?.red || 'sin errores'}`,
          `API de TUSSAM: ${res.diag?.api || 'sin respuesta'}`,
          `Tu servidor del saldo: ${settings.saldoURL ? (res.diag?.servidor || 'sin respuesta') : 'no configurado'}`,
          `Consulta rápida: ${res.diag?.directa || '-'}`,
          `Página: ${res.diag?.texto || '(vacía)'}`,
          `Respuesta: ${res.diag?.html || '(vacía)'}`,
        ].join('\n'))}</div></details></div>` : ''}
      ${(() => {
        // Pestañas: Resumen (datos y botones), Saldo (gráfica y movimientos) y Avisos. Solo las que tengan algo.
        const conHist = !!(c && llevaSaldo(tipoId, u?.saldo) && !u?.sinSaldoWeb && historialDe(c).length);
        const avisos = c ? avisosHTML(c, u) : '';
        const tabs = [['resumen', 'Resumen'], ...(conHist ? [['saldo', 'Saldo']] : []), ...(avisos ? [['avisos', 'Avisos']] : [])];
        if (!tabs.some(([k]) => k === pestana)) pestana = 'resumen';
        const resumen = `<div class="kv">${filas.map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}
        ${precio ? `<div><span>Cada viaje cuesta</span><b>${fmtEuro(precio)}${infoViaje.conDescuento ? ` <small class="muted">(con descuento; sin él ${fmtEuro(infoViaje.normal)})</small>` : ''}</b></div>` : ''}
        ${viajes != null ? `<div><span>Viajes que te quedan</span><b>${viajes} ${viajes === 1 ? 'viaje' : 'viajes'}</b></div>` : ''}</div>
      <div class="t-acciones">
        <button class="t-acc" type="button" id="t-again" ${loading ? 'disabled' : ''}><i aria-hidden="true">${ICON.actualizar}</i>Actualizar</button>
        <button class="t-acc" type="button" id="t-oficial"><i aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9Z"/></svg></i>Web de TUSSAM</button>
        ${c ? `<button class="t-acc" type="button" id="t-edit"><i aria-hidden="true">${ICON.edit}</i>Personalizar</button>` : `<button class="t-acc" type="button" id="t-save"><i aria-hidden="true">${ICON.star}</i>Guardar</button>`}
      </div>
      <p class="small muted" style="margin:0">«Web de TUSSAM» abre la web de recargas con tu tarjeta, por si quieres recargar o ver el saldo oficial. TUSSAM tarda hasta 24 h en descontar viajes y sumar recargas.</p>
      ${c ? '' : '<p class="small muted" style="margin:0">Guárdala para verla siempre aquí y activar avisos de saldo bajo y de caducidad.</p>'}`;
        const cuerpo = pestana === 'saldo' ? historialSaldoHTML(c, precio, verTodos) : pestana === 'avisos' ? avisos : resumen;
        return `${tabs.length > 1 ? `<div class="seg t-tabs" role="tablist" aria-label="Datos de la tarjeta">${tabs.map(([k, t]) => `<button type="button" role="tab" data-tab-t="${k}" aria-selected="${k === pestana}" aria-pressed="${k === pestana}">${t}</button>`).join('')}</div>` : ''}
      <div class="t-panel" role="tabpanel">${cuerpo}</div>`;
      })()}`;
  }
  /* El reverso: banda magnética, saldo, viajes que quedan y caducidad (del color de la tarjeta, oscurecido) */
  function reversoHTML(num, c, u, tipoId, viajes) {
    const saldo = llevaSaldo(tipoId, u?.saldo) && u?.saldo != null ? fmtEuro(u.saldo) : u?.sinSaldoWeb ? 'No se ve en la web' : '—';
    const fin = tarjeta.fin(u);
    const cad = fin?.valida ? new Date(fin.el).toLocaleDateString('es-ES') : u?.sinCaducidad ? 'No caduca' : (u?.caducidad || '—');
    const tipo = tipoPorId(tipoId)?.nombre || u?.titulo || 'Tarjeta TUSSAM';
    return `<div class="tcard tc-reverso" style="${cardBackground(c || { num }, tipoId)}" aria-hidden="true">
      <div class="rv-top"><span>${esc(c?.name || tipo)}</span><span>${esc(c?.ocultarNum ? `•••• ${String(num).slice(-4)}` : tarjeta.fmt(num))}</span></div>
      <div class="rv-saldo"><small>SALDO</small><b>${esc(saldo)}</b></div>
      <div class="rv-panel">${viajes != null ? `<div><small>VIAJES QUE TE QUEDAN</small><b>${viajes}</b></div>` : `<div><small>TIPO</small><b>${esc(tipo)}</b></div>`}<div><small>${fin?.valida ? 'VÁLIDA HASTA' : 'CADUCA'}</small><b>${esc(cad)}</b></div></div></div>`;
  }
  function avisosHTML(c, u) {
    const s = c.avisoSaldo || { on: false, importe: 3 };
    const k = c.avisoCaducidad || { on: false, dias: [15, 3] };
    const sinCad = u?.sinCaducidad;
    const tipoId = tipoDeTarjeta(c, u);
    const conSaldo = llevaSaldo(tipoId, u?.saldo) && !u?.sinSaldoWeb;   // solo bonobús de saldo
    // Saldo bajo: solo si la tarjeta lleva saldo
    const grupoSaldo = conSaldo ? `
      <div class="set-group">
        <div class="switch-row"><div><h3>Saldo bajo</h3><p>Te aviso cuando el saldo baje de la cantidad que elijas.</p></div><input class="switch" type="checkbox" id="av-s" ${s.on ? 'checked' : ''} aria-label="Aviso de saldo bajo"></div>
        <div class="field" ${s.on ? '' : 'hidden'} id="av-s-box"><label for="av-s-imp">Avisarme si baja de</label>
          <div class="chips-wrap">${[2, 3, 5, 10].map((v) => `<button class="chip" type="button" data-imp="${v}" aria-pressed="${Number(s.importe) === v}">${v} €</button>`).join('')}
          <input id="av-s-imp" class="mini-input" inputmode="decimal" aria-label="Otra cantidad" placeholder="Otra" value="${[2, 3, 5, 10].includes(Number(s.importe)) ? '' : String(s.importe || '').replace('.', ',')}"></div></div>
      </div>` : '';
    // Caducidad: solo si la tarjeta caduca de verdad (hay una fecha). Sin fecha (o «no caduca») no se muestra el aviso.
    const fin = tarjeta.fin(u);
    const grupoCad = !fin ? '' : `
      <div class="set-group">
        <div class="switch-row"><div><h3>${fin.valida ? 'Validez' : 'Caducidad'}</h3><p>${fin.valida ? `Tu título vale hasta el ${new Date(fin.el).toLocaleDateString('es-ES')}` : `Caduca el ${new Date(fin.el).toLocaleDateString('es-ES')}`}. Te aviso con antelación.</p></div>
          <input class="switch" type="checkbox" id="av-c" ${k.on ? 'checked' : ''} aria-label="Recordatorio de caducidad"></div>
        <div class="field" ${k.on ? '' : 'hidden'} id="av-c-box"><label>Avisarme antes</label>
          <div class="chips-wrap">${[30, 15, 7, 3, 1].map((d) => `<button class="chip" type="button" data-dia="${d}" aria-pressed="${(k.dias || []).includes(d)}">${d === 1 ? '1 día' : d + ' días'}</button>`).join('')}</div></div>
      </div>`;
    if (!grupoSaldo && !grupoCad) return '';
    return `<div class="tc-avisos"><h2 class="section-title">Avisos</h2>${grupoSaldo}${grupoCad}</div>`;
  }
  let activa = 0;   // tarjeta que se ve en la portada
  /* Recuadros con lo más importante de la tarjeta que tienes delante */
  function resumenHTML(c) {
    if (!c) return '';
    const u = c.ultimo;
    if (!u?.fecha) return `<button type="button" class="t-res-vacio" data-open="${esc(c.num)}">Toca para consultarla</button>`;
    const tipoId = tipoDeTarjeta(c, u);
    const precio = window.tarifas?.viaje?.(tipoId)?.precio || 0;
    const conSaldo = llevaSaldo(tipoId, u.saldo) && u.saldo != null && !u.sinSaldoWeb;
    const viajes = conSaldo && precio ? Math.max(0, Math.floor(u.saldo / precio + 1e-9)) : null;
    const t1 = viajes != null ? ['Viajes que quedan', String(viajes)] : conSaldo ? ['Saldo', fmtEuro(u.saldo)] : ['Tipo', tipoPorId(tipoId)?.nombre || u.titulo || 'Tarjeta TUSSAM'];
    // Segundo recuadro: en las de saldo, lo que cuesta cada viaje; en las demás, hasta cuándo vale (si TUSSAM lo dice)
    const fin = tarjeta.fin(u);
    const t2 = conSaldo && precio ? ['Cada viaje', fmtEuro(precio)]
      : fin?.valida ? ['Válida hasta', new Date(fin.el).toLocaleDateString('es-ES')]
        : ['Caduca', u.sinCaducidad ? 'No caduca' : (u.caducidad || '—')];
    const bajo = c.avisoSaldo?.on && u.saldo != null && u.saldo < Number(c.avisoSaldo.importe);
    return `<div class="t-res">${[t1, t2].map(([k, v]) => `<div><small>${k}</small><b>${esc(v)}</b></div>`).join('')}</div>
      <p class="t-res-pie">${bajo ? '<b class="t-bajo">⚠ Saldo bajo</b> · ' : ''}Actualizada ${haceCuanto(u.fecha)}</p>`;
  }
  function inicioHTML() {
    const cards = tarjeta.list();
    const cf = store.get('cfPendiente', false);
    if (activa >= cards.length) activa = 0;
    const acc = (id, ic, t, href) => href ? `<a class="t-acc" href="${href}"><i aria-hidden="true">${ic}</i>${t}</a>` : `<button class="t-acc" type="button" id="${id}"><i aria-hidden="true">${ic}</i>${t}</button>`;
    const euro = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M17 6.5a6.5 6.5 0 1 0 0 11M5 10.5h8M5 13.5h8"/></svg>';
    const mas = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';
    return `<div class="page-head"><h1>Tarjeta</h1><p>Saldo y caducidad de tus tarjetas TUSSAM.</p></div>
      ${tarjeta.nfc() ? `<div id="nfc-estado" class="nfc-box">${nfcUltimo ? nfcEstadoHTML(nfcUltimo) : ''}</div>` : ''}
      ${cf ? '<div class="alert warn">TUSSAM pidió una comprobación la última vez. Abre una tarjeta y pulsa «Hacer la comprobación».</div>' : ''}
      ${cards.length ? `<div class="carrusel t-cartera">${cards.map((c) => `<button class="card-btn" type="button" data-open="${esc(c.num)}" aria-label="${esc(c.name || 'Tarjeta')} ${esc(tarjeta.fmt(c.num))}">
          ${tcardHTML(c.num, c, null, { mini: true })}</button>`).join('')}</div>
        ${cards.length > 1 ? `<div class="t-puntos" aria-hidden="true">${cards.map((_, i) => `<i class="${i === activa ? 'on' : ''}"></i>`).join('')}</div>` : ''}
        <div id="t-resumen">${resumenHTML(cards[activa])}</div>`
      : `<div class="empty" style="padding:16px">${ICON.nfc}<h2>Añade tu tarjeta</h2><p>${tarjeta.nfc() ? 'Acércala al móvil o escribe su número.' : 'Escribe el número que tiene detrás.'}</p></div>`}
      <div class="t-acciones">${acc('t-add', mas, 'Añadir')}${acc('', euro, 'Tarifas', '#tarifas')}${cards.length ? acc('t-act', ICON.actualizar, 'Actualizar') : ''}</div>
      ${window.pasaporte?.entradaHTML?.() || ''}`;
  }
  function pintar() {
    if (dead) return;
    el.innerHTML = `<div class="stack view-anim">${detalle ? detalleHTML() : inicioHTML()}</div>`;
    requestAnimationFrame(() => luzHolo(el, ...(ultIncl || LUZ_REPOSO)));
    if (!detalle) {
      if (tarjeta.nfc()) { if (lectorActivo) $('#nfc-estado', el).innerHTML = nfcEstadoHTML('on'); else armarLector(); }
      bindNfc();
      el.querySelectorAll('[data-open]').forEach((b) => { b.onclick = () => abrir(b.dataset.open); });
      // Al deslizar: los puntos y los datos de abajo son los de la tarjeta que se ve
      const car = $('.t-cartera', el);
      if (car) {
        const cards = tarjeta.list();
        if (activa) car.scrollLeft = car.children[activa]?.offsetLeft - car.offsetLeft || 0;
        let raf = 0;
        car.addEventListener('scroll', () => { if (raf) return; raf = requestAnimationFrame(() => {
          raf = 0;
          const w = car.children[0]?.getBoundingClientRect().width || 1;
          const i = Math.max(0, Math.min(cards.length - 1, Math.round(car.scrollLeft / (w + 12))));
          if (i === activa) return;
          activa = i;
          el.querySelectorAll('.t-puntos i').forEach((p, k) => p.classList.toggle('on', k === i));
          const r = $('#t-resumen', el); if (r) { r.innerHTML = resumenHTML(cards[i]); r.querySelectorAll('[data-open]').forEach((b) => { b.onclick = () => abrir(b.dataset.open); }); }
        }); }, { passive: true });
      }
      $('#t-act', el)?.addEventListener('click', actualizarAqui);
      $('#t-add', el).onclick = anadirManual;
      return;
    }
    const num = detalle.num;
    $('#t-back', el).onclick = cerrarDetalle;
    $('#t-again', el)?.addEventListener('click', () => consultar(num));
    $('#t-again2', el)?.addEventListener('click', () => consultar(num));
    $('#t-cf', el)?.addEventListener('click', () => consultar(num, { visible: true }));
    $('#t-ver', el)?.addEventListener('click', () => consultar(num, { visible: true }));
    el.querySelectorAll('[data-web]').forEach((b) => { b.onclick = () => abrirOficial(num); });
    $('#t-oficial', el)?.addEventListener('click', () => abrirOficial(num));
    el.querySelectorAll('[data-tab-t]').forEach((b) => { b.onclick = () => { if (pestana === b.dataset.tabT) return; pestana = b.dataset.tabT; vibrar(8); pintar(); }; });
    $('[data-movs-todos]', el)?.addEventListener('click', () => { verTodos = true; pintar(); });
    el.querySelectorAll('.saldo-graf[data-sg]').forEach(tocarGrafica);
    $('#t-save', el)?.addEventListener('click', () => editCard(num, true));
    $('#t-edit', el)?.addEventListener('click', () => editCard(num));
    $('#t-menu', el)?.addEventListener('click', () => menuTarjeta(num));
    girarConDedo($('#t-flip', el));
    // avisos
    const c = tarjeta.get(num);
    if (!c) return;
    const guardarAv = (patch) => { tarjeta.update(num, patch); window.avisosTarjeta?.comprobar(num); };
    const avS = $('#av-s', el);
    if (avS) avS.onchange = async (e) => {
      if (e.target.checked && !(await window.avisos?.permisoOk?.())) { e.target.checked = false; return; }
      guardarAv({ avisoSaldo: { ...(c.avisoSaldo || { importe: 3 }), on: e.target.checked } }); pintar();
    };
    el.querySelectorAll('[data-imp]').forEach((b) => { b.onclick = () => { guardarAv({ avisoSaldo: { on: true, importe: Number(b.dataset.imp) } }); pintar(); }; });
    $('#av-s-imp', el)?.addEventListener('change', (e) => { const v = Number(String(e.target.value).replace(',', '.')); if (v > 0 && v < 500) { guardarAv({ avisoSaldo: { on: true, importe: Math.round(v * 100) / 100 } }); pintar(); } });
    const avC = $('#av-c', el);
    if (avC) avC.onchange = async (e) => {
      if (e.target.checked && !(await window.avisos?.permisoOk?.())) { e.target.checked = false; return; }
      guardarAv({ avisoCaducidad: { ...(c.avisoCaducidad || { dias: [15, 3] }), on: e.target.checked } }); pintar();
    };
    el.querySelectorAll('[data-dia]').forEach((b) => { b.onclick = () => {
      const d = Number(b.dataset.dia); const set = new Set(c.avisoCaducidad?.dias || [15, 3]);
      if (set.has(d)) set.delete(d); else set.add(d);
      guardarAv({ avisoCaducidad: { on: true, dias: [...set].sort((x, y) => y - x) } }); pintar();
    }; });
  }
  function cerrarDetalle() { detalle = null; pintar(); }
  /* Tocar: da la vuelta. Arrastrar: la tarjeta se inclina un poco y la luz del brillo sigue al dedo. */
  let girada = false;
  function girarConDedo(caja) {
    if (!caja) return;
    const giro = caja.firstElementChild;
    girada = false;
    let ini = null, raf = 0, pend = null;
    const poner = (rx, ry) => { giro.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${(girada ? 180 : 0) + ry}deg)`; };
    const pintarDedo = () => { raf = 0; if (!pend) return; const [x, y] = pend; poner(-y * 9, (girada ? -1 : 1) * x * 12); luzHolo(caja, girada ? -x : x, y); };
    const pos = (e) => { const r = caja.getBoundingClientRect(); return [Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1)), Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1))]; };
    caja.addEventListener('pointerdown', (e) => { ini = { x: e.clientX, y: e.clientY, t: Date.now(), mov: false }; });
    caja.addEventListener('pointermove', (e) => {
      if (!ini) return;
      if (!ini.mov && Math.hypot(e.clientX - ini.x, e.clientY - ini.y) > 8) { ini.mov = true; giro.classList.add('viva'); try { caja.setPointerCapture(e.pointerId); } catch { /* nada */ } }
      if (!ini.mov) return;
      pend = pos(e); if (!raf) raf = requestAnimationFrame(pintarDedo);
    });
    const soltar = (e) => {
      if (!ini) return;
      const toque = !ini.mov && Date.now() - ini.t < 600 && e.type === 'pointerup';
      ini = null; pend = null; giro.classList.remove('viva');
      if (toque) { girada = !girada; vibrar(12); }
      poner(0, 0);
      luzHolo(caja, ...(ultIncl || LUZ_REPOSO));
    };
    caja.addEventListener('pointerup', soltar); caja.addEventListener('pointercancel', soltar);
  }
  function anadirManual() {
    openModal(`<h2>Añadir tarjeta</h2><p class="help">Escribe el número que tiene la tarjeta en la parte de atrás (12 dígitos).</p>
      <form id="am-form" class="field" novalidate><label for="am-num">Número de tarjeta</label>
      <input id="am-num" inputmode="numeric" autocomplete="off" maxlength="15" placeholder="0000 0000 0000">
      <button class="btn" type="submit">Consultar saldo</button></form>`, (m, close) => {
      const inp = $('#am-num', m);
      inp.addEventListener('input', () => { inp.value = tarjeta.fmt(inp.value.replace(/\D/g, '').slice(0, 12)); });
      setTimeout(() => inp.focus(), 50);
      $('#am-form', m).onsubmit = (e) => {
        e.preventDefault();
        const num = inp.value.replace(/\D/g, '');
        if (num.length !== 12) { toast('El número tiene 12 dígitos. Revísalo en la parte de atrás.'); return; }
        close(); abrir(num, { consultar: true });
      };
    });
  }
  function menuTarjeta(num) {
    openModal(`<h2>${esc(tarjeta.get(num)?.name || 'Tarjeta')}</h2>
      <div class="stack"><button class="btn ghost block" type="button" id="mt-edit">Personalizar</button>
      <button class="btn ghost block" type="button" id="mt-web">Abrir la web de TUSSAM</button>
      <button class="btn danger block" type="button" id="mt-del">Borrar tarjeta</button></div>`, (m, close) => {
      $('#mt-edit', m).onclick = () => { close(); editCard(num); };
      $('#mt-web', m).onclick = () => { close(); openWeb(tarjeta.url(num)); };
      $('#mt-del', m).onclick = () => { close(); window.avisosTarjeta?.cancelarTodo(num); tarjeta.remove(num); toast('Tarjeta borrada'); detalle = null; pintar(); };
    });
  }
  const ICONOS_TARJETA = ['tarjeta', 'bus', 'persona', 'corazon', 'casa', 'trabajo', 'uni', 'cole', 'compras', 'deporte', 'ocio', 'estrella', 'huella', 'aeropuerto', 'cafe', 'bici', 'musica'];
  const COLORES_TARJETA = ['#FF7A59', '#8BC34A', '#9B1C3A'];   // coral, lima y granate (solo para tarjetas)
  function editCard(num, nueva = false) {
    const prev = tarjeta.get(num);
    const c = prev || { num, name: '', color: '', tipo: '' };
    const d = { color: c.color || '', emoji: claveIcono(c.emoji), diseno: window.DISENOS_VIEJOS?.[c.diseno] || c.diseno || '', marco: c.marco || '', ocultarNum: !!c.ocultarNum,
      holo: holoDe(c), holoFuerza: fuerzaCercana(fuerzaDe(c)), purpurina: !!c.purpurina };
    const detect = tipoDetectado(c, detalle?.res?.ok ? detalle.res : null);   // si TUSSAM dice el tipo, no se puede cambiar
    const originalFondo = tarjeta.foto(num);
    const D = window.DISENOS_TARJETA || {}, MC = window.MARCOS_TARJETA || [];
    const res = detalle?.res?.ok ? detalle.res : null;
    const actual = (m) => ({ ...c, name: $('#c-name', m).value, ...d, pegatinas: [], tipo: detect ? '' : (c.tipo || '') });
    const preview = (m) => { $('#c-prev', m).innerHTML = tcardHTML(num, actual(m), res, { mini: true }); };
    const varias = tarjeta.list().length > 1 && !nueva;
    const ok = '<span class="sel-ok" aria-hidden="true"></span>';
    // Fondo de las miniaturas de marco: la propia tarjeta (su color o su tipo), sin dibujo
    // Las miniaturas de los marcos llevan la tarjeta tal como está: su foto, su dibujo o su color
    const fondoMini = () => cardBackground({ ...c, color: d.color, diseno: d.diseno }, tipoDeTarjeta(c, res));
    // Foto de fondo: con foto, su vista previa y «Cambiar foto» / «Quitar»; sin foto, un botón para elegirla
    const fotoBoxHTML = () => { const f = tarjeta.foto(num); return f
      ? `<div class="fb-prev" style="background-image:url('${f}')"><span>Tu foto</span></div><div class="fb-btns"><label class="btn ghost" for="c-foto">Cambiar foto</label><button class="btn ghost fb-quitar" type="button" id="c-sinfoto">Quitar</button></div>`
      : '<label class="btn ghost block fb-elegir" for="c-foto">Elegir foto</label>'; };
    const svgIco = (dd) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${dd}</svg>`;
    openModal(`<div class="pz-top">
        <div class="pz-tit"><h2>${nueva ? 'Guardar tarjeta' : 'Personalizar tarjeta'}</h2><span class="pz-sub">${esc(tarjeta.fmt(num))}</span></div>
        <div class="pz-prev tc-prev" id="c-prev" inert></div>
        <div class="seg pz-tabs" role="tablist"><button type="button" data-tab="tarjeta" aria-pressed="true">Tarjeta</button><button type="button" data-tab="diseno" aria-pressed="false">Diseño</button><button type="button" data-tab="marco" aria-pressed="false">Marco</button><button type="button" data-tab="brillo" aria-pressed="false">Brillo</button></div>
      </div>
      <div class="pz-panel" data-panel="tarjeta">
        <section class="pz-sec"><h3>Nombre</h3><input id="c-name" maxlength="24" placeholder="Por ejemplo: Mía, Mamá, Trabajo" value="${esc(c.name || '')}"></section>
        <section class="pz-sec"><h3>Icono</h3><div class="ico-picks"><button type="button" class="ico-pick" data-cem="" aria-pressed="${!d.emoji}" aria-label="Sin icono"><span class="ico-sitio">${svgIco('<circle cx="12" cy="12" r="8"/><path d="M6.5 17.5l11-11"/>')}</span></button>${ICONOS_TARJETA.map((k) => `<button type="button" class="ico-pick" data-cem="${k}" aria-pressed="${d.emoji === k}" aria-label="${ICONOS_SITIO[k][0]}" title="${ICONOS_SITIO[k][0]}">${iconoSitioSVG(k)}</button>`).join('')}</div></section>
        <section class="pz-sec"><h3>Color</h3>${swatchesHTML(d.color, 'data-cc', COLORES_TARJETA)}<p class="help">Sin color, se usa el de su tipo de tarjeta.</p></section>
        <section class="pz-sec"><h3>Opciones</h3><div class="opt-tiles">
          <button type="button" class="opt-tile" data-opt="ocultarNum" aria-pressed="${d.ocultarNum}"><span class="opt-ic">${svgIco('<path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.5"/><path d="M4 20L20 4"/>')}</span><span class="opt-tx"><b>Ocultar el número</b><small>Solo se ven los 4 últimos (•••• 1234)</small></span>${ok}</button>
        </div></section>
        ${varias ? `<section class="pz-sec"><h3>Orden <span class="orden-pos" id="c-pos"></span></h3>
          <div class="ord-tira" id="c-tira" aria-hidden="true"></div><div class="t-puntos ord-puntos" id="c-ptos" aria-hidden="true"></div>
          <div class="ord-btns"><button class="btn ghost" type="button" data-cmv="-1">‹ Antes</button><button class="btn ghost" type="button" data-cmv="1">Después ›</button></div>
          <button class="ord-primera" type="button" data-cmv="primera">Ponerla la primera</button></section>` : ''}
      </div>
      <div class="pz-panel" data-panel="diseno" hidden>
        <section class="pz-sec"><h3>Sevilla</h3><div class="dis-tiles">
          <button type="button" class="dis-tile" data-dis="" aria-pressed="${!d.diseno}"><span class="dis-mini nada"><span>Sin dibujo</span></span><span class="est-n">Liso</span>${ok}</button>
          ${Object.entries(D).map(([k, x]) => `<button type="button" class="dis-tile" data-dis="${k}" aria-pressed="${d.diseno === k}"><span class="dis-mini" style="background:${x.fondo}">${x.svg}</span><span class="est-n">${esc(x.nombre)}</span>${ok}</button>`).join('')}
        </div></section>
        <section class="pz-sec"><h3>Foto de fondo</h3><p class="help">Pon una foto tuya en lugar del dibujo. Se guarda solo en este móvil.</p>
          <div id="c-fotobox">${fotoBoxHTML()}</div><input id="c-foto" type="file" accept="image/*" hidden></section>
      </div>
      <div class="pz-panel" data-panel="brillo" hidden>
        <section class="pz-sec"><h3>Brillo holográfico</h3><p class="help">Como el de las cartas coleccionables: se mueve al pasar el dedo por la tarjeta o al inclinar el móvil.</p>
          <div class="dis-tiles">${HOLOS.map(([k, n]) => `<button type="button" class="dis-tile" data-hl="${k}" aria-pressed="${d.holo === k}">${k ? `<span class="dis-mini hl-mini">${holoHTML(k, 56)}</span>` : '<span class="dis-mini nada"><span>Sin brillo</span></span>'}<span class="est-n">${n}</span>${ok}</button>`).join('')}</div></section>
        <section class="pz-sec" id="c-fuerza" ${d.holo ? '' : 'hidden'}><h3>Intensidad</h3>
          <div class="seg">${FUERZAS.map(([v, n]) => `<button type="button" data-hf="${v}" aria-pressed="${fuerzaCercana(d.holoFuerza) === v}">${n}</button>`).join('')}</div></section>
        <section class="pz-sec pz-purp"><div class="pp-fila"><span class="pp-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3q1 7 8 9-7 1-8 9-1-8-8-9 7-2 8-9z" fill="currentColor"/></svg></span>
            <div><h3>Purpurina</h3><p class="help" style="margin:0">Destellos diminutos que se encienden de vez en cuando.</p></div>
            <input class="switch" type="checkbox" id="c-purp" ${d.purpurina ? 'checked' : ''} aria-label="Purpurina"></div>
          <div class="pp-prev${d.purpurina ? ' on' : ''}" id="c-pprev" style="${fondoMini()}" aria-hidden="true">${purpurinaHTML('muestra' + num)}</div></section>
      </div>
      <div class="pz-panel" data-panel="marco" hidden>
        <section class="pz-sec"><h3>Marco</h3><div class="mk-tiles">${MC.map(([k, nn]) => `<button type="button" class="mk-tile" data-mc="${k}" aria-pressed="${d.marco === k}"><span class="mk-mini">${k ? `<i class="tc-marco mk-${k}"></i>` : ''}</span><span class="est-n">${nn}</span>${ok}</button>`).join('')}</div></section>
      </div>
      <div class="actions pz-acc"><button class="btn ghost" type="button" id="c-cancel">Cancelar</button><button class="btn" type="button" id="c-ok">Guardar</button></div>`,
    (m, close) => {
      m.classList.add('pz');
      const minis = () => {
        const dis = !tarjeta.foto(num) && d.diseno && D[d.diseno];
        const arte = dis ? dis.svg.replace('class="tc-arte"', 'class="tc-arte mk-arte"') : '';
        m.querySelectorAll('.mk-mini').forEach((x) => { const k = x.parentElement.dataset.mc; x.style.cssText = fondoMini(); x.innerHTML = arte + (k ? `<i class="tc-marco mk-${k}"></i>` : ''); });
      };
      const minisHolo = () => {
        const f = fondoMini(), dis = !tarjeta.foto(num) && d.diseno && D[d.diseno];
        const arte = dis ? dis.svg.replace('class="tc-arte"', 'class="tc-arte mk-arte"') : '';
        m.querySelectorAll('.hl-mini').forEach((x) => { x.style.cssText = f; x.querySelector('.mk-arte')?.remove(); if (arte) x.insertAdjacentHTML('afterbegin', arte); });
        luzHolo(m.querySelector('[data-panel="brillo"]'), 0.35, -0.3);
      };
      /* Cambiar el brillo sin volver a dibujar la tarjeta (con una foto de fondo, redibujar parpadea) */
      const acabado = () => {
        const tc = $('#c-prev .tcard', m);
        if (!tc) { preview(m); return; }
        tc.querySelectorAll('.tc-holo, .tc-purp').forEach((x) => x.remove());
        tc.classList.toggle('con-holo', !!d.holo);
        const ref = tc.querySelector('.tc-marco') || tc.querySelector('.tc-top');
        ref.insertAdjacentHTML('beforebegin', holoHTML(d.holo, d.holoFuerza) + (d.purpurina ? purpurinaHTML(num) : ''));
      };
      minis(); minisHolo(); preview(m);
      // En la vista previa la luz se pasea sola, para que veas el brillo mientras eliges
      const t0 = performance.now();
      const paseo = (t) => {
        if (!m.isConnected) return;
        const sg = (t - t0) / 1000;
        if (d.holo) luzHolo($('#c-prev', m), Math.sin(sg * 0.9) * 0.85, Math.sin(sg * 1.3 + 1) * 0.55);
        requestAnimationFrame(paseo);
      };
      requestAnimationFrame(paseo);
      m.querySelectorAll('[data-hl]').forEach((b) => { b.onclick = () => {
        d.holo = b.dataset.hl; marcar('[data-hl]', 'hl', d.holo); $('#c-fuerza', m).hidden = !d.holo; vibrar(10); acabado();
      }; });
      m.querySelectorAll('[data-hf]').forEach((b) => { b.onclick = () => {
        d.holoFuerza = Number(b.dataset.hf); marcar('[data-hf]', 'hf', b.dataset.hf); vibrar(10);
        $('#c-prev .tc-holo', m)?.style.setProperty('--fuerza', (d.holoFuerza / 100).toFixed(2));
      }; });
      $('#c-purp', m).onchange = (e) => { d.purpurina = e.target.checked; $('#c-pprev', m)?.classList.toggle('on', d.purpurina); vibrar(10); acabado(); };
      $('#c-name', m).oninput = () => preview(m);
      const marcar = (sel, attr, val) => m.querySelectorAll(sel).forEach((x) => x.setAttribute('aria-pressed', x.dataset[attr] === val));
      m.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => {
        marcar('[data-tab]', 'tab', b.dataset.tab);
        m.querySelectorAll('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== b.dataset.tab; });
      }; });
      m.querySelectorAll('[data-cem]').forEach((b) => { b.onclick = () => { d.emoji = b.dataset.cem; marcar('[data-cem]', 'cem', d.emoji); vibrar(10); preview(m); }; });
      m.querySelectorAll('[data-dis]').forEach((b) => { b.onclick = () => { d.diseno = b.dataset.dis; marcar('[data-dis]', 'dis', d.diseno); vibrar(10); minis(); minisHolo(); preview(m); }; });
      m.querySelectorAll('[data-mc]').forEach((b) => { b.onclick = () => { d.marco = b.dataset.mc; marcar('[data-mc]', 'mc', d.marco); vibrar(10); preview(m); }; });
      m.querySelectorAll('[data-opt]').forEach((b) => { b.onclick = () => { const k = b.dataset.opt; d[k] = !d[k]; b.setAttribute('aria-pressed', d[k]); vibrar(10); preview(m); }; });
      // Orden: tira de miniaturas (la tuya en el centro y marcada), puntos, «Antes» / «Después» y «Ponerla la primera»
      const posTxt = () => {
        const l = tarjeta.list(); const i = l.findIndex((x) => x.num === num);
        const p = $('#c-pos', m); if (p && i >= 0) p.textContent = `· ${i + 1} de ${l.length}`;
        const tira = $('#c-tira', m);
        if (tira) {
          tira.innerHTML = l.map((x, k) => `<span class="ord-mini${k === i ? ' on' : ''}" style="${cardBackground(x, tipoDeTarjeta(x, x.ultimo))}"><b>${esc(x.name || tipoPorId(tipoDeTarjeta(x, x.ultimo))?.nombre || x.ultimo?.titulo || 'Tarjeta')}</b></span>`).join('');
          const on = tira.querySelector('.on');
          if (on) { const x = on.offsetLeft - (tira.clientWidth - on.offsetWidth) / 2; try { tira.scrollTo({ left: x, behavior: quieto() ? 'auto' : 'smooth' }); } catch { tira.scrollLeft = x; } }
        }
        const pt = $('#c-ptos', m); if (pt) pt.innerHTML = l.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('');
        m.querySelectorAll('[data-cmv]').forEach((b) => { const v = b.dataset.cmv; b.disabled = (v === '-1' || v === 'primera') ? i <= 0 : i >= l.length - 1; });
      };
      posTxt();
      m.querySelectorAll('[data-cmv]').forEach((b) => { b.onclick = () => { const v = b.dataset.cmv; tarjeta.move(num, v === 'primera' ? 'primera' : Number(v)); vibrar(12); posTxt(); }; });
      m.querySelectorAll('[data-cc]').forEach((b) => { b.onclick = () => {
        d.color = d.color === b.dataset.cc ? '' : b.dataset.cc;
        m.querySelectorAll('[data-cc]').forEach((x) => { const on = x.dataset.cc === d.color; x.setAttribute('aria-pressed', on); x.innerHTML = on ? ICON.check : ''; });
        minis(); minisHolo(); preview(m);
      }; });
      const pintarFotoBox = () => { const b = $('#c-fotobox', m); if (b) b.innerHTML = fotoBoxHTML(); };
      $('#c-foto', m).onchange = async (e) => { try { tarjeta.setFoto(num, await leerFoto(e.target.files?.[0]), 'fondo'); e.target.value = ''; minis(); preview(m); pintarFotoBox(); } catch (err) { toast(err.message); } };
      m.addEventListener('click', (e) => { if (e.target.closest('#c-sinfoto')) { tarjeta.setFoto(num, ''); minis(); preview(m); pintarFotoBox(); } });
      const deshacer = () => { tarjeta.setFoto(num, originalFondo); };
      $('#c-cancel', m).onclick = () => { deshacer(); close(); };
      m.closest('.modal-bg').addEventListener('click', (e) => { if (e.target === e.currentTarget) deshacer(); });
      $('#c-ok', m).onclick = () => {
        const base = tarjeta.get(num) || {};
        const { precio: _sinPrecio, pegatinas: _sinPegatinas, brillo: _sinBrillo, ...resto } = base;   // el precio sale de las tarifas de TUSSAM; las pegatinas y el brillo de antes ya no existen
        tarjeta.save({ ...resto, num, name: $('#c-name', m).value.trim().slice(0, 24), color: d.color, tipo: detect ? '' : (c.tipo || ''),
          emoji: d.emoji, diseno: d.diseno, marco: d.marco, ocultarNum: d.ocultarNum, holo: d.holo, holoFuerza: d.holoFuerza, purpurina: d.purpurina,
          ultimo: base.ultimo || (res ? { saldo: res.saldo, tipo: res.tipo, titulo: res.titulo, caducidad: res.caducidad, caducaEl: res.caducaEl, sinCaducidad: res.sinCaducidad, sinSaldoWeb: res.sinSaldoWeb, fecha: res.fecha } : undefined) });
        close(); toast(nueva ? 'Tarjeta guardada' : 'Cambios guardados'); pintar();
        if (conHolo()) window.addEventListener('deviceorientation', onIncl, { passive: true });
      };
      m.scrollTop = 0;
    });
  }

  const onNfc = (e) => { if (e?.uid) { try { abrir(tarjeta.numeroDesdeUid(e.uid), { consultar: true }); } catch (err) { toast(err.message); } } };
  window.addEventListener('bussevTarjeta', onNfc);
  const onResume = () => { if (!detalle) armarLector(); };
  resumeHandlers.add(onResume);
  /* Brillo holográfico: la luz sigue al móvil cuando lo inclinas (solo en esta pantalla y si alguna tarjeta lo lleva) */
  let rafBrillo = 0;
  const onIncl = (e) => {
    if (rafBrillo || e.gamma == null || e.beta == null) return;
    const x = Math.max(-1, Math.min(1, e.gamma / 25)), y = Math.max(-1, Math.min(1, (e.beta - 40) / 25));
    if (ultIncl && Math.abs(ultIncl[0] - x) < 0.02 && Math.abs(ultIncl[1] - y) < 0.02) return;   // sin cambios: no se toca nada
    ultIncl = [x, y];
    rafBrillo = requestAnimationFrame(() => { rafBrillo = 0; luzHolo(el, x, y); });
  };
  const conHolo = () => !window.ahorrando?.() && tarjeta.list().some((c) => holoDe(c));   // en ahorro de batería, sin sensor
  if (conHolo()) window.addEventListener('deviceorientation', onIncl, { passive: true });
  const inicioNum = window.__tarjetaPendiente; window.__tarjetaPendiente = null;
  if (inicioNum) abrir(inicioNum, { consultar: true }); else pintar();
  return {
    back: () => { if (detalle) { cerrarDetalle(); return true; } return false; },
    cleanup: () => {
      dead = true; lectorActivo = false;
      window.removeEventListener('bussevTarjeta', onNfc);
      window.removeEventListener('bussevNfc', alCambiarNfc);
      window.removeEventListener('bussev-tarifas', alTarifas);
      resumeHandlers.delete(onResume);
      window.removeEventListener('deviceorientation', onIncl);
      document.querySelector('.scan-overlay')?.remove();
      if (tarjeta.nfc()) tarjeta.call('cancelar').catch(() => null);
    },
    refresh: () => (detalle ? consultar(detalle.num) : pintar()),
  };
};
