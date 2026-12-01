// Explica en palabras QUÉ ha cambiado, para no tener que comparar archivos a mano.
//
//   node scripts/resumen_cambios.mjs --datos
//       Compara los datos oficiales (TUSSAM, horario por parada, Metro y Cercanías) del último commit con los
//       recién descargados. Escribe en $GITHUB_OUTPUT «titulo» (para el mensaje del commit automático) y deja
//       la lista en $RUNNER_TEMP/resumen_datos.md (y en $GITHUB_ENV como DATOS_MD, para la publicación).
//       Ejemplo de título: «Datos oficiales: Cercanías (horario de C2 y C5)».
//
//   node scripts/resumen_cambios.mjs --version <etiqueta anterior>
//       Lista los commits desde la versión publicada anterior (lo que se ha hecho en esta) y lo deja en
//       $GITHUB_ENV como CAMBIOS_MD, para la descripción de la versión en Releases.
//
// Nunca hace fallar la compilación: ante cualquier problema, avisa y sale con 0.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const git = (...a) => { try { return execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return null; } };
const orden = (a, b) => String(a).localeCompare(String(b), 'es', { numeric: true });
const junta = (xs) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`);
const corta = (xs, max = 10) => (xs.length > max ? [...xs.slice(0, max), `${xs.length - max} más`] : xs);
// Los archivos son «window.ALGO = {…};»: se quita lo de delante y detrás y se lee el JSON
const json = (txt) => { if (!txt) return null; try { return JSON.parse(txt.slice(txt.indexOf('=') + 1).trim().replace(/;\s*$/, '')); } catch { return null; } };
const antes = (f) => json(git('show', `HEAD:${f}`));
const ahora = (f) => { try { return json(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// Claves «LINEA|sentido» de unos horarios cuyo contenido ha cambiado (o que aparecen o desaparecen)
const lineasCambiadas = (hv, hn) => {
  const a = hv?.l || {}, b = hn?.l || {};
  return [...new Set([...Object.keys(a), ...Object.keys(b)].filter((k) => !igual(a[k], b[k])).map((k) => k.split('|')[0]))].sort(orden);
};
const escribe = (f, txt) => { if (f) fs.appendFileSync(f, txt); };
const multilinea = (k, v) => { const d = `FIN_${Math.random().toString(36).slice(2)}`; return `${k}<<${d}\n${v}\n${d}\n`; };

function datos() {
  const partes = [], lista = [];

  // TUSSAM: líneas y paradas (lo detallado ya lo cuenta scripts/novedades.mjs en las Novedades)
  const dv = antes('www/data.js'), dn = ahora('www/data.js');
  if (dv && dn && !igual(dv, dn)) {
    const Lv = new Map(dv.lineas.map((l) => [String(l.numero), l])), Ln = new Map(dn.lineas.map((l) => [String(l.numero), l]));
    const nuevas = [...Ln.keys()].filter((n) => !Lv.has(n)).sort(orden), quitadas = [...Lv.keys()].filter((n) => !Ln.has(n)).sort(orden);
    const rec = (d) => { const m = new Map(); for (const [c, l, s, o] of d.recorridos) { const k = String(l); if (!m.has(k)) m.set(k, []); m.get(k).push(`${s}:${o}:${c}`); } for (const v of m.values()) v.sort(); return m; };
    const Rv = rec(dv), Rn = rec(dn);
    const cambian = [...Ln.keys()].filter((n) => Lv.has(n) && (!igual(Lv.get(n), Ln.get(n)) || !igual(Rv.get(n), Rn.get(n)))).sort(orden);
    const pv = new Set(dv.paradas.map((p) => String(p.codigo))), pn = new Set(dn.paradas.map((p) => String(p.codigo)));
    const paradasNuevas = [...pn].filter((c) => !pv.has(c)).length, paradasQuitadas = [...pv].filter((c) => !pn.has(c)).length;
    const t = [];
    if (nuevas.length) t.push(`línea${nuevas.length > 1 ? 's' : ''} nueva${nuevas.length > 1 ? 's' : ''} ${junta(corta(nuevas))}`);
    if (quitadas.length) t.push(`sin la${quitadas.length > 1 ? 's' : ''} ${junta(corta(quitadas))}`);
    if (cambian.length) t.push(`cambios en ${cambian.length > 1 ? 'las líneas' : 'la línea'} ${junta(corta(cambian))}`);
    if (paradasNuevas || paradasQuitadas) t.push([paradasNuevas ? `${paradasNuevas} parada${paradasNuevas > 1 ? 's' : ''} nueva${paradasNuevas > 1 ? 's' : ''}` : '', paradasQuitadas ? `${paradasQuitadas} que desaparece${paradasQuitadas > 1 ? 'n' : ''}` : ''].filter(Boolean).join(' y '));
    if (!t.length) t.push('datos revisados');
    partes.push(`TUSSAM (${t.join('; ')})`);
    lista.push(`- **Autobuses de TUSSAM:** ${t.join('; ')}.`);
  }

  // Trazado de las líneas en el mapa (geojson/lineas.json)
  let gv = null, gn = null;
  try { gv = JSON.parse(git('show', 'HEAD:geojson/lineas.json') || 'null'); gn = JSON.parse(fs.readFileSync('geojson/lineas.json', 'utf8')); } catch { /* sin trazado */ }
  if (gn && !igual(gv, gn)) {
    const por = (g) => { const m = new Map(); for (const f of g?.features || []) { const k = String(f.properties?.LabelLinea ?? f.properties?.Linea ?? ''); m.set(k, [...(m.get(k) || []), JSON.stringify(f.geometry)].sort()); } return m; };
    const a = por(gv), b = por(gn);
    const ls = [...new Set([...a.keys(), ...b.keys()])].filter((k) => k && !igual(a.get(k), b.get(k))).sort(orden);
    const t = ls.length ? `trazado de ${ls.length > 1 ? 'las líneas' : 'la línea'} ${junta(corta(ls))}` : 'trazado revisado';
    partes.push(`TUSSAM (${t})`);
    lista.push(`- **Trazado en el mapa:** ${ls.length ? `cambia en ${ls.length > 1 ? 'las líneas' : 'la línea'} ${junta(corta(ls, 20))}` : 'revisado, sin cambios de línea'}.`);
  }

  // Horario de cada parada (a qué hora pasa cada línea)
  const hv = antes('www/horarios.js'), hn = ahora('www/horarios.js');
  if (hn && !igual(hv, hn)) {
    const ls = lineasCambiadas(hv, hn);
    const t = ls.length ? `horario por parada de ${ls.length > 1 ? 'las líneas' : 'la línea'} ${junta(corta(ls))}` : 'horario por parada revisado';
    partes.push(`TUSSAM (${t})`);
    lista.push(`- **Horario en las paradas:** ${ls.length ? `cambia en ${ls.length > 1 ? 'las líneas' : 'la línea'} ${junta(corta(ls, 20))}` : 'revisado, sin cambios de línea'}.`);
  }

  // Metro de Sevilla
  const mv = antes('www/metro.js'), mn = ahora('www/metro.js');
  if (mn && !igual(mv, mn)) {
    const t = [];
    if (!igual(mv?.horarios, mn.horarios)) t.push('horario');
    if (!igual(mv?.estaciones, mn.estaciones)) t.push('estaciones');
    if (!igual(mv?.recorridos, mn.recorridos)) t.push('recorrido');
    const txt = t.length ? junta(t) : 'datos revisados';
    partes.push(`Metro (${txt})`);
    lista.push(`- **Metro de Sevilla:** cambia ${txt}.`);
  }

  // Cercanías Renfe
  const cv = antes('www/cercanias.js'), cn = ahora('www/cercanias.js');
  if (cn && !igual(cv, cn)) {
    const et = new Map((cn.lineas || []).map((l) => [String(l.numero), l.etiqueta || l.numero]));
    const nom = (k) => et.get(k) || k;
    const hor = lineasCambiadas(cv?.horarios, cn.horarios).map(nom);
    const t = [];
    if (hor.length) t.push(`horario de ${junta(hor)}`);
    if (!igual(cv?.estaciones, cn.estaciones)) t.push('estaciones');
    if (!igual(cv?.recorridos, cn.recorridos)) t.push('recorridos');
    if (!igual(cv?.lineas, cn.lineas)) t.push('líneas');
    const txt = t.length ? junta(t) : 'datos revisados';
    partes.push(`Cercanías (${txt})`);
    lista.push(`- **Cercanías Renfe:** cambia ${txt}.`);
  }

  // Varias partes de TUSSAM se juntan en una sola
  const tussam = partes.filter((p) => p.startsWith('TUSSAM (')).map((p) => p.slice(8, -1));
  const resto = partes.filter((p) => !p.startsWith('TUSSAM ('));
  const todas = [...(tussam.length ? [`TUSSAM (${tussam.join('; ')})`] : []), ...resto];
  const titulo = todas.length ? `Datos oficiales: ${todas.join(', ')}` : 'Datos oficiales revisados';
  const md = lista.length ? `### Datos oficiales actualizados\n${lista.join('\n')}` : '';
  console.log(titulo); if (md) console.log(md);
  escribe(process.env.GITHUB_OUTPUT, `titulo=${titulo.replace(/\n/g, ' ').slice(0, 240)}\n`);
  escribe(process.env.GITHUB_ENV, multilinea('DATOS_MD', md));
  if (process.env.RUNNER_TEMP) fs.writeFileSync(`${process.env.RUNNER_TEMP}/resumen_datos.md`, lista.join('\n'));
}

function version(anterior) {
  let cambios = '';
  const rango = anterior && git('rev-parse', '--verify', '-q', `refs/tags/${anterior}`) ? `${anterior}..HEAD` : 'HEAD~15..HEAD';
  const log = git('log', '--no-merges', '--format=%s', rango) || '';
  const lineas = log.split('\n').map((x) => x.trim()).filter(Boolean)
    .filter((x) => !/^Recorridos por calle actualizados|^Calles OSM: revisión/.test(x));   // tareas automáticas sin interés
  if (lineas.length) cambios = `### Qué hay en esta versión\n${lineas.slice(0, 20).map((x) => `- ${x}`).join('\n')}`;
  console.log(cambios || '(sin cambios que contar)');
  escribe(process.env.GITHUB_ENV, multilinea('CAMBIOS_MD', cambios));
}

try {
  const [modo, arg] = process.argv.slice(2);
  if (modo === '--datos') datos();
  else if (modo === '--version') version(arg);
  else console.log('Uso: --datos | --version <etiqueta anterior>');
} catch (e) {
  console.log(`::warning::No se ha podido hacer el resumen de cambios: ${e.message}`);
}
