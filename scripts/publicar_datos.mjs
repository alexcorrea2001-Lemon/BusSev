// Genera datos/*.json y datos/manifest.json a partir de los datos de www/ (data.js, recorridos.js, horarios.js,
// metro.js y cercanias.js). La app los baja por internet (www/ota.js), así que los horarios, paradas y recorridos
// nuevos llegan al móvil sin tener que instalar un APK.
//  - Son JSON (no JavaScript): la app no ejecuta nada de lo que baja.
//  - El manifiesto solo cambia de fecha ("generado") si ha cambiado algún dato: así la app sabe si hay algo nuevo.
//  - FORMATO: súbelo si cambias cómo se guardan los datos; las apps antiguas ignoran lo que no entienden.
// Uso: node scripts/publicar_datos.mjs [raiz]      (por defecto, la carpeta del repositorio)
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const FORMATO = 1;
export const ARCHIVOS = [   // nombre -> [archivo de www/, variable global que define]
  ['data', 'data.js', 'BUSSEV_DATA'],
  ['recorridos', 'recorridos.js', 'BUSSEV_RECORRIDOS'],
  ['horarios', 'horarios.js', 'BUSSEV_HORARIOS'],
  ['metro', 'metro.js', 'BUSSEV_METRO'],
  ['cercanias', 'cercanias.js', 'BUSSEV_CERCANIAS'],
];

export function leerGlobal(texto, variable) {
  const ctx = { window: {} };
  vm.runInNewContext(texto, ctx, { timeout: 20000 });
  return ctx.window[variable];
}

export function publicar(raiz, { ahora = new Date().toISOString() } = {}) {
  const dirDatos = path.join(raiz, 'datos');
  fs.mkdirSync(dirDatos, { recursive: true });
  let anterior = null;
  try { anterior = JSON.parse(fs.readFileSync(path.join(dirDatos, 'manifest.json'), 'utf8')); } catch { /* primera vez */ }
  const archivos = {}; let cambio = !anterior || anterior.formato !== FORMATO;
  for (const [nombre, fichero, variable] of ARCHIVOS) {
    const origen = path.join(raiz, 'www', fichero);
    if (!fs.existsSync(origen)) continue;
    const valor = leerGlobal(fs.readFileSync(origen, 'utf8'), variable);
    if (valor == null || typeof valor !== 'object') throw new Error(`${fichero}: no define ${variable}`);
    const json = JSON.stringify(valor);
    const huella = crypto.createHash('sha256').update(json, 'utf8').digest('hex').slice(0, 16);
    archivos[nombre] = { huella, bytes: Buffer.byteLength(json, 'utf8') };
    if (!anterior?.archivos?.[nombre] || anterior.archivos[nombre].huella !== huella) cambio = true;
    const destino = path.join(dirDatos, nombre + '.json');
    if (!fs.existsSync(destino) || fs.readFileSync(destino, 'utf8') !== json) fs.writeFileSync(destino, json);
  }
  if (anterior && Object.keys(anterior.archivos || {}).some((n) => !archivos[n])) cambio = true;
  const manifiesto = { formato: FORMATO, generado: cambio ? ahora : anterior.generado, archivos };
  fs.writeFileSync(path.join(dirDatos, 'manifest.json'), JSON.stringify(manifiesto, null, 1) + '\n');
  return { cambio, manifiesto };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const raiz = path.resolve(process.argv[2] || path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
  const { cambio, manifiesto } = publicar(raiz);
  console.log(cambio ? `Datos publicados (generado ${manifiesto.generado})` : 'Los datos no han cambiado.');
  for (const [n, a] of Object.entries(manifiesto.archivos)) console.log(`  ${n}: ${a.bytes} bytes · ${a.huella}`);
}
