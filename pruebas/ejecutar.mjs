// Comprobaciones automáticas de BusSev. Se ejecutan en GitHub antes de compilar: si alguna falla, NO se publica
// el APK (así un fallo no llega al móvil). También se pueden lanzar a mano: node pruebas/ejecutar.mjs
// Necesitan jsdom (un navegador simulado): npm install --no-save jsdom
import { spawnSync } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '..') + '/';
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'bussev-pruebas-'));
const env = { ...process.env, PRUEBAS_TMP: TMP };
// El orden importa: horario_gtfs deja datos para horas, y novedades para app2.
const PRUEBAS = [
  ['Primer y último autobús (cálculo)', 'python3', ['-I', 'horario_gtfs.py']],
  ['Metro de Sevilla (cálculo del horario)', 'python3', ['-I', 'metro_gtfs.py']],
  ['Cercanías de Sevilla (cálculo del horario)', 'python3', ['-I', 'cercanias_gtfs.py']],
  ['Primer y último autobús (en la app)', 'node', ['horas.mjs']],
  ['Novedades al actualizar', 'node', ['novedades.mjs']],
  ['Recorridos: extremos en las paradas y dibujo anterior', 'node', ['recorridos-gen.mjs']],
  ['Líneas juntas en el mapa (carriles)', 'node', ['carriles.mjs']],
  ['Paradas en vivo del mapa (desvíos y paradas nuevas)', 'node', ['paradas-vivo.mjs']],
  ['Datos por internet (publicar y bajar)', 'node', ['datos-internet.mjs']],
  ['Aviso de versión nueva', 'node', ['aviso_version.mjs']],
  ['Ahorro de batería', 'node', ['reposo.mjs']],
  ['Temáticas, días especiales y vehículos', 'node', ['tematicas.mjs']],
  ['Animaciones, parada e icono', 'node', ['app.mjs']],
  ['Nocturnos, satélite, novedades y actualizar', 'node', ['app2.mjs']],
  ['Avisos de TUSSAM en las paradas', 'node', ['avisos_parada.mjs']],
  ['Avisos configurables y scroll al volver', 'node', ['ajustes_avisos.mjs']],
  ['Horario por parada, Cómo llegar y avisos de viaje', 'node', ['viaje.mjs']],
  ['Líneas con recorrido nuevo (correcciones)', 'node', ['correcciones-lineas.mjs']],
  ['Frecuencia de actualización personalizada', 'node', ['refresco.mjs']],
  ['«Acaba de llegar» (autobús que desaparece al llegar)', 'node', ['acaba.mjs']],
  ['Autobuses en directo: dibujados donde están', 'node', ['buses-mapa.mjs']],
  ['Retoques de las pantallas (2.8.0)', 'node', ['retoques.mjs']],
  ['Con prisas y con datos viejos', 'node', ['prisas.mjs']],
  ['Desvíos por obras en el mapa de la línea', 'node', ['desvio-trazado.mjs']],
  ['Línea con desvío o ruta nueva: lista, mapa y autobuses', 'node', ['linea-cambiada.mjs']],
  ['Actualizar pide tiempos nuevos', 'node', ['refresco-real.mjs']],
  ['El color de la app se lee en las letras; tildes', 'node', ['legible.mjs']],
  ['Ajuste del trazado a las calles (sin cortes ni picos)', 'node', ['pegado.mjs']],
  ['Personalizar favoritas, tarjetas y parada', 'node', ['personalizar.mjs']],
  ['Tu año en BusSev (resumen e historias)', 'node', ['anio.mjs']],
  ['Acabados de la tarjeta (holográfico, purpurina, girar)', 'node', ['acabados.mjs']],
  ['Avisos que se repiten, cercanía, widgets y hora en Cómo llegar', 'node', ['tanda3.mjs']],
  ['Saldo con gráfica, desvíos, silencio de noche y buscador', 'node', ['tarjeta-avisos.mjs']],
  ['Colores del móvil, esqueletos, mapa de sellos y consejos', 'node', ['tanda4.mjs']],
  ['Ahorro de batería y de datos, datos del mes', 'node', ['tanda5.mjs']],
  ['Todas las pantallas sin errores', 'node', ['pantallas.mjs']],
];
let fallos = 0;
for (const [nombre, cmd, args] of PRUEBAS) {
  const t0 = Date.now();
  const r = spawnSync(cmd, [...args, RAIZ], { cwd: AQUI, env, encoding: 'utf8', timeout: 240_000 });
  const ok = r.status === 0;
  console.log(`${ok ? '✓' : '✗'} ${nombre} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  if (!ok) {
    fallos++;
    const salida = `${r.stdout || ''}\n${r.stderr || ''}${r.error ? '\n' + r.error.message : ''}`.trim().split('\n').slice(-25).join('\n');
    console.log(salida.replace(/^/gm, '    '));
  }
}
fs.rmSync(TMP, { recursive: true, force: true });
if (fallos) { console.log(`\n${fallos} comprobación(es) fallida(s): no se publica el APK. Pégale este trozo del log a quien te ayude con la app.`); process.exit(1); }
console.log('\nTodas las comprobaciones han ido bien.');
