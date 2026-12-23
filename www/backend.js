/* BusSev sin servidor: responde a las mismas rutas que la API TUSSAM, pero desde el móvil.
   Basado en la API TUSSAM de 686f6c61 (https://github.com/686f6c61/API-TUSSAM): rutas y forma de leer
   los tiempos de reddelineas.tussam.es. Licencia PolyForm Noncommercial 1.0.0
   (https://polyformproject.org/licenses/noncommercial/1.0.0). Copyright (c) 2026 686f6c61.
   - Paradas, líneas y recorridos: los datos incluidos en la app (data.js).
   - Tiempos de llegada: se piden directamente a TUSSAM. En la app Android, Capacitor
     hace la petición de forma nativa, así que no le afecta el bloqueo CORS del navegador. */
'use strict';
(() => {
  const D = window.BUSSEV_DATA;
  const CACHE_MS = 30_000;          // tiempos recientes que reutilizamos sin volver a preguntar
  const STALE_MS = 10 * 60_000;     // si TUSSAM falla, enseñamos lo último bueno hasta 10 min
  const MAX_SIMULTANEAS = 2;

  const paradaByCode = new Map(D.paradas.map((p) => [p.codigo, p]));
  const lineaByNum = new Map(D.lineas.map((l) => [l.numero, l]));
  const recorrido = new Map();      // linea -> [{...parada, sentido, orden}]
  const sentidosEn = new Map();     // `${parada}|${linea}` -> [sentidos]
  const lineasEn = new Map();       // parada -> Set(lineas)
  for (const [cod, lin, sentido, orden] of D.recorridos) {
    const p = paradaByCode.get(cod);
    if (!p) continue;
    if (!recorrido.has(lin)) recorrido.set(lin, []);
    recorrido.get(lin).push({ ...p, sentido, orden });
    const k = `${cod}|${lin}`;
    if (!sentidosEn.has(k)) sentidosEn.set(k, []);
    if (!sentidosEn.get(k).includes(sentido)) sentidosEn.get(k).push(sentido);
    if (!lineasEn.has(cod)) lineasEn.set(cod, new Set());
    lineasEn.get(cod).add(lin);
  }
  const ordenLineas = new Map(D.lineas.map((l, i) => [l.numero, i]));
  const recorridoBase = new Map(recorrido);   // lo que trae la app de fábrica (se compara siempre con esto)

  /* Cuando caducan los datos oficiales incluidos en la app (o falta una línea),
     se piden las paradas de la línea a TUSSAM en directo y se guardan 7 días. */
  const caducados = () => !!D.caduca && Date.now() > Date.parse(D.caduca + 'T23:59:59');
  const fhTussam = () => { const d = new Date(); const z = (n) => String(n).padStart(2, '0'); return `${z(d.getDate())}-${z(d.getMonth() + 1)}-${d.getFullYear()}T${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}`; };
  const leerCache = (k, ms = 7 * 86400_000) => { try { const v = JSON.parse(localStorage.getItem('bussev.live.' + k) || 'null'); return v && Date.now() - v.at < ms ? v.data : null; } catch { return null; } };
  const guardarCache = (k, data) => { try { localStorage.setItem('bussev.live.' + k, JSON.stringify({ at: Date.now(), data })); } catch { /* sin espacio */ } };
  const VIVO_MS = 3 * 3600_000;     // cada cuánto se vuelven a pedir las paradas actuales de una línea
  let lineasLiveP = null;
  async function lineasLive() {
    const c = leerCache('lineas'); if (c) return c;
    lineasLiveP ??= pedirEnFila(`/INFOTUS/api/v2/lineas?fechaConcreta=${encodeURIComponent(fhTussam())}`, 'alta').then((r) => { if (!r.ok) throw new HttpError(502, `TUSSAM respondió ${r.status}`); return r.json(); }).then((j) => {
      const l = ((j?.result ?? j)?.lineasDisponibles || []).map((x) => ({ id: x.linea, numero: String(x.labelLinea || '') })).filter((x) => x.id && /^[A-Za-z0-9]{1,8}$/.test(x.numero));
      if (l.length) guardarCache('lineas', l);
      return l;
    }).finally(() => { lineasLiveP = null; });
    return lineasLiveP;
  }
  /* Qué ha pasado en la última consulta de paradas en vivo (para saber por qué no cambian): se enseña en Ajustes. */
  let diagVivo = '';
  try { diagVivo = localStorage.getItem('bussev.diagVivo') || ''; } catch { /* */ }
  const anotarDiag = (s) => { diagVivo = s; try { localStorage.setItem('bussev.diagVivo', s); } catch { /* */ } };
  const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
  async function recorridoLive(numero, { fresco = false, prioridad = 'baja' } = {}) {
    const clave = fresco ? 'recw.' + numero : 'rec.' + numero;
    const c = leerCache(clave, fresco ? VIVO_MS : undefined); if (c) return c;
    const dg = [];
    const info = (await lineasLive().catch((e) => { dg.push(`líneas: ${e?.message || 'error'}`); return []; })).find((x) => x.numero === numero);
    if (!info) { if (fresco) anotarDiag(`Línea ${numero}: no se ha encontrado en la lista de TUSSAM. ${dg.join(' ')}`.trim()); return null; }
    const out = [];
    let completo = true;   // si falla un sentido no vale lo que haya: la línea se quedaría sin ida o sin vuelta
    for (const sentido of [1, 2]) {
      let estado = '';
      const j = await pedirEnFila(`/INFOTUS/api/v2/nodosLinea/${encodeURIComponent(info.id)}?sentido=${sentido}&fecha=${encodeURIComponent(fhTussam())}`, prioridad)
        .then((r) => { estado = `HTTP ${r.status}`; if (!r.ok) completo = false; return r.ok ? r.json() : null; }).catch((e) => { completo = false; estado = `fallo ${e?.message || ''}`.trim(); return null; });
      const lista = Array.isArray(j) ? j : Array.isArray(j?.result) ? j.result : Array.isArray(j?.nodos) ? j.nodos : Array.isArray(j?.paradas) ? j.paradas : [];
      let validas = 0;
      lista.forEach((n, orden) => {
        const codigo = String(n?.codigo ?? n?.codigoParada ?? n?.idParada ?? n?.parada?.codigo ?? n?.nodo?.codigo ?? '');
        const base = paradaByCode.get(codigo) || {};
        const pos = n?.posicion || n?.parada?.posicion || n?.nodo?.posicion || n || {};
        let lat = num(pos.latitudE6) / 1e6 || num(pos.latitud) || num(pos.lat) || 0;
        let lon = num(pos.longitudE6) / 1e6 || num(pos.longitud) || num(pos.lon) || 0;
        if (!lat || !lon) { lat = base.latitud || 0; lon = base.longitud || 0; }
        if (!/^\d{1,7}$/.test(codigo) || !lat || !lon) return;
        validas++;
        out.push({ ...base, codigo, nombre: base.nombre || String(n?.descripcion?.texto || n?.nombre || `Parada ${codigo}`).slice(0, 120), latitud: lat, longitud: lon, sentido, orden });
      });
      dg.push(`sentido ${sentido}: ${estado || 'sin respuesta'}, ${lista.length} elementos, ${validas} paradas válidas${lista.length && !validas ? ' · campos: ' + Object.keys(lista[0] || {}).slice(0, 8).join(',') : ''}`);
    }
    if (fresco) anotarDiag(`Línea ${numero} (${new Date().toLocaleTimeString('es-ES')}): ${dg.join(' | ')}`);
    if (!completo || !out.length) return null;
    guardarCache(clave, out);
    return out;
  }
  async function recorridoDe(numero) {
    const local = recorrido.get(numero);
    if (local && !caducados()) return local;
    const live = await recorridoLive(numero).catch(() => null);
    if (live) {
      for (const p of live) if (!paradaByCode.has(p.codigo)) paradaByCode.set(p.codigo, p);
      return live;
    }
    return local || null;
  }

  /* ¿Son fiables las paradas que da TUSSAM ahora? Devuelve { sentido: [paradas] } o null.
     Valen si cada sentido se parece al guardado o, si la línea ha cambiado de recorrido (39, diciembre de 2026: casi
     todas las paradas son otras), si cae sobre el trazado oficial o al menos forma un recorrido con sentido. */
  const dM = (a, b) => haversine(a.latitud, a.longitud, b.latitud, b.longitud);
  function encajaEnTrazado(paradas, clave) {
    const r = window.BUSSEV_RECORRIDOS?.[clave];
    if (!Array.isArray(r?.d) || r.d.length < 4) return false;
    const pts = []; let la = 0, lo = 0;
    for (let i = 0; i + 1 < r.d.length; i += 2) { la += r.d[i]; lo += r.d[i + 1]; pts.push([la / 1e5, lo / 1e5]); }
    const ds = paradas.map((p) => pts.reduce((m, q) => Math.min(m, haversine(p.latitud, p.longitud, q[0], q[1])), Infinity)).sort((x, y) => x - y);
    return ds[Math.floor(ds.length * 0.8)] <= 120;
  }
  const recorridoCreible = (arr) => arr.length >= 6 && arr.filter((p) => paradaByCode.has(p.codigo)).length >= arr.length * 0.7
    && arr.every((p, i) => !i || dM(arr[i - 1], p) < 4000);
  function validarVivo(numero, live, { anotar = true } = {}) {
    if (!live || !live.length) return null;
    let por = {};
    for (const p of live) (por[p.sentido] ??= []).push(p);
    for (const k of Object.keys(por)) por[k].sort((x, y) => x.orden - y.orden);
    const base = {};
    for (const p of recorridoBase.get(numero) || []) (base[p.sentido] ??= []).push(p);
    for (const k of Object.keys(base)) base[k].sort((x, y) => x.orden - y.orden);
    const kb = Object.keys(base), kl = Object.keys(por);
    const nom = (c) => (paradaByCode.get(c)?.nombre || c);
    const parecido = (arr, s) => { const g = new Set((base[s] || []).map((p) => p.codigo)); return arr?.length ? arr.filter((p) => g.has(p.codigo)).length / arr.length : 0; };
    const con = (arr, sentido) => arr.map((p) => ({ ...p, sentido }));
    let alReves = false;
    // Línea de un solo sentido que TUSSAM numera distinto
    if (kb.length === 1 && kl.length === 1 && kb[0] !== kl[0]) por = { [kb[0]]: con(por[kl[0]], Number(kb[0])) };
    // TUSSAM numera algunos sentidos al revés que los horarios oficiales (el A1 nocturno): si se parecen más cruzados
    // (o, con paradas nuevas, si empiezan y acaban donde el otro), se les da la vuelta.
    if (base[1] && base[2] && por[1] && por[2]) {
      const recto = parecido(por[1], 1) + parecido(por[2], 2), cruzado = parecido(por[1], 2) + parecido(por[2], 1);
      const puntas = (arr, s) => dM(arr[0], base[s][0]) + dM(arr[arr.length - 1], base[s][base[s].length - 1]);
      if (cruzado > recto || (Math.max(recto, cruzado) < 0.4 && puntas(por[1], 2) + puntas(por[2], 1) < puntas(por[1], 1) + puntas(por[2], 2))) {
        alReves = true;
        por = { 1: con(por[2], 1), 2: con(por[1], 2) };
      }
    }
    let motivo = '';
    for (const s of Object.keys(por)) {
      const g = base[s]?.length || 0;
      if (por[s].length < 2) motivo = `sentido ${s} con muy pocas paradas`;
      else if (g && parecido(por[s], s) < 0.5) {
        if (!encajaEnTrazado(por[s], `${numero}|${s}`) && !recorridoCreible(por[s])) motivo = `sentido ${s} no se parece a lo guardado`;
      } else if (g >= 6 && por[s].length < g * 0.6) motivo = `sentido ${s} recortado`;   // le faltan muchas paradas
    }
    if (kb.some((s) => !por[s])) motivo = 'falta un sentido';
    // La misma lista en los dos sentidos (cuando la ida y la vuelta guardadas no lo son): respuesta equivocada
    const iguales = (a, b) => { const g = new Set((b || []).map((p) => p.codigo)); return a?.length ? a.filter((p) => g.has(p.codigo)).length / a.length : 0; };
    if (por[1] && por[2] && iguales(por[1], por[2]) > 0.8 && iguales(base[1], base[2]) < 0.5) motivo = 'los dos sentidos iguales';
    if (anotar) {
      const resumen = Object.keys(por).map((s) => {
        const vivas = por[s].map((p) => p.codigo), guard = (base[s] || []).map((p) => p.codigo);
        const nuevas = vivas.filter((c) => !guard.includes(c)), fuera = guard.filter((c) => !vivas.includes(c));
        return `sentido ${s}: TUSSAM ${vivas.length} paradas, guardadas ${guard.length}${nuevas.length ? '; nuevas: ' + nuevas.map((c) => c + ' ' + nom(c)).join(', ') : ''}${fuera.length ? '; ya no están: ' + fuera.join(', ') : ''}${!nuevas.length && !fuera.length ? '; iguales' : ''}`;
      }).join(' | ');
      anotarDiag(`Línea ${numero} (${new Date().toLocaleTimeString('es-ES')}): ${motivo ? `NO se usa (${motivo}) | ` : ''}${alReves ? 'TUSSAM da los sentidos al revés (se les da la vuelta) | ' : ''}${resumen}`);
    }
    return motivo ? null : por;
  }
  /* Qué ha cambiado en una línea respecto a lo que lleva la app: { sentido: { nuevas: [códigos], fuera: [{codigo, nombre}] } }, o null */
  function cambiosLinea(numero) {
    const act = recorrido.get(numero) || [], base = recorridoBase.get(numero) || [];
    if (!base.length || !act.some((p) => p.vivo)) return null;
    const out = {}; let hay = false;
    for (const s of new Set(act.map((p) => p.sentido))) {
      const a = act.filter((p) => p.sentido === s), b = base.filter((p) => p.sentido === s);
      const ca = new Set(a.map((p) => p.codigo)), cb = new Set(b.map((p) => p.codigo));
      out[s] = { nuevas: [...ca].filter((c) => !cb.has(c)), fuera: b.filter((p) => !ca.has(p.codigo)).map((p) => ({ codigo: p.codigo, nombre: p.nombre })) };
      if (out[s].nuevas.length || out[s].fuera.length) hay = true;
    }
    return hay ? out : null;
  }
  /* Pone las paradas actuales de una línea en las listas que usa TODA la app (líneas de cada parada, sentidos, recorrido). */
  function aplicarVivo(numero, por) {
    for (const p of recorrido.get(numero) || []) {
      lineasEn.get(p.codigo)?.delete(numero);
      sentidosEn.delete(`${p.codigo}|${numero}`);
    }
    const lista = [];
    for (const s of Object.keys(por)) {
      for (const p of por[s]) {
        if (!paradaByCode.has(p.codigo)) paradaByCode.set(p.codigo, p);
        const base = paradaByCode.get(p.codigo);
        const sentido = Number(s);
        lista.push({ ...base, sentido, orden: p.orden, vivo: true });
        const k = `${p.codigo}|${numero}`;
        if (!sentidosEn.has(k)) sentidosEn.set(k, []);
        if (!sentidosEn.get(k).includes(sentido)) sentidosEn.get(k).push(sentido);
        if (!lineasEn.has(p.codigo)) lineasEn.set(p.codigo, new Set());
        lineasEn.get(p.codigo).add(numero);
      }
    }
    recorrido.set(numero, lista);
  }
  /* Líneas con las paradas que ha dado TUSSAM hoy, en el formato de los datos: línea -> [[código, línea, sentido, posición]] */
  function lineasVivas() {
    const out = new Map();
    for (const [n, l] of recorrido) {
      if (!l.some((p) => p.vivo)) continue;
      const pos = {};
      out.set(n, [...l].sort((a, b) => a.sentido - b.sentido || a.orden - b.orden).map((p) => [p.codigo, n, p.sentido, (pos[p.sentido] = (pos[p.sentido] ?? -1) + 1)]));
    }
    return out;
  }
  /* Paradas de la línea tal y como las da TUSSAM AHORA (desvíos, paradas nuevas). Devuelve { sentido: [paradas] } o
     null si no hay datos fiables (sin internet, respuesta rara o recortada): entonces la app se queda con la lista que
     lleva dentro. Si es fiable se aplica a toda la app y se avisa con el evento «bussev-linea». Se guarda 3 horas. */
  const vivoP = new Map();
  function recorridoVivo(numero, prioridad = 'alta') {
    if (vivoP.has(numero)) return vivoP.get(numero);
    const p = (async () => {
      const live = await recorridoLive(numero, { fresco: true, prioridad }).catch(() => null);
      if (!live) return null;
      if (!validarVivo(numero, live)) { try { localStorage.removeItem('bussev.live.recw.' + numero); } catch { /* */ } return null; }
      const firma = () => (recorrido.get(numero) || []).map((x) => `${x.sentido}${x.codigo}${x.vivo ? 'v' : ''}`).join();
      const antes = firma();
      aplicarVivo(numero, validarVivo(numero, live, { anotar: false }));
      if (firma() !== antes) { try { window.dispatchEvent(new CustomEvent('bussev-linea', { detail: { numero } })); } catch { /* pruebas */ } }
      const por = {};
      for (const x of recorrido.get(numero)) (por[x.sentido] ??= []).push(x);
      return por;
    })().finally(() => vivoP.delete(numero));
    vivoP.set(numero, p);
    return p;
  }
  /* Pone al día varias líneas, de una en una y en segundo plano (sin quitarle el turno a los tiempos) */
  let refrescando = false;
  async function refrescarLineas(numeros) {
    if (refrescando) return;
    refrescando = true;
    try { for (const n of numeros) await recorridoVivo(n, 'baja').catch(() => null); } finally { refrescando = false; }
  }
  const refrescarLineasDeParada = (codigo) => refrescarLineas([...(lineasEn.get(codigo) || [])].slice(0, 6));
  // Al arrancar: lo que se pidió hace menos de 3 h ya se aplica, sin hacer ninguna petición
  // y lo caducado se borra (si no, se queda para siempre ocupando sitio)
  try {
    for (const key of Array.from({ length: localStorage.length }, (_, k) => localStorage.key(k) || '')) {
      const caduca = key.startsWith('bussev.calle.') || key.startsWith('bussev.tussam.det.') ? 30 * 86400_000 : key.startsWith('bussev.live.') ? 7 * 86400_000 : 0;
      if (!caduca) continue;
      let at = 0; try { at = JSON.parse(localStorage.getItem(key))?.at || 0; } catch { /* dañado */ }
      if (Date.now() - at > caduca) localStorage.removeItem(key);
    }
    for (let k = 0; k < localStorage.length; k++) {
      const key = localStorage.key(k) || '';
      if (!key.startsWith('bussev.live.recw.')) continue;
      const n = key.slice('bussev.live.recw.'.length), c = leerCache('recw.' + n, VIVO_MS);
      const por = c && validarVivo(n, c, { anotar: false });
      if (por) aplicarVivo(n, por);
    }
  } catch { /* sin almacenamiento */ }

  class HttpError extends Error { constructor(status, msg) { super(msg || `HTTP ${status}`); this.status = status; } }

  function haversine(lat1, lon1, lat2, lon2) {
    const R = 6371000, r = Math.PI / 180;
    const a = Math.sin((lat2 - lat1) * r / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin((lon2 - lon1) * r / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(a));
  }

  /* ---------- tiempos desde TUSSAM ---------- */
  /* TUSSAM corta (429) si le llegan muchas consultas seguidas desde el mismo móvil.
     Por eso todas las consultas pasan por una sola fila:
     - como mucho 2 a la vez y separadas un poco entre sí;
     - un «cupo» que se va rellenando: las de segundo plano (buscar autobuses de una línea)
       solo salen si queda cupo de sobra, para que lo que estás mirando vaya siempre primero;
     - si TUSSAM pide esperar, la fila se para ese tiempo y luego sigue sola (no da error),
       y durante un rato va más despacio. */
  const cache = new Map();      // parada -> {at, data}
  const enVuelo = new Map();    // parada -> Promise
  let pausaHasta = 0;           // TUSSAM nos ha pedido esperar (429) hasta aquí
  let despacioHasta = 0;        // tras un 429, va a medio ritmo un rato
  const CUPO_MAX = 12, RELLENO_MS = 2500, ESPACIO_MS = 300, CUPO_FONDO = 5;
  let cupo = CUPO_MAX, rellenado = Date.now(), ultimaSalida = 0;
  let activas = 0, temporizador = 0;
  const filas = { alta: [], baja: [] };
  function rellenar() {
    const ahora = Date.now(), paso = ahora < despacioHasta ? RELLENO_MS * 2 : RELLENO_MS;
    const n = Math.floor((ahora - rellenado) / paso);
    if (n > 0) { cupo = Math.min(CUPO_MAX, cupo + n); rellenado += n * paso; }
    if (cupo >= CUPO_MAX) rellenado = ahora;
  }
  function despachar() {
    clearTimeout(temporizador); temporizador = 0;
    while (activas < MAX_SIMULTANEAS && (filas.alta.length || filas.baja.length)) {
      rellenar();
      const ahora = Date.now();
      let falta = Math.max(pausaHasta - ahora, ultimaSalida + ESPACIO_MS - ahora, 0);
      const fila = filas.alta.length ? filas.alta : filas.baja;
      const minimo = fila === filas.alta ? 1 : CUPO_FONDO;
      if (cupo < minimo) falta = Math.max(falta, (minimo - cupo) * RELLENO_MS / 2);
      if (falta > 0) { temporizador = setTimeout(despachar, Math.min(falta, 30000)); return; }
      cupo--; activas++; ultimaSalida = ahora;
      fila.shift().res();
    }
  }
  /* Espera turno. Las de segundo plano se rinden si tardan demasiado (no se acumulan). */
  const turno = (prioridad) => new Promise((res, rej) => {
    const fila = prioridad === 'baja' ? filas.baja : filas.alta;
    const item = { res, rej };
    fila.push(item);
    const max = prioridad === 'baja' ? 20000 : 25000;
    item.t = setTimeout(() => { const i = fila.indexOf(item); if (i >= 0) { fila.splice(i, 1); rej(new HttpError(enPausa() ? 429 : 408, 'ocupado')); } }, max);
    const r0 = item.res; item.res = () => { clearTimeout(item.t); r0(); };
    despachar();
  });
  const liberar = () => { activas = Math.max(0, activas - 1); despachar(); };
  /* Al salir del mapa o de la línea: las búsquedas de autobuses que esperaban turno ya no se hacen */
  function cancelarFondo() {
    for (const item of filas.baja.splice(0)) { clearTimeout(item.t); item.rej?.(new HttpError(499, 'cancelado')); }
  }
  const enPausa = () => Date.now() < pausaHasta;

  function normalizar(json, codigo, via = 'api') {
    // La API nueva (api.tussam.es) devuelve el objeto directo; la antigua lo envolvía en "result".
    let r = json && (json.result ?? json);
    if (Array.isArray(r)) r = r.find((x) => x && typeof x === 'object') || {};
    if (!r || typeof r !== 'object') r = {};
    const tiempos = [];
    for (const l of r.lineasCoincidentes || []) {
      const label = String(l.labelLinea || '');
      const s = sentidosEn.get(`${codigo}|${label}`) || [];
      if (label && lineaByNum.has(label) && !(lineasEn.get(codigo)?.has(label))) { if (!lineasEn.has(codigo)) lineasEn.set(codigo, new Set()); lineasEn.get(codigo).add(label); }
      for (const e of l.estimaciones || []) {
        if (e.segundos == null) continue;
        // -1800 = "más de 30 min" en la API de TUSSAM; otros negativos = sin dato
        if (e.segundos < 0 && e.segundos !== -1800) continue;
        const seg = e.segundos === -1800 ? 31 * 60 : e.segundos;
        tiempos.push({
          linea: label,
          color: l.color || lineaByNum.get(label)?.color || '#000000',
          tiempo_minutos: Math.floor(seg / 60),
          ...(e.segundos === -1800 ? { mas30: true } : {}),
          segundos: seg,   // para que el aviso de llegada use el mismo dato que se ve en pantalla
          destino: e.destino?.texto || '',
          distancia_metros: e.distancia ?? null,
          vehiculo: e.vehiculo ?? null,
          sentido: s.length === 1 ? s[0] : null,
        });
      }
    }
    tiempos.sort((a, b) => a.tiempo_minutos - b.tiempo_minutos);
    const p = paradaByCode.get(codigo) || {};
    const pos = r.posicion || {};
    return {
      parada: codigo,
      via,   // de dónde salieron estos tiempos: 'api' (api.tussam.es) o 'servidor' (tu servidor)
      nombre: r.descripcion?.texto || p.nombre || '',
      latitud: pos.latitudE6 ? pos.latitudE6 / 1e6 : (p.latitud ?? null),
      longitud: pos.longitudE6 ? pos.longitudE6 / 1e6 : (p.longitud ?? null),
      tiempos: tiempos.slice(0, 40),   // sin recortar de más: en paradas con muchas líneas se perdían autobuses
    };
  }

  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  /* ---------- Tu servidor (como SeviBus) ----------
     SeviBus no pregunta a TUSSAM desde el móvil: se lo pide a su servidor, que guarda las respuestas.
     Con datos móviles muchísima gente sale a internet con la MISMA dirección de la operadora,
     así que TUSSAM corta aunque tú hagas pocas consultas. Si tienes tu servidor puesto en Ajustes,
     BusSev hace lo mismo: le pide los tiempos a él (varias paradas en UNA sola consulta)
     y solo si falla pregunta a TUSSAM directamente. */
  /* Tu servidor (Ajustes → Tus datos → Tu servidor). Ojo: TUSSAM protege su web de tiempos con Cloudflare y
     a los servidores de internet (Deno, Google…) les pide una comprobación de navegador («Just a moment», 403),
     así que normalmente NO puede dar los tiempos. Por eso viene desactivado: solo se usa si lo activas. */
  const baseServidor = () => String((typeof settings !== 'undefined' && settings.saldoURL) || '').replace(/\/+$/, '');
  let servidorV2 = null;          // null: no se sabe · true: admite varias paradas · false: servidor antiguo
  let servidorMalHasta = 0, fallosServidor = 0;
  const usarServidor = () => !!baseServidor() && settings.tiemposServidor === true && Date.now() >= servidorMalHasta;
  const servidorFallo = () => { if (++fallosServidor >= 2) { servidorMalHasta = Date.now() + 2 * 60_000; fallosServidor = 0; } };
  const servidorBien = () => { fallosServidor = 0; };
  function desdeServidor(j, codigo) {
    if (!j?.ok || !j.tussam) {
      // TUSSAM bloquea a tu servidor: no se vuelve a probar en media hora (así no se pierde tiempo)
      if (/403|cloudflare|just a moment/i.test(String(j?.error || ''))) servidorMalHasta = Date.now() + 30 * 60_000;
      throw new HttpError(502, j?.error || 'Tu servidor no tiene datos');
    }
    const d = normalizar(j.tussam, codigo, 'servidor');
    return j.antiguo ? { ...d, stale: true, cached_at: new Date(j.at).toISOString() } : d;
  }
  async function pedirJSON(url, ms = 8000) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), ms);
    try {
      const r = await fetch(url, { headers: { Accept: 'application/json' }, signal: ctrl.signal });
      if (r.status === 404 || r.status === 400) throw new HttpError(r.status);
      if (!r.ok) throw new HttpError(502, `Tu servidor respondió ${r.status}`);
      return await r.json();
    } finally { clearTimeout(t); }
  }
  // Las paradas que se piden casi a la vez (las favoritas, la búsqueda de una línea…) van juntas
  let lote = new Map(), loteT = 0;
  function pedirAlServidor(codigo) {
    return new Promise((res, rej) => {
      if (!lote.has(codigo)) lote.set(codigo, []);
      lote.get(codigo).push({ res, rej });
      clearTimeout(loteT);
      if (lote.size >= 24) enviarLote(); else loteT = setTimeout(enviarLote, 40);
    });
  }
  async function enviarLote() {
    clearTimeout(loteT);
    const mio = lote; lote = new Map();
    if (!mio.size) return;
    const base = baseServidor();
    const codigos = [...mio.keys()];
    const cerrar = (c, err, val) => { for (const x of mio.get(c) || []) err ? x.rej(err) : x.res(val); };
    if (servidorV2 !== false && codigos.length > 1) {
      try {
        const j = await pedirJSON(`${base}/tiempos?p=${codigos.map(encodeURIComponent).join(',')}`, 8000 + codigos.length * 400);
        if (!j?.paradas) throw new HttpError(404);
        servidorV2 = true; servidorBien();
        for (const c of codigos) { try { cerrar(c, null, desdeServidor(j.paradas[c], c)); } catch (e) { cerrar(c, e); } }
        return;
      } catch (e) {
        if (e.status === 404 || e.status === 400) servidorV2 = false;     // servidor antiguo: de una en una
        else { servidorFallo(); for (const c of codigos) cerrar(c, e instanceof HttpError ? e : new HttpError(502, 'Tu servidor no responde')); return; }
      }
    }
    await Promise.all(codigos.map(async (c) => {
      try { const d = desdeServidor(await pedirJSON(`${base}/tiempos/${encodeURIComponent(c)}`), c); servidorBien(); cerrar(c, null, d); }
      catch (e) { if (e.status !== 404) servidorFallo(); cerrar(c, e instanceof HttpError ? e : new HttpError(502, 'Tu servidor no responde')); }
    }));
  }
  /* Primero tu servidor (si lo tienes); si falla, TUSSAM directo, en la fila.
     Si TUSSAM da un error pasajero, se intenta una vez más. */
  async function pedirATussam(codigo, prioridad) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new HttpError(503, 'Sin conexión a internet');
    if (usarServidor()) {
      try {
        // Si tu servidor solo tiene datos de hace un rato (TUSSAM tampoco le contesta), se enseñan ya
        // marcados como «no actualizados», sin hacerte esperar; el siguiente refresco lo vuelve a intentar.
        return await pedirAlServidor(codigo);
      } catch { /* tu servidor no responde: se pregunta a TUSSAM directamente */ }
    }
    let ultimo;
    for (let intento = 0; intento < 2; intento++) {
      try { return await pedirUnaVez(codigo, prioridad); } catch (e) {
        ultimo = e;
        if (e.status === 404 || e.status === 408 || prioridad === 'baja') break;
        if (e.status !== 429) await espera(1200);
      }
    }
    throw ultimo;
  }
  /* ---------- API oficial de la app móvil de TUSSAM (OAuth) ---------- */
  const API_TUSSAM = 'https://api.tussam.es';
  const URL_TOKEN = 'https://auth.tussam.es/auth/realms/TUSSAM-SSO/protocol/openid-connect/token';
  // En el APK las credenciales van cifradas dentro de Android (Claves.java, generado al compilar) y la parte web
  // solo recibe el token, que caduca a los pocos minutos. www/secrets.js solo se usa probando en el ordenador.
  const CRED = (typeof window !== 'undefined' && window.BUSSEV_TUSSAM) || {};
  const OAUTH_CLIENT_ID = CRED.clientId || '';
  const OAUTH_CLIENT_SECRET = CRED.clientSecret || '';
  const OAUTH_USER = CRED.user || '';
  const OAUTH_PASS = CRED.pass || '';
  let accessToken = null, refreshToken = null, tokenP = null;

  const claveNativa = () => !!window.Capacitor?.isPluginAvailable?.('BusSevClave');
  function pedirToken(signal) {
    if (claveNativa()) {
      // nuevo: si ya había token y TUSSAM lo ha rechazado (401), se pide otro de verdad
      const nuevo = !!accessToken;
      tokenP ??= window.Capacitor.nativePromise('BusSevClave', 'token', { nuevo })
        .then((j) => { accessToken = j?.access_token || null; if (!accessToken) throw new HttpError(502, 'TUSSAM no devolvió token'); },
          (e) => { accessToken = null; throw e instanceof HttpError ? e : new HttpError(502, `Auth TUSSAM: ${e?.message || 'sin respuesta'}`); })
        .finally(() => { tokenP = null; });
      return tokenP;
    }
    if (!OAUTH_CLIENT_SECRET) return Promise.reject(new HttpError(500, 'Faltan las credenciales de TUSSAM (crea www/secrets.js)'));
    tokenP ??= (async () => {
      const conRefresh = !!refreshToken;
      const params = conRefresh
        ? { grant_type: 'refresh_token', client_id: OAUTH_CLIENT_ID, client_secret: OAUTH_CLIENT_SECRET, refresh_token: refreshToken }
        : { grant_type: 'password', client_id: OAUTH_CLIENT_ID, client_secret: OAUTH_CLIENT_SECRET, username: OAUTH_USER, password: OAUTH_PASS };
      const r = await fetch(URL_TOKEN, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
        body: new URLSearchParams(params).toString(),
        signal,
      });
      if (!r.ok) {
        accessToken = null; refreshToken = null;
        if (conRefresh) return pedirToken(signal);   // el refresh caducó: login completo
        throw new HttpError(502, `Auth TUSSAM ${r.status}`);
      }
      const j = await r.json();
      accessToken = j.access_token || null;
      refreshToken = j.refresh_token || null;
      if (!accessToken) throw new HttpError(502, 'TUSSAM no devolvió token');
    })().finally(() => { tokenP = null; });
    return tokenP;
  }

  /* 25-11-2026: TUSSAM exige en cada petición a INFOTUS la cabecera «deviceid», como la app oficial
     (AppTUSSAM 5.0.6 la manda así: «A<versión> - <UUID aleatorio que guarda en el móvil>»). Sin ella: 400 «Falta encabezado». */
  const deviceId = () => {
    let u = '';
    try { u = localStorage.getItem('bussev.uuid') || ''; } catch { /* sin almacenamiento */ }
    if (!u) {
      u = (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));
      try { localStorage.setItem('bussev.uuid', u); } catch { /* sin espacio */ }
    }
    return `A5.0.6 - ${u}`;
  };
  async function fetchApi(ruta, signal) {
    if (!accessToken) await pedirToken(signal);
    const llamar = () => fetch(`${API_TUSSAM}${ruta}`, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${accessToken}`, deviceid: deviceId() }, signal,
    });
    let res = await llamar();
    if (res.status === 401) { await pedirToken(signal); res = await llamar(); }
    return res;
  }

  /* Estado de una tarjeta (saldo, título, caducidad) directo de la API de TUSSAM */
  async function estadoTarjeta(numero) {
    const num = String(Number(String(numero).replace(/\D/g, '')));
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 12000);
    try {
      const r = await fetchApi(`/INFOTUS/api/v2/estadoTarjeta/${encodeURIComponent(num)}`, ctrl.signal);
      if (!r.ok) {
        let msg = '';
        try { msg = String((await r.json())?.mensaje || ''); } catch { /* sin cuerpo */ }
        throw new HttpError(r.status, msg || `TUSSAM respondió ${r.status}`);
      }
      return await r.json();
    } finally { clearTimeout(t); }
  }

  /* TUSSAM pide esperar (429): se para la fila ese tiempo y luego se va más despacio */
  function frenar(res) {
    let ra = parseInt(res.headers.get('Retry-After') || '', 10);
    if (!(ra > 0)) ra = 5;
    pausaHasta = Math.max(pausaHasta, Date.now() + Math.min(Math.max(ra, 3), 60) * 1000);
    despacioHasta = Date.now() + 5 * 60_000;
    cupo = Math.min(cupo, 2);
    throw new HttpError(429);
  }
  /* Cualquier otra consulta a la API de TUSSAM (líneas, paradas de una línea): misma fila que los tiempos y 12 s como mucho */
  async function pedirEnFila(ruta, prioridad = 'baja') {
    if (pausaHasta - Date.now() > 4000) throw new HttpError(429);
    await turno(prioridad);
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 12000);
    try {
      const res = await fetchApi(ruta, ctrl.signal);
      if (res.status === 429) frenar(res);
      return res;
    } finally { clearTimeout(t); liberar(); }
  }

  async function pedirUnaVez(codigo, prioridad) {
    // TUSSAM ha pedido esperar un buen rato: no te dejamos mirando «Cargando…»; se avisa ya
    // (la pantalla enseña lo último que había y lo vuelve a intentar sola cuando toque)
    if (pausaHasta - Date.now() > 4000) throw new HttpError(429);
    await turno(prioridad);
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 12000);
      let res;
      try {
        // TUSSAM a veces cambia lo que pide para los tiempos (25-11-2026: «400» a la petición de siempre).
        // Se prueban las formas conocidas y se recuerda la que funciona.
        const c = encodeURIComponent(codigo);
        const formas = [
          () => `/INFOTUS/api/v2/tiempos/${c}`,
          () => `/INFOTUS/api/v2/tiempos/${c}?fecha=${encodeURIComponent(fhTussam())}`,
          () => `/INFOTUS/api/v2/tiempos/${c}?fechaConcreta=${encodeURIComponent(fhTussam())}`,
          () => `/INFOTUS/api/v3/tiempos/${c}`,
        ];
        let k = Number(localStorage.getItem('bussev.formaTiempos')) || 0;
        if (!(k >= 0 && k < formas.length)) k = 0;
        res = await fetchApi(formas[k](), ctrl.signal);
        for (let i = 0; (res.status === 400 || res.status === 404) && i < formas.length; i++) {
          if (i === k) continue;
          const r2 = await fetchApi(formas[i](), ctrl.signal);
          if (r2.ok) { res = r2; try { localStorage.setItem('bussev.formaTiempos', String(i)); } catch { /* sin espacio */ } break; }
        }
      } finally { clearTimeout(t); }
      if (res.status === 429) frenar(res);
      if (!res.ok) {
        // Lo que dice TUSSAM al rechazarlo (suele explicar qué falta): se enseña bajo «TUSSAM no responde»
        let det = '';
        try { det = await res.text(); } catch { /* sin cuerpo */ }
        // Cuerpo completo (sin recortar a un campo) y cabeceras de respuesta que suelen explicar el rechazo
        let cab = '';
        try { res.headers.forEach((v, k) => { if (/^(www-authenticate|x-|error|message|mensaje)/i.test(k)) cab += ` ${k}=${v}`; }); } catch { /* sin cabeceras */ }
        det = (String(det || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() + (cab ? ` |${cab}` : '')).slice(0, 300);
        throw new HttpError(502, `TUSSAM respondió ${res.status}${det ? ` (${det})` : ''}`);
      }
      const txt = await res.text();
      let json; try { json = JSON.parse(txt); } catch { throw new HttpError(502, 'Respuesta de TUSSAM no válida'); }
      return normalizar(json, codigo);
    } finally { liberar(); }
  }

  /* Últimos tiempos buenos guardados en el móvil (10 min): si al abrir la app TUSSAM corta,
     se enseñan al momento (marcados como «no actualizados») en vez de «Cargando…» */
  /* Se tienen en memoria y se escriben en el móvil de vez en cuando (y al salir de la app), no en cada
     respuesta: antes, cada tiempo recibido releía y reescribía la lista entera (y cada tarjeta de Favoritas
     la releía al pintarse), lo que daba tirones al buscar los autobuses de una línea. */
  let ultimos = null, ultimosT = 0;
  const cargarUltimos = () => {
    if (!ultimos) { try { ultimos = JSON.parse(localStorage.getItem('bussev.ultimos') || '{}'); } catch { /* dañado */ } if (!ultimos || typeof ultimos !== 'object') ultimos = {}; }
    return ultimos;
  };
  function volcarUltimos() {
    clearTimeout(ultimosT); ultimosT = 0;
    if (ultimos) { try { localStorage.setItem('bussev.ultimos', JSON.stringify(ultimos)); } catch { /* sin espacio */ } }
  }
  function guardarUltimo(codigo, data) {
    const m = cargarUltimos();
    m[codigo] = { at: Date.now(), data };
    const ks = Object.keys(m);
    if (ks.length > 30) for (const k of ks.sort((x, y) => m[y].at - m[x].at).slice(30)) delete m[k];
    if (!ultimosT) ultimosT = setTimeout(volcarUltimos, 2000);
  }
  function leerUltimo(codigo) { return cargarUltimos()[codigo] || null; }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible' && ultimosT) volcarUltimos(); });
    document.addEventListener('pause', () => { if (ultimosT) volcarUltimos(); });
  }

  /* prioridad: 'alta' (lo que estás mirando) o 'baja' (buscar autobuses por la línea) */
  async function tiempos(codigo, prioridad = 'alta', maxEdad = CACHE_MS) {
    const c = cache.get(codigo);
    if (c && Date.now() - c.at < maxEdad) return c.data;
    if (enVuelo.has(codigo)) return enVuelo.get(codigo);
    const p = pedirATussam(codigo, prioridad).then((data) => {
      data.at = Date.now();   // cuándo contestó TUSSAM: es la hora que se enseña
      cache.set(codigo, { at: Date.now(), data });
      if (cache.size > 400) cache.delete(cache.keys().next().value);
      guardarUltimo(codigo, data);
      return data;
    }).catch((e) => {
      const v = c || leerUltimo(codigo);
      // Sin conexión: se enseña lo último guardado aunque sea viejo (horarios sin conexión).
      // Con conexión pero TUSSAM caído: solo hasta STALE_MS, para no dar por buenos datos rancios.
      const sinRed = typeof navigator !== 'undefined' && navigator.onLine === false;
      if (v && (sinRed || Date.now() - v.at < STALE_MS)) return { ...v.data, stale: true, cached_at: new Date(v.at).toISOString() };
      throw e;
    }).finally(() => enVuelo.delete(codigo));
    enVuelo.set(codigo, p);
    return p;
  }

  /* ---------- rutas ---------- */
  async function get(path, opciones = {}) {
    const u = new URL(path, 'https://bussev.local');
    const seg = u.pathname.split('/').filter(Boolean).map(decodeURIComponent);
    const q = u.searchParams;

    if (seg[0] === 'paradas' && seg.length === 1) return D.paradas;
    if (seg[0] === 'lineas' && seg.length === 1) return D.lineas;
    if (seg[0] === 'lineas' && seg[2] === 'paradas') {
      const r = await recorridoDe(seg[1]);
      if (!r) throw new HttpError(404);
      return r;
    }
    if (seg[0] === 'paradas' && seg.length >= 2) {
      const codigo = seg[1];
      const p = paradaByCode.get(codigo);
      if (!p && seg[2] !== 'tiempos') throw new HttpError(404);   // una parada recién creada: TUSSAM sí puede tener sus tiempos
      if (seg.length === 2) return p;
      if (seg[2] === 'lineas') return [...(lineasEn.get(codigo) || [])].sort((a, b) => (ordenLineas.get(a) ?? 999) - (ordenLineas.get(b) ?? 999));
      if (seg[2] === 'tiempos') {
        try { return await tiempos(codigo, opciones.prioridad === 'baja' ? 'baja' : 'alta', opciones.maxEdad || CACHE_MS); } catch (e) {
          if (e.status === 429) throw e;
          // Por qué no responde (se enseña bajo «TUSSAM no responde» para saber qué pasa)
          const m = String(e?.message || '').slice(0, 90);
          const motivo = /auth|token|credencial/i.test(m) ? `no deja iniciar sesión${/\d{3}/.test(m) ? ` (${m.match(/\d{3}/)[0]})` : ''}`
            : /TUSSAM respondió/.test(m) ? String(e.message).slice(0, 130)
            : e?.status && e.status !== 502 ? `responde ${e.status}` : (window.textoError ? window.textoError(e, 'sin respuesta') : 'sin respuesta');
          return { parada: codigo, nombre: p?.nombre || '', latitud: p?.latitud ?? null, longitud: p?.longitud ?? null, tiempos: [], upstream_status: 'unavailable', motivo };
        }
      }
    }
    if (seg[0] === 'cercanas') {
      const lat = Number(q.get('lat')), lon = Number(q.get('lon'));
      const radio = Math.min(Math.max(Number(q.get('radio')) || 300, 50), 2000);
      const max = Math.min(Math.max(Number(q.get('max_paradas')) || 3, 1), 10);
      const cerca = D.paradas
        .map((p) => ({ ...p, distancia: Math.round(haversine(lat, lon, p.latitud, p.longitud)) }))
        .filter((p) => p.distancia <= radio)
        .sort((a, b) => a.distancia - b.distancia)
        .slice(0, max);
      const res = await Promise.all(cerca.map((p) => tiempos(p.codigo, 'alta', opciones.maxEdad || CACHE_MS).then(
        (t) => ({ ...p, tiempos_status: 'ok', tiempos: t.tiempos.slice(0, 5), ...(t.stale ? { stale: true, cached_at: t.cached_at } : {}) }),
        () => ({ ...p, tiempos_status: 'unavailable', tiempos: [] }),
      )));
      return { ubicacion: { lat, lon }, paradas: res };
    }
    throw new HttpError(404);
  }

  // Últimos tiempos buenos guardados en el móvil (para enseñarlos al instante al abrir la app)
  const ultimo = (codigo) => { const v = leerUltimo(codigo); return v ? { ...v.data, stale: true, cached_at: new Date(v.at).toISOString() } : null; };
  // Pide el token OAuth por adelantado al arrancar, para que la primera consulta no espere a autenticarse
  const precalentar = () => { try { pedirToken().catch(() => {}); } catch { /* da igual */ } };
  window.BusSevBackend = { get, recorridoVivo, refrescarLineas, refrescarLineasDeParada, cambiosLinea, lineasVivas, paradasNuevas: () => [...paradaByCode.values()].slice(D.paradas.length), get diagVivo() { return diagVivo; }, estadoTarjeta, ultimo, precalentar, HttpError, cancelarFondo, get pausa() { return Math.max(0, pausaHasta - Date.now()); }, get viaServidor() { return usarServidor(); }, generado: D.generado, caduca: D.caduca, caducados };
})();
