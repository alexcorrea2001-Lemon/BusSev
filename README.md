# BusSev 🚌

**BusSev** es una app para Android para moverte en los autobuses de **TUSSAM** (Sevilla).
Te dice cuánto le falta a tu autobús, dónde va cada uno en el mapa (siguiendo las calles de verdad),
cuánto saldo tiene tu tarjeta y los avisos de desvíos y obras. Es gratis, no tiene anuncios y no te pide registrarte.

> BusSev es un proyecto personal e independiente. **No es la app oficial de TUSSAM** ni tiene relación con TUSSAM.
> Los datos los saca de las webs y los datos abiertos públicos de TUSSAM y del Ayuntamiento de Sevilla,
> igual que harías tú con el navegador.

<sub>Las capturas de este README están hechas con datos de ejemplo (paradas reales de Sevilla, tiempos y saldo inventados) y el mapa de fondo simplificado.</sub>



## BusSev en pocas palabras

- ⏱️ **Cuánto le falta a tu autobús**, en directo, en tus paradas favoritas, en el widget y en la cortina del móvil.
- 🔔 **Te avisa** cuando llega tu bus (también cada día a la misma hora), te dice si **llegas o no llegas** andando
  y te avisa **una parada antes de bajarte**.
- 🗺️ **Dónde va cada autobús** en el mapa, por las calles de verdad, y los **desvíos** dibujados.
- 🧭 **Cómo llegar** a cualquier sitio, ahora o a una hora, combinando bus, Metro, Cercanías y Sevici.
- 💳 El **saldo de tu tarjeta** acercándola al móvil, con su **historial** y cuándo te quedarás sin saldo.
- ✨ **Tu año en BusSev**: tu resumen del año (paradas, líneas, hora punta…) para ver y compartir.
- ⚠️ Los **avisos de TUSSAM** (desvíos, obras, horarios especiales) de tus líneas.
- 🎨 Todo **a tu gusto**: colores, estilos, iconos, temáticas de Sevilla… y pensada para **gastar poca batería y datos**.

### Índice
[Favoritas](#favoritas) · [Parada](#parada) · [Avisos de llegada](#avisos-llegada) · [Cómo llegar](#como-llegar) ·
[Avísame al bajar](#avisame-bajar) · [Mapa](#mapa) · [Buscador](#buscador) · [Líneas](#lineas) · [Cerca](#cerca) ·
[Tarjeta](#tarjeta) · [Tu año](#tu-anio) · [Avisos de TUSSAM](#avisos-tussam) ·
[Widgets](#widgets) · [Sin conexión](#sin-conexion) · [Batería y datos](#bateria-datos) · [Ajustes](#ajustes) ·
[Instalar](#instalar) · [Preguntas](#preguntas)

---

## ¿Qué puedo hacer con BusSev?

<a id="favoritas"></a>

### ⭐ Favoritas
Guarda las paradas que más usas y ve de un vistazo cuánto le falta a cada autobús.
- **Tiempos en directo** de cada línea, con el siguiente autobús y a qué distancia va. Se actualizan solos (cada
  30 s, 1 min, los segundos que tú pongas (de 10 s a 10 min)… o solo al tocar ⟳, a tu elección) y dejan de pedirse cuando no miras la pantalla.
- Ordénalas como quieras (ves al momento en qué puesto queda la parada) y **agrúpalas** por títulos («Casa», «Trabajo»…).
- **La más cercana, arriba** (opcional, en Ajustes): se ordenan solas según dónde estés; en casa sale primero «Casa»
  y en el trabajo, «Trabajo». Usa la última ubicación del móvil, sin preguntar.
- Arriba, **una fila baja** con los **avisos de TUSSAM** que afectan a tus líneas y, del 1 de diciembre al 15 de
  enero, **«Tu año»**.
- **El alumbrado**: en las fiestas y los días señalados de Sevilla, la cabecera es un **arco de bombillas** con el nombre
  del día y una **barra de horario**: de qué hora a qué hora hay autobuses de día y de noche, y en qué punto estás ahora.
  Las bombillas se encienden al abrir la app (y si tocas el arco); después no se mueve nada, así que no gasta batería. Se
  apaga en *Ajustes → Apariencia → Luces en Favoritas* y entonces el horario sale en una tarjeta. El resto del año, esa
  tarjeta con la barra solo sale los sábados, domingos, festivos y días con otro horario.
- **Desvíos en tus líneas**: si TUSSAM ha cambiado hoy el recorrido de una línea de tus favoritas, te lo dice arriba.
- Te avisa de lo que importa hoy: **buses nocturnos** (plegados, se abren cuando quieres), **servicios especiales**
  (Feria, Semana Santa), **festivos, fines de semana y días con horario especial** (Nochebuena, Nochevieja…), **saldo bajo** o **tarjeta a punto de caducar**, y si estás
  **sin conexión**. Si ese día no hay ningún autobús (de noche, o TUSSAM no responde), lo dice claro en vez de dejar la lista vacía.
- Los **avisos de llegada** que tienes puestos, con su hora y el anillo de lo que falta, para quitarlos de un toque.
- El aviso de TUSSAM también sale dentro de cada parada a la que le toca.
- **Consejos**: de vez en cuando (como mucho uno al día) una tarjetita con algo que la app hace y quizá no sabes.
  «Entendido» y no vuelve; «No más consejos» los apaga (se vuelven a encender en Ajustes).

#### 🎨 Personalizar cada parada (con vista previa en directo, a pantalla completa)
- **Aspecto**: nombre propio, **icono** (casa, trabajo, cole, universidad, médico, compras, deporte, café, comer, ocio,
  parque, iglesia, estación, aeropuerto, centro, familia, favorita), **color** y **11 estilos de tarjeta**:
  Clásico, Teñido, Degradado, Contorno, Neón, Cristal, Panel de parada, Azulejo, Retro, Semana Santa y Feria.
- **Qué mostrar**: tarjeta **compacta** (una sola línea con el próximo bus), **ocultar la dirección**,
  **«Llegando» animado**, y elegir **qué líneas** ver en esa parada.
- **Orden**: grupo y posición en la lista.

<p align="center"><img src="docs/capturas/favoritas.jpg" alt="Pantalla de Favoritas" width="240"> <img src="docs/capturas/personalizar.jpg" alt="Personalizar una parada" width="240"></p>

<a id="parada"></a>

### 🚏 Parada
- Arriba, limpio: el nombre, tu nombre para ella, el **número de poste** y la dirección.
- Botones **Personalizar** (o Guardar) · **Cómo llegar** · **Avisar**.
- **Minutos** que le faltan a cada línea. El **filtro son los propios números de línea**, con su color, dentro de
  la tarjeta: toca uno y los demás se apagan. Abajo, el indicador **En directo**.
- Si TUSSAM no da tiempos, te enseña los **próximos según el horario oficial**.
- TUSSAM quita al autobús de la lista cuando llega a la parada. Si lo veías «Llegando» y desaparece, sale un minuto
  como **«Acaba de llegar»** (en la lista y en el mapa), para que no parezca que el siguiente es el que está parado.
- **Horario en esta parada**: primer y último paso de hoy de cada línea y cada cuánto pasa, según el horario oficial
  (GTFS) y con las paradas que TUSSAM da hoy: si hay un desvío, la parada nueva también tiene su horario (calculado).
- **Mapa** con la parada, los autobuses que vienen y el camino que les queda (también en pantalla completa).
- Avisos de TUSSAM que afectan a la parada y si es **accesible** para silla de ruedas (♿).
- **Lectura en voz alta** de los tiempos (si la activas, también al abrir la parada).

<p align="center"><img src="docs/capturas/parada.jpg" alt="Ficha de una parada" width="260"></p>

<a id="avisos-llegada"></a>

### 🔔 Avisos de llegada
Desde una parada, toca un autobús y elige cómo quieres que te avise:
- **Avísame cuando llegue**: una notificación cuando le falten los minutos que digas, con el **sonido** que elijas
  (campanas, ding-dong, marimba o estación), aunque tengas la app cerrada. En los últimos 15 minutos verás la
  **cuenta atrás** con la barra del autobús acercándose (como chip en Android 16) y el botón **«Quitar aviso»**.
  Con el móvil en silencio o en vibración, el aviso vibra igualmente.
- **Avisos que se repiten**: «de lunes a viernes, desde las 7:40, avísame cuando al 27 le falten 5 min». Lo pones
  una vez y cada día el móvil lo vigila solo con TUSSAM, aunque no abras la app (y aunque reinicies el móvil).
  Los ves y los quitas en Ajustes.
- **¿Llego o no llego?**: si abres la parada estando en ella o yendo hacia ella, la notificación te dice cuánto le
  falta a tu bus y si llegas andando: 🟢 con margen, 🟡 aligera o 🔴 no llegas (y cuándo pasa el siguiente).
- **📳 Modo sensor**: te guardas el móvil y vibra según se acerca tu autobús, sin mirar la pantalla. Empieza cuando
  faltan 5 minutos y da un aviso por minuto cada vez más fuerte (un toque suave, dos, tres, uno largo y, al llegar,
  uno muy fuerte). En Android 16 los minutos salen también como un chip en la barra de arriba.

<p align="center"><img src="docs/capturas/avisos-llegada.jpg" alt="Crear un aviso de llegada" width="260"></p>

<a id="como-llegar"></a>

### 🧭 Cómo llegar
Te dice qué coger para ir de un sitio a otro: **directo o con transbordo**, ordenado por la hora a la que llegas.
- **Salir ahora**, **salir a las…** o **llegar antes de las…** (te propone la que más tarde te deja salir de casa),
  con el botón **«Avísame para salir»**: una notificación 5 minutos antes de tu hora de salida. La hora se elige
  con botones **− y +** (de 5 en 5 minutos) y te dice si es hoy o mañana.
- Busca **calles con número de portal**, **sitios** (hospitales, centros comerciales, estaciones…), **paradas** o
  tu ubicación. Guarda los **sitios recientes**.
- **Combinar con** (se activa en casillas, apagado de serie): **Metro** (Línea 1), **Cercanías Renfe** (C1 a C5) y
  **bici Sevici** (con las bicis y los huecos libres en ese momento).
- Usa las **paradas de hoy**: si TUSSAM ha cambiado una línea por un desvío, no te manda a una parada sin servicio.
- Cada opción explica los tramos andando, en bus, metro o tren, con horas de salida y llegada.

<p align="center"><img src="docs/capturas/como-llegar.jpg" alt="Cómo llegar" width="260"></p>

<a id="avisame-bajar"></a>

### 🛎️ Avísame al bajar
Dile a BusSev en qué parada te bajas y sigue tu viaje con el GPS: ves cuántas paradas te quedan y a qué hora llegas,
y te avisa **una parada antes de la tuya**. Con **«Compartir mi viaje»** mandas por WhatsApp (o lo que quieras)
«Voy en el 27, me bajo en … sobre las 9:40».

<p align="center"><img src="docs/capturas/avisame-bajar.jpg" alt="Viaje en curso con Avísame al bajar" width="260"></p>

<a id="mapa"></a>

### 🗺️ Mapa
- Todas las paradas de Sevilla. Toca una línea y verás su **recorrido real por las calles** y
  **los autobuses que van por ella ahora mismo**, moviéndose solos y mirando hacia donde van.
- **Estilo del mapa**: oscuro, claro, como el tema de la app o **satélite** (fotos aéreas oficiales del IGN con los
  nombres de las calles encima).
- Capas opcionales (apagadas de serie, en *Ajustes → Mapa*): **Metro de Sevilla**, **Cercanías Renfe** con sus
  estaciones y próximos trenes, y **estaciones Sevici** con bicis y huecos libres en directo.
- Nombres de calles, paradas y recorridos se pueden encender o apagar.

> El recorrido de cada línea es el **trazado oficial** que publica el Ayuntamiento de Sevilla en datos abiertos,
> así que el autobús va por su calle de verdad, no en línea recta entre paradas.

> TUSSAM no publica el GPS de sus autobuses: BusSev calcula dónde está cada uno a partir de la distancia
> que da TUSSAM. Es una posición **aproximada**, pero muy cercana a la real.

<p align="center"><img src="docs/capturas/mapa-linea.jpg" alt="Una línea con sus autobuses en el mapa" width="260"></p>

<a id="buscador"></a>

### 🔎 Buscador
En la barra de arriba, en cualquier pantalla, busca **por número de poste**, **por nombre de la parada o la calle**,
**por línea** o por el **nombre que le diste a tu favorita** («Casa»). Los resultados salen al momento mientras escribes.
- **Sitios y calles**: la Giralda, un hospital, una dirección con número… Al tocarlo ves las **paradas más cerca**
  (y cuánto andas) y el botón **«Cómo llegar aquí»**.
- **Perdona las erratas**: «macarnea» encuentra la Macarena.
- **Búsquedas recientes**: al tocar el buscador vacío salen las paradas, líneas y sitios que abriste.

<p align="center"><img src="docs/capturas/buscador.jpg" alt="Buscador con paradas y sitios" width="260"></p>

<a id="lineas"></a>

### 🛣️ Líneas
- Todas las líneas, con filtro de nocturnas.
- Lista de paradas de cada línea, en los dos sentidos, con el **tiempo de llegada** de los autobuses al lado de cada
  parada y las demás líneas que paran en ella.
- **Desvíos dibujados**: si una línea tiene un desvío por obras o un evento, en su mapa sale el **tramo que no hace**
  en rojo, sus **paradas sin servicio** tachadas (también en la lista) y la **parada provisional** (P naranja). Se lee
  del aviso de TUSSAM; si el aviso no dice qué paradas son, la línea sale discontinua con el enlace al aviso.
  Si se sabe por dónde va ahora (la parada provisional del aviso, o una parada nueva que da TUSSAM en directo), el
  **camino nuevo** se dibuja por las calles: en naranja con el aviso, o como parte de la línea con las paradas en directo.

<p align="center"><img src="docs/capturas/desvio.jpg" alt="Desvío dibujado en el mapa de una línea" width="260"></p>

<a id="cerca"></a>

### 📍 Cerca
Las paradas que tienes cerca y cuánto le falta a cada autobús. Si tienes la ubicación apagada, te avisa al momento.

<p align="center"><img src="docs/capturas/cerca.jpg" alt="Paradas cerca de ti" width="260"></p>

<a id="tarjeta"></a>

### 💳 Tarjeta
- **Acerca tu tarjeta TUSSAM al móvil** (NFC) y BusSev la reconoce, o escribe su número.
- Ve su **saldo**, tipo, caducidad y **cuántos viajes te quedan** (con el precio actual de TUSSAM).
- Guarda varias tarjetas y ordénalas (y elige cuál es la primera).
- **Historial del saldo** con gráfica (las recargas salen en verde) y la **previsión**: «a tu ritmo (unos 5 € a la
  semana), te quedas sin saldo hacia el sábado 28». Se apunta cada vez que consultas la tarjeta.
- **Válida hasta** y **cada viaje**: si la tarjeta lleva fecha de validez, la ves junto al saldo (y te avisa al
  acercarse); si no, te dice lo que cuesta cada viaje. **Actualizar** repone los datos en su sitio, sin cerrar la tarjeta.
- **Avisos**: te avisa si te queda poco saldo o si la tarjeta va a caducar. Al abrir la app revisa sola tus
  tarjetas (cada hora, cada 3 h o cada 6 h, a tu elección).
- **Tarifas y títulos de viaje** actualizados desde la web de TUSSAM.

#### 🎨 Personalizar cada tarjeta (con vista previa en directo, a pantalla completa)
- **Tarjeta**: nombre, **icono** (17: tarjeta, autobús, persona, familia, casa, trabajo, estudios, compras, deporte,
  ocio, favorita, huella, avión, café, bici, música…), **color** y **ocultar el número** (solo se ven los 4 últimos).
- **Acabados**: **brillo** como el de las cartas coleccionables, en cinco estilos — **Holo** (bandas de arcoíris),
  **Cosmos** (el arcoíris dentro de burbujas y estrellas), **Rayado** (rayitas finas), **Destello** (una franja de
  luz que cruza) y **Oro** (una lámina dorada) — con su **intensidad** (suave, media o fuerte), en su propia pestaña
  «Brillo». La luz sigue tu dedo y se mueve al inclinar el móvil; quieta no gasta nada. Y **purpurina**: destellos
  diminutos que se encienden de vez en cuando.
- **Darle la vuelta**: toca la tarjeta abierta y gira en 3D. Por detrás, el **saldo**, los **viajes que te quedan**
  y la **caducidad**, como el reverso de una tarjeta de verdad.
- **Diseño**: 14 dibujos de Sevilla, al estilo cartel — La Giralda, Torre del Oro, Puente de Triana, Azulejo,
  Plaza de España, Las Setas, Caseta de Feria, Paso de palio, Nazarenos, Naranjos, Arcos del Alcázar, Abanico,
  Santa Cruz y Autobús — o **una foto tuya** de fondo.
- **Marco**: dorado, plateado, bronce, oro rosa, arcoíris, neón, doble blanco, azulejo, lunares, cordón morado
  y madera. Cada marco se ve ya puesto sobre tu tarjeta con su dibujo o su foto.

<p align="center"><img src="docs/capturas/tarjeta.jpg" alt="Tarjeta TUSSAM" width="240"> <img src="docs/capturas/saldo.jpg" alt="Historial del saldo y previsión" width="240"></p>

<a id="tu-anio"></a>

### ✨ Tu año en BusSev
Del **1 de diciembre al 15 de enero**, Favoritas te enseña una tarjeta (**«Tu año»**, en la fila de arriba) con tu resumen del año en **historias a pantalla completa**
(toca a la derecha para avanzar, a la izquierda para volver, mantén pulsado para pausar): los días que usaste BusSev
y tu mes más busero, tu **parada y tu línea del año**, tu hora punta, los avisos que te salvaron, lo que gastaste en el bonobús y
**qué tipo de viajero eres** (Búho, Madrugador, Explorador, Previsor…). Al final, una tarjeta para **compartir**
como imagen. Fuera de esas fechas no aparece. Todo se calcula en tu móvil y va en
la copia de seguridad; solo sale la imagen que tú compartas.

<a id="avisos-tussam"></a>

### ⚠️ Avisos de TUSSAM
Desvíos, obras y horarios especiales, con sus **PDF e imágenes**. BusSev los revisa al abrirse (como mucho una vez
por hora) y te manda una notificación si hay uno nuevo en **tus líneas** (las de tus favoritas), en **todas** o en
ninguna, a tu elección.
- Elige **dónde verlos**: en Favoritas, en cada parada favorita, al abrir una parada o al abrir una línea.
- **Silencio de noche** (de 23:00 a 8:00, o las horas que elijas): los avisos que salgan de noche no suenan y te
  llegan por la mañana.

<p align="center"><img src="docs/capturas/avisos-tussam.jpg" alt="Avisos de TUSSAM" width="260"></p>

<a id="widgets"></a>

### 📲 Widgets, accesos directos y ajustes rápidos
- **Widget de paradas**: una parada con sus próximos autobuses, o **«Mis favoritas»** (tus 3 primeras paradas, cada
  una con sus dos próximos buses). Se adapta al tamaño (más alto, más filas) y tiene botón para refrescar. Con la
  pantalla apagada no gasta datos: enseña «De las 9:40 · toca ⟳» y se actualiza al tocarlo o al abrir la app.
- **Widget de saldo**: tu tarjeta con el saldo y los viajes que te quedan (de la última consulta en la app).
- **Accesos directos**: mantén pulsado el icono de BusSev y abre al momento una de tus 4 primeras favoritas.
- **Botón en los ajustes rápidos** (al bajar la cortina): el próximo bus de tu primera favorita, «27 · 4 min».
  Tócalo para refrescar sin abrir la app. Se añade editando los botones de la cortina.

<a id="sin-conexion"></a>

### ✈️ Sin conexión
Si te quedas sin datos, BusSev te sigue enseñando los **últimos tiempos que tenía** (avisándote de que no están al día),
el horario oficial y la información de paradas y líneas, que va guardada dentro de la app.

<a id="bateria-datos"></a>

### 🔋 Batería y datos
- **Ahorro de batería** (automático, siempre o nunca): en automático se pone solo con el ahorro de batería de
  Android o con un 15 % o menos sin cargar, y Ajustes te dice cuándo está ahorrando y por qué. Los tiempos se piden
  como mucho cada minuto, se quedan quietos el cielo de la barra y el brillo de la tarjeta al inclinarla, y el
  widget y el GPS de los viajes gastan menos. Las demás animaciones siguen igual.
- **Ahorro de datos** (sigue al de Android): tiempos cada 45 s como mucho, el cielo y Sevici se consultan menos y la
  versión nueva se busca solo con wifi.
- **Datos gastados**: en Ajustes ves cuánto ha gastado BusSev **este mes y el pasado**, contando todo (la app, el
  widget, los avisos y el mapa).
- Siempre: los tiempos solo se piden mientras miras la pantalla, se piden menos si llevas un rato sin tocar el móvil,
  y todo se para cuando la app está en segundo plano.

<p align="center"><img src="docs/capturas/bateria.jpg" alt="Ahorro de batería y de datos" width="260"></p>

<a id="ajustes"></a>

### ⚙️ Ajustes y a tu gusto
- **Aspecto**: tema claro u oscuro, **color de la app** (incluidos pasteles), **Como mi móvil** (Android 12 o más:
  el color sale de tu fondo de pantalla y cambia si lo cambias), **color de fondo** y fondo **Negro puro** para
  pantallas OLED.
- **Pasos suaves**: al abrir una parada o una línea la pantalla **se desliza**, mientras cargan los tiempos ves su
  **silueta** en vez de un texto, y los botones dan una **vibración muy corta** al tocarlos (si la vibración está encendida).
- **Icono de la app** a elegir: Clásico, Noche, Azulejo, Feria, Semana Santa, Giralda, Verde y **Estaciones**
  (cambia solo con cada estación y te avisa al hacerlo).
  (Al cambiarlo, Android quita el acceso de la pantalla de inicio y hay que volver a ponerlo: te avisa antes.)
- **Sonido del aviso de llegada**: campanas, ding-dong, marimba o estación (se repite 3 veces), con botón para probarlo.
- **Cielo de Sevilla** (opcional): la barra de arriba se pinta con el cielo real de Sevilla — amanecer, día,
  atardecer o noche con estrellas y la luna en su fase — y nubes o lluvia si las hay (previsión de Open-Meteo).
- **Temáticas** que cambian solas, cada una con su arco de luces y sus colores: **Navidad** (con arcos propios en
  Nochebuena, Navidad, Nochevieja, Año Nuevo y Reyes), **Semana Santa**, **Feria** y **Halloween**, y los días sueltos: Día
  de Andalucía, Corpus, Velá de Santa Ana y Virgen de los Reyes. En Ajustes puedes ver cómo queda cada una. Si quieres,
  **pasos, coches de caballos o carrozas** en el mapa en vez de autobuses. Y **Expo 92** (elegible cuando quieras):
  los iconos de la Expo cayendo, la esfera y el monorraíl cruzando la barra de arriba.
- **Tipo de letra**: Atkinson (la de siempre), Nunito (más redondeada) o Lexend (más abierta). Las horas y los
  números de línea no cambian.
- Cada cuánto **se actualizan los tiempos** y si ver los **autobuses en directo** en el mapa.
- **Accesibilidad**: **modo sencillo** (solo lo esencial y botones grandes), tamaño del texto, botones más grandes,
  alto contraste, menos animaciones, vibración y **lectura en voz alta** (también al abrir una parada).
- **Tus datos**: **copia de seguridad** de favoritas (con su aspecto), tarjetas (con sus avisos) y todos los ajustes en un
  archivo, para pasarlo a otro móvil, y la fecha hasta la que valen los datos de líneas y paradas que lleva la app.
- **Actualizaciones**: busca, descarga e instala la versión nueva desde la propia app, y te enseña sus novedades:
  también, cuando la revisión diaria trae datos nuevos de TUSSAM, **qué líneas cambian de
  recorrido, de paradas o de horario** y **cuáles cambian de calle en el mapa**. Cada publicación en *Releases*
  lista además los cambios de esa versión, y los datos automáticos dicen qué han actualizado.


<p align="center"><img src="docs/capturas/ajustes.jpg" alt="Ajustes: tema y temáticas" width="260"> <img src="docs/capturas/alumbrado.jpg" alt="El alumbrado en Nochebuena, Nochevieja, Semana Santa y Feria" width="420"></p>

---

<a id="instalar"></a>

## Cómo instalarla

BusSev no está en Google Play: se instala con un archivo **APK** (el instalador de apps de Android).

1. **Descarga el APK.** Desde el móvil, entra en la página de *Releases* del proyecto
   (te pasarán el enlace) y toca **BusSev.apk**.
2. **Ábrelo.** Cuando termine la descarga, toca el archivo (en la notificación o en *Descargas*).
3. **Permite la instalación.** La primera vez, Android te dirá que no se pueden instalar apps de esa fuente.
   Toca **Ajustes**, activa **Permitir de esta fuente** y vuelve atrás.
4. Toca **Instalar**. Si sale un aviso de *Play Protect* diciendo que la app no es conocida,
   toca **Más detalles → Instalar de todas formas**. Sale porque la app no viene de Google Play, no porque tenga nada malo.
5. ¡Listo! Ya tienes BusSev en tu pantalla de inicio.

**Para actualizarla**, ve a *Ajustes → Actualizaciones → Buscar actualización*, o descarga el APK nuevo,
e instálalo **encima**: no pierdes tus favoritas ni tus tarjetas. BusSev también te avisa sola cuando hay una versión nueva.

### Permisos que te puede pedir
| Permiso | Para qué | ¿Obligatorio? |
|---|---|---|
| **Ubicación** (solo mientras usas la app) | Paradas cerca, Cómo llegar desde donde estás, «Avísame al bajar», ¿Llego o no llego?, favoritas por cercanía | No: solo cuando usas esas funciones |
| **NFC** | Leer tu tarjeta TUSSAM al acercarla | No: también puedes escribir el número |
| **Notificaciones** | Avisos de llegada, de bajada, de saldo bajo y de TUSSAM | No |
| **Alarmas y recordatorios** | Que los avisos de llegada y los que se repiten suenen a su hora exacta | No, pero sin él pueden llegar con retraso |
| **Instalar apps** | Instalar la versión nueva desde la propia app | No: Android te lo pregunta solo la primera vez que actualizas |

Para leer la tarjeta, el **NFC del móvil tiene que estar encendido**. Si está apagado, BusSev te lleva al ajuste con un botón.

---

<a id="preguntas"></a>

## Preguntas frecuentes

**¿Es segura?**
Sí. BusSev solo se conecta con las webs de TUSSAM, el mapa (OpenFreeMap / OpenStreetMap, y las fotos aéreas del
IGN si eliges el mapa satélite), el buscador de direcciones (CartoCiudad y Photon), el tiempo de Sevilla para el
cielo (Open-Meteo), los datos de Sevici (CityBikes) si los activas, OSRM para dibujar por las calles el tramo de un desvío
(solo se le mandan las coordenadas de las paradas, nunca dónde estás) y GitHub para buscar actualizaciones y bajar los horarios, paradas y recorridos nuevos (sin enviar nada tuyo; se puede apagar en Ajustes). No tiene
anuncios ni rastreadores, no guarda tus datos en ningún servidor y todo se queda en tu móvil. No pide tu cuenta de TUSSAM.

**¿Gasta mucha batería o datos?**
No. Solo consulta a TUSSAM mientras miras la pantalla, guarda las respuestas unos segundos para no repetir
consultas, pide menos si llevas un rato sin tocar el móvil y se para cuando la app está en segundo plano. Con poca
batería o con el ahorro de datos de Android gasta todavía menos (ver [Batería y datos](#bateria-datos)), y en
Ajustes puedes ver cuántos datos ha gastado este mes.

**¿Por qué a veces no salen los tiempos?**
Los tiempos vienen de TUSSAM. Si su servicio falla, BusSev reintenta sola, te enseña los últimos datos que tenía
(avisándote de que no están al día) y se actualiza sola cuando vuelve la conexión.

**¿Por qué no sale el saldo de mi tarjeta Solidaria?**
TUSSAM no muestra en su web el saldo de las tarjetas que no se recargan por internet. BusSev te enseña lo que
sí da: el número y la caducidad.

**¿Puedo ver mis viajes (cuándo he picado)?**
No. TUSSAM no publica ese historial en su web pública.

**¿Puedo hacer una copia de mis favoritas y tarjetas?**
Sí: *Ajustes → Tus datos → Copia de seguridad*. Guarda favoritas, tarjetas (con su historial de saldo), ajustes y
lo de «Tu año», y te sirve para pasarlo todo a otro móvil.

---

### El recorrido de las líneas en el mapa
El trazado que se dibuja en el mapa se calcula al compilar (`scripts/recorridos.mjs`) y se guarda en `www/recorridos.js`.
Para cada línea se usa, por orden:
1. **Trazado oficial de TUSSAM** (datos abiertos del Ayuntamiento de Sevilla, capa «TUSSAM_Lineas»), en `geojson/lineas.json`.
   Es la geometría real por calle de (casi) todas las líneas: la fuente más fiable y completa (`scripts/recorridos_tussam.mjs`).
2. **OpenStreetMap** (relaciones `route=bus`) para lo que no esté en el dato oficial (`scripts/recorridos_osm.mjs`, vía Overpass).
3. **OSRM** (rutas por calle de OpenStreetMap) como último recurso.

Si alguna parada de un extremo o de en medio cae lejos del trazado oficial (porque el dato va por una calle paralela),
ese tramo concreto se enlaza siguiendo las calles con OSRM, con línea recta solo como último respaldo. Así ninguna
parada queda suelta y nada se dibuja por encima de las casas.
El trazado oficial se ajusta además a la calzada de OpenStreetMap (rama `calles-osm`); si en algún trozo ese ajuste
se aparta más de 50 m del oficial (una calle que falta en OSM, como Victoria Kent en el desvío de la 13), se descarta y
se dibuja el oficial tal cual, que es lo que enseña la app de TUSSAM.

**Desvíos temporales (obras):** ni el GTFS ni el trazado del Ayuntamiento los traen, así que el mapa no se arregla
compilando. Lo hace la app al abrir una línea: si TUSSAM da hoy una parada que no estaba en el recorrido guardado y cae
a más de 80 m del trazado, ese tramo se vuelve a dibujar pasando por ella (primero en recta y, al momento, por las calles
con OSRM; se guarda 30 días en el móvil). Lo mismo con la parada provisional de un aviso. Las paradas que ya estaban en el
recorrido guardado no cuentan, aunque estén lejos. Si un desvío cambia las calles pero no las paradas, no se puede saber.
Las paradas en directo se usan si cada sentido se parece al guardado o, si la línea tiene un recorrido nuevo, si caen
sobre el trazado oficial o forman un recorrido creíble; si TUSSAM numera los sentidos al revés (el A1 nocturno), se les da
la vuelta, y si falla uno de los dos no se usa nada. Al cambiar se actualizan a la vez la lista de paradas (con «Parada
nueva» y las que ya no hace), el mapa, los autobuses y las líneas de cada parada. Si casi todas las paradas son nuevas, el
recorrido se dibuja entero por las calles. Se guardan 3 horas. A los 20 segundos de abrir la app se repasan solas las
líneas que parecen cambiadas (una parada guardada a más de 150 m del trazado oficial, o un aviso en tus favoritas).

**Se actualiza solo:** `scripts/actualizar_datos.sh` descarga en cada compilación el trazado oficial más reciente del
portal de datos abiertos. Si TUSSAM cambia el recorrido de una línea, la siguiente compilación lo coge solo; si el portal
no responde, se usa el `geojson/lineas.json` que lleva el repositorio. Para forzar otro origen hay un secreto opcional
`TUSSAM_LINEAS_ITEM` (el identificador del item en ArcGIS Online).

### Paradas y recorridos: se actualizan solos
Los horarios oficiales de TUSSAM (GTFS) se descargan **solos** cada día en GitHub
(`scripts/actualizar_datos.sh`), de dos fuentes por orden:
1. El **Punto de Acceso Nacional** del Ministerio de Transportes (donde los publica TUSSAM).
2. **Mobility Database**, que es una copia del anterior.

Solo se usan si el archivo está completo y es igual o más reciente que el que ya hay; si no, se queda el anterior
y la compilación sigue. Los datos nuevos (y el trazado oficial) también se guardan en el repositorio.

**Días especiales.** El calendario oficial dice qué servicio circula cada fecha. `scripts/dias_servicio.py` compara el de cada
día con el normal de ese día de la semana: si un jueves circula como un domingo, o con un horario que no es de ningún día
(24, 25 y 31 de diciembre, puentes…), se apunta la fecha y la app usa ese horario en la línea, la parada y Cómo llegar.
Lo mismo para el Metro y Cercanías, cada uno con su calendario. El archivo de **TUSSAM no marca los festivos ni la
Navidad**, así que para esas fechas la app pone las reglas ella (`REGLAS_DIA` y `festivosDe` en `www/app.js`): festivo =
horario de domingo (también el lunes siguiente si el festivo cae en domingo, y los dos locales: miércoles de Feria y Corpus), y lo que TUSSAM anuncia cada año en su aviso
«Servicio especial Navidad»: el 24 y el 31 de diciembre las últimas salidas son entre las 21:00 y las 21:30 y las
nocturnas empiezan a las 22:00; el 25 y el 1 se empieza a las 9:00. El Metro tampoco trae el 24 y el 31 (último tren a las
21:15). Si algún año cambia, hay que cambiarlo ahí; si el
archivo lo trae, manda el archivo.

**Cada día** (workflow *Datos por internet*, `.github/workflows/datos.yml`) GitHub mira si TUSSAM, Metro o
Renfe han publicado horarios o recorridos nuevos (por ejemplo, cuando una línea cambia de recorrido). Si los hay, los
descarga, recalcula los recorridos por calle, pasa las comprobaciones automáticas y los guarda en el repositorio. Si
alguna comprobación falla, no se publica nada. **No compila ninguna APK por esto**: la APK solo se compila cuando
cambia el código de la app (al subir cambios o a mano), así que no hace falta instalar nada cada semana. Las calles
de OpenStreetMap se revisan una vez al mes. Estas revisiones se mantienen encendidas solas: GitHub apaga las tareas
programadas tras 60 días sin actividad, y cada revisión las vuelve a encender.

#### Datos por internet
Los datos nuevos se guardan, además, como **JSON** en la carpeta `datos/` del repositorio (`scripts/publicar_datos.mjs`
los genera a partir de `www/`; `datos/manifest.json` dice de cuándo son y lleva la huella de cada archivo). La app
(`www/ota.js`) mira ese manifiesto al abrirla y al volver a ella (como mucho cada 6 horas), baja lo que haya
cambiado, comprueba la huella y que los datos tengan sentido, y los guarda en el móvil. Se usan la próxima vez que se
abre la app (si está en Favoritas, se reinicia sola una vez para usarlos). Detalles:
- Son datos, no código: la app no ejecuta nada de lo que baja.
- Si algo falla (sin internet, archivo roto o recortado, sin espacio), se sigue con los datos que lleva la app.
- Solo se usan si son más nuevos que los de la APK instalada (`datos` en `www/version.js`) y el formato coincide
  (`FORMATO` en `www/ota.js` y en `scripts/publicar_datos.mjs`: súbelos a la vez si cambias cómo se guardan).
- En **Ajustes → Datos y versión → Datos por internet** se puede apagar y buscar a mano; dice qué datos se usan.
- Como el repositorio es privado, la app usa el mismo permiso de solo lectura (`ACTUALIZAR_TOKEN`) que para las
  actualizaciones. Sin él no puede bajar los datos y usa los de la APK.

> Los **tiempos en directo** no dependen de esto: salen de TUSSAM en el momento, así que un cambio de recorrido
> se nota en los minutos desde el primer día. Lo que se actualiza con la revisión es el trazado en el mapa,
> el horario oficial de cada parada y Cómo llegar.

### Metro, Cercanías y Sevici
- **Metro de Sevilla**: horarios oficiales (GTFS del Punto de Acceso Nacional), convertidos al compilar en `www/metro.js`
  (`scripts/actualizar_metro.sh`).
- **Cercanías Renfe**: GTFS de Renfe, convertido al compilar en `www/cercanias.js` (`scripts/actualizar_cercanias.sh`).
- **Sevici**: bicis y huecos libres en directo desde la API pública de CityBikes, solo mientras miras el mapa o
  pides una ruta con bici (como mucho una vez cada 90 segundos).
- Metro, Cercanías y el horario de cada parada se cargan solo cuando hacen falta, para que la app arranque rápido.

### Iconos de la app
Los iconos alternativos (Android) y sus miniaturas de Ajustes salen del mismo dibujo: `python3 scripts/iconos_app.py`.

### Servidor propio (opcional)
En `servidor-saldo/` hay un servidor pequeño (Deno Deploy gratis, o Google Cloud Run) que lee el **saldo** de la tarjeta.
Se activa en *Ajustes → Tus datos → Tu servidor*.

También sabe pedir los tiempos de llegada, pero **normalmente TUSSAM no le deja**: su web de tiempos está protegida con
Cloudflare y a los servidores de internet les pide una comprobación de navegador («Just a moment», error 403).
Por eso esa opción viene desactivada y los tiempos se piden desde el móvil. El servidor tiene un diagnóstico en
`/diag/249` que dice qué contesta TUSSAM.

### Número de versión
El nombre de la versión (v1.1.2, v1.1.3…) está en el archivo **`VERSION`** del repositorio: cámbialo cuando quieras
estrenar versión. Cada compilación lleva además un número interno que siempre sube (el contador de GitHub + 100), que es
el que deja instalar la nueva encima. Si vuelves a compilar la misma versión, su publicación en *Releases* se sustituye.

### Botón «Buscar actualización»
Al compilar, GitHub apunta el número de versión en `www/version.js`. La app pregunta a GitHub cuál es la última
versión publicada. Si el repositorio es **privado**, GitHub no deja mirarlo sin entrar: la app abre la página de versiones
para que entres con tu cuenta.

### Créditos
- La forma de pedir y leer los tiempos de llegada (y las rutas internas `/paradas/…/tiempos`, `/cercanas`…) está basada en
  la **[API TUSSAM](https://github.com/686f6c61/API-TUSSAM)** de 686f6c61, publicada con licencia
  [PolyForm Noncommercial 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0) (Copyright (c) 2026 686f6c61).
  Por eso BusSev también es **solo para uso no comercial**. BusSev no usa su servidor: pregunta a TUSSAM desde el móvil.
- Horarios, paradas y accesibilidad de las paradas: GTFS oficial de TUSSAM (Punto de Acceso Nacional).
- **Recorrido de las líneas por calle: trazado oficial de TUSSAM en datos abiertos del Ayuntamiento de Sevilla**
  (IDE Sevilla / cda-idesevilla), capa «TUSSAM_Lineas».
- Posición exacta de las paradas y recorridos de respaldo: © colaboradores de [OpenStreetMap](https://www.openstreetmap.org/copyright)
  (ODbL), consultados al compilar con Overpass y OSRM (`scripts/paradas_osm.mjs`, `scripts/recorridos_osm.mjs` y `scripts/recorridos.mjs`).
- Mapa: OpenFreeMap / OpenStreetMap.

### Licencia
El código de BusSev se publica con la licencia **[PolyForm Noncommercial 1.0.0](LICENSE)**, la misma que la API TUSSAM
en la que se basa la consulta de tiempos. En resumen:
- **Puedes** ver, copiar, modificar y compartir el código para **uso personal**, estudios, investigación o en
  organizaciones **sin ánimo de lucro**, siempre que mantengas el aviso de la licencia.
- **No puedes** usarlo con **fines comerciales**: venderlo, meterle anuncios o usarlo en una empresa.

Lo que no es código de BusSev sigue con su propia licencia:
- **Datos**: horarios y paradas (GTFS de TUSSAM, Punto de Acceso Nacional), trazado de las líneas (datos abiertos del
  Ayuntamiento de Sevilla), paradas y calles de **OpenStreetMap** (© colaboradores de OpenStreetMap, **ODbL**), Metro y
  Renfe (sus GTFS) y Sevici (CityBikes).
- **Marcas**: TUSSAM, Metro de Sevilla, Renfe y Sevici son de sus dueños; la licencia no da ningún permiso sobre ellas.

### Aviso legal
Uso **personal y no comercial**. Proyecto independiente, sin relación con TUSSAM. Los servicios de TUSSAM no son
públicos ni están documentados: si cambian, alguna función puede dejar de ir hasta que se ajuste la app.
