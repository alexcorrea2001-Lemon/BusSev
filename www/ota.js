/* Datos por internet.
   Los horarios, paradas y recorridos de TUSSAM, Metro y Cercanías van dentro de la app, pero cada día GitHub
   comprueba si han cambiado y publica los nuevos en la carpeta datos/ del repositorio (como JSON, no como código:
   la app no ejecuta nada de lo que baja). Aquí se bajan, se comprueban y se guardan en el móvil; se usan la
   próxima vez que se abre la app. Si algo falla o no cuadra, se sigue con los datos que lleva la app.
   Se carga justo después de data.js, antes que backend.js, para poder cambiar los datos antes de que nadie los lea. */
(function () {
  'use strict';
  var FORMATO = 1;                      // si cambia cómo se guardan los datos, sube este número (y el de scripts/publicar_datos.mjs)
  var P = 'bussev.ota.';
  var ARCHIVOS = ['data', 'recorridos', 'horarios', 'metro', 'cercanias'];
  var ES = 6 * 3600e3;                  // cada cuánto se mira si hay datos nuevos

  function ls(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function guardar(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function quitar(k) { try { localStorage.removeItem(k); } catch (e) { /* nada */ } }
  function json(t) { try { return JSON.parse(t); } catch (e) { return null; } }
  function activado() { var s = json(ls('bussev.settings') || 'null'); return !(s && s.datosInternet === false); }
  var version = window.BUSSEV_VERSION || {};

  function metaGuardado() {
    var x = json(ls(P + 'meta') || 'null');
    return x && x.formato === FORMATO && typeof x.generado === 'string' && x.archivos ? x : null;
  }
  var meta = metaGuardado();
  var integro = !!meta;
  // Solo valen si son más nuevos que los datos que lleva esta versión de la app
  var vale = integro && activado() && meta.generado > String(version.datos || '');
  var cache = {};

  /* ¿Tienen sentido? (protege de un archivo roto o recortado) */
  function valido(nombre, v, base) {
    if (!v || typeof v !== 'object') return false;
    if (nombre === 'data') {
      var b = base || {};
      return Array.isArray(v.paradas) && Array.isArray(v.lineas) && Array.isArray(v.recorridos) &&
        v.paradas.length >= 0.8 * ((b.paradas || []).length || 1) && v.lineas.length >= 0.8 * ((b.lineas || []).length || 1) &&
        v.recorridos.length >= 0.8 * ((b.recorridos || []).length || 1);
    }
    if (nombre === 'recorridos') { var k = Object.keys(v); return k.length >= 50 && v[k[0]] && Array.isArray(v[k[0]].d); }
    return Object.keys(v).length > 0;
  }

  var dataBase = window.BUSSEV_DATA;
  function leer(nombre) {
    if (!vale) return null;
    if (nombre in cache) return cache[nombre];
    var t = ls(P + nombre), v = t ? json(t) : null;
    cache[nombre] = v && valido(nombre, v, dataBase) ? v : null;
    return cache[nombre];
  }
  // Los de internet ocupan el sitio de los que lleva la app: los cargadores de app.js ven que ya están y no cargan estos
  var GLOBALES = { data: 'BUSSEV_DATA', recorridos: 'BUSSEV_RECORRIDOS', horarios: 'BUSSEV_HORARIOS', metro: 'BUSSEV_METRO', cercanias: 'BUSSEV_CERCANIAS' };
  for (var nombre0 in GLOBALES) { var d0 = leer(nombre0); if (d0) window[GLOBALES[nombre0]] = d0; }

  function hex(buf) { var a = new Uint8Array(buf), s = ''; for (var i = 0; i < a.length; i++) s += (a[i] < 16 ? '0' : '') + a[i].toString(16); return s; }
  async function sha(texto) {
    if (!(window.crypto && crypto.subtle && window.TextEncoder)) return null;
    return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto))).slice(0, 16);
  }
  function anotar(estado) { guardar(P + 'estado', JSON.stringify({ at: Date.now(), texto: estado })); return estado; }

  async function pedir(ruta, token, signal) {
    var r = await fetch('https://api.github.com/repos/' + version.repo + '/contents/' + ruta + '?ref=main', {
      headers: Object.assign({ Accept: 'application/vnd.github.raw+json' }, token ? { Authorization: 'Bearer ' + token } : {}),
      signal: signal,
    });
    if (!r.ok) throw new Error('GitHub respondió ' + r.status);
    return r.text();
  }

  var ocupado = null;
  /* Mira si hay datos nuevos y los baja. Devuelve un texto que dice qué ha pasado. */
  function actualizar(opc) {
    opc = opc || {};
    if (ocupado) return ocupado;
    var p = (async function () {
      if (!activado()) return anotar('Desactivado en Ajustes.');
      if (!/^[\w.-]+\/[\w.-]+$/.test(version.repo || '')) return anotar('Esta versión no sabe de dónde bajar los datos.');
      var visto = Number(ls(P + 'visto') || 0);
      if (!opc.forzar && Date.now() - visto < ES) return null;
      var g = window.BUSSEV_GH, token = g && typeof g.token === 'string' && /^[\w-]{20,255}$/.test(g.token) ? g.token : '';
      var ctrl = new AbortController(), t = setTimeout(function () { ctrl.abort(); }, 20000);
      try {
        var man = json(await pedir('datos/manifest.json', token, ctrl.signal));
        guardar(P + 'visto', String(Date.now()));
        if (!man || typeof man.generado !== 'string' || !man.archivos) return anotar('Respuesta no válida de GitHub.');
        if (man.formato !== FORMATO) return anotar('Hay datos nuevos, pero en un formato que esta versión no entiende: actualiza la app.');
        var m = metaGuardado();   // lo que hay guardado ahora (puede ser más nuevo que lo que se está usando)
        var actual = m && m.generado > String(version.datos || '') ? m.generado : String(version.datos || '');
        if (man.generado <= actual) return anotar('Los datos ya están al día (' + man.generado.slice(0, 10) + ').');
        var nuevos = {}, hechos = {};
        for (var i = 0; i < ARCHIVOS.length; i++) {
          var n = ARCHIVOS[i], a = man.archivos[n];
          if (!a) continue;
          if (m && m.archivos[n] && m.archivos[n].huella === a.huella && ls(P + n)) { hechos[n] = a; continue; }
          var texto = await pedir('datos/' + n + '.json', token, ctrl.signal);
          var h = await sha(texto);
          if (h && h !== a.huella) throw new Error(n + ': la huella no cuadra');
          var v = json(texto);
          if (!valido(n, v, dataBase)) throw new Error(n + ': datos no válidos');
          nuevos[n] = texto; hechos[n] = a;
        }
        var antes = {};
        for (var k in nuevos) antes[k] = ls(P + k);
        var guardados = [];
        for (var k2 in nuevos) {
          if (!guardar(P + k2, nuevos[k2])) {
            guardados.forEach(function (x) { if (antes[x] == null) quitar(P + x); else guardar(P + x, antes[x]); });
            return anotar('No hay espacio en el móvil para guardar los datos nuevos.');
          }
          guardados.push(k2);
        }
        // El manifiesto local se escribe el último: si algo falla antes, se sigue con lo anterior
        if (!guardar(P + 'meta', JSON.stringify({ formato: FORMATO, generado: man.generado, archivos: hechos }))) return anotar('No hay espacio en el móvil para guardar los datos nuevos.');
        if (!(vale && meta && meta.generado === man.generado)) guardar(P + 'pendiente', '1');
        return anotar('Datos nuevos descargados (' + man.generado.slice(0, 10) + '): se usarán al abrir la app.');
      } catch (e) {
        return anotar('No se han podido bajar los datos' + (e && e.name === 'AbortError' ? ' (tarda demasiado)' : ': ' + (window.textoError ? window.textoError(e, 'ha fallado algo').replace(/^./, function (c) { return c.toLowerCase(); }).replace(/\.$/, '') : (e && e.message) || 'error')) + '. Se siguen usando los que ya hay.');
      } finally { clearTimeout(t); }
    })();
    ocupado = p;
    var libre = function () { if (ocupado === p) ocupado = null; };
    p.then(libre, libre);
    return p;
  }

  // Si estos datos ya se están usando, no hay nada pendiente
  if (vale) quitar(P + 'pendiente');

  window.BUSSEV_OTA = {
    FORMATO: FORMATO,
    leer: leer,
    actualizar: actualizar,
    /* qué datos se están usando ahora: la fecha de los de internet, o '' si son los que lleva la app */
    usando: function () { return vale ? meta.generado : ''; },
    pendiente: function () { return ls(P + 'pendiente') === '1'; },
    estado: function () { var e = json(ls(P + 'estado') || 'null'); return e && e.texto ? e : null; },
    borrar: function () { ARCHIVOS.concat(['meta', 'visto', 'pendiente', 'estado']).forEach(function (n) { quitar(P + n); }); },
  };
})();
