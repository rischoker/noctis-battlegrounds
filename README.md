# Noctis Battlegrounds (prototipo)

Shooter de magos en tercera persona para clase. Cada celular muestra el juego en 3D (estilo Free Fire / Valorant); el proyector muestra a Noctis, el lobby con los personajes, el mapa táctico en vivo, los kill cards y la tabla final.

> Nombre provisional. "Magicraft" ya existe en Steam (bilibili) y "MagicCraft" es otro juego PvP: conviene elegir otro antes de publicarlo.

## Cómo se juega

- **Proyector:** abre la página principal y pulsa **OPEN THE ARENA** (activa el sonido). Noctis se presenta: perdió a su maestro más allá del velo y entrena magos en estos campos para traerlo de vuelta (continuación de *Noctis Tower*).
- **Celulares:** escanean el QR (o entran a `/play` con el código de 4 letras), escriben su nombre y eligen túnica.
- **Órdenes:** **Order of Illumination** (cian) y **Coven of the Eclipse** (rojo). En el proyector: ⇄ junto a cada nombre (o arrastrarlo) lo pasa a la otra orden; **BALANCE** reparte por igual, **SHUFFLE** mezcla, **+ BOT / − BOT** por orden.
- **Modo y mapa** se eligen arriba en el lobby del proyector:

| Modo | Cómo se gana | Tiempo | Reaparición |
|---|---|---|---|
| Team Deathmatch | 25 eliminaciones | 4:00 | 4 s |
| Capture the Grimoire | Robar el grimorio enemigo y llevarlo al tuyo (el tuyo debe estar en casa). 3 capturas | 6:00 | 5 s |
| King of the Hill | 1 punto por segundo con la colina sin rivales dentro. 100 puntos | 5:00 | 4 s |
| Elimination | Una vida por ronda; gana la ronda la orden que quede en pie. 4 rondas | 1:30 por ronda | siguiente ronda |
| Free for All | Todos contra todos, 15 eliminaciones | 4:00 | 3 s |

  El grimorio cae donde muere quien lo lleva; vuelve solo a los 15 s o si alguien de su orden lo toca.
- **Mapas:** Noctis Castle (atardecer), Arcane Library (estantes, mezzanines, velas flotantes) y Night Harbor (muelles, canal que frena, barco central, torres de vigía).
- **Inicio de partida:** presentación estilo COD Mobile en el proyector (cada orden posando, VS, modo y mapa, cuenta 3-2-1). **Final:** los ganadores posan alrededor de Noctis, el MVP flota bajo un foco, confeti; luego tabla, MVP, Play of the game y retroalimentación.
- **Controles del celular:** joystick a la izquierda, deslizar a la derecha para girar, **CAST**, **JUMP**, **CROUCH**. En PC: WASD, clic para disparar, Espacio salta, C agacha, H muestra hitboxes.
- **Mandos (Gamepad API, Android / PC / Mac, requiere HTTPS):** stick izquierdo o cruceta mueve, stick derecho apunta, gatillos/bumpers/X/Y lanzan, A salta, B agacha; en el lobby y en los menús un anillo brillante salta entre botones (stick/cruceta), A pulsa, START marca READY y LB/RB cambian la túnica. En iPhone solo funcionan mandos compatibles con iOS (Xbox, PlayStation, MFi).
- **Puntería:** sin recoil (el hechizo va exactamente a la mira; solo en el aire se abre un poco). En celular hay *aim assist* suave: si un enemigo está cerca de la mira y te mueves, giras o disparas, la vista gira un poco hacia él y la cámara se frena sobre él. Nunca dispara ni corrige el tiro por ti. En PC con mouse no hay asistencia.
- **Rachas (voz de Noctis):** Double / Triple / Ultra Kill / Rampage (cadena de bajas con menos de 10 s entre cada una) y Killing Spree (5 sin morir) / Godlike (8 sin morir).

## Personajes

En el lobby del celular cada estudiante elige **personaje** (Mage, Monk o Necromancer), **peinado** (Short, Messy, Bob, Pigtails, Ponytail, Long), **color de pelo** (8), **tono de piel** (6) y **túnica** (6 colores = 6 hechizos). Los tres son de José Saavedra: comparten cuerpo y cabeza, así que cualquier peinado sirve con cualquier traje; el color de la túnica tiñe el traje y el sombrero. Tienen caras con expresiones (enojado al lanzar, preocupado al recibir daño, ojos cerrados al caer, felices en la victoria) y el mismo rig y animaciones que los magos. Su hitbox tiene la misma altura y la misma proporción de cabeza que la de los magos, para que ningún personaje sea más difícil de acertar.
Para regenerar sus archivos: `python3 tools/chibi_build.py <carpeta con Mage/ Monk/ Necromancer/>`.

## Lobby, READY, rangos de bots, medallas y Play of the Match

- **READY**: cada estudiante pulsa READY en su teléfono (su mago hace una pose). El botón START del proyector queda bloqueado ("WAITING · N NOT READY") hasta que todos los conectados estén listos; los bots siempre están listos. En la pantalla final hay "READY FOR NEXT" para la revancha.
- **Paneles flotantes**: en el proyector, encima de cada personaje: medalla + nombre, estado READY (o el rango si es bot), ⇄ cambiar de orden, ✕ quitar (segundo toque confirma). "+ BOT" está junto al nombre de cada orden.
- **Rangos de bots** (toca el rango para cambiarlo): Novice → Apprentice → Adept → Archmage (el bot original) → Grand Master. Cambian reflejos, puntería, velocidad y tácticas: desde Apprentice avisan al equipo dónde vieron enemigos; desde Adept se concentran en el mismo objetivo, se repliegan hacia un aliado cuando están heridos y eligen posiciones según lo aprendido; Archmage y Grand Master flanquean por los lados; Grand Master esquiva con blink.
- **Aprendizaje**: el servidor anota en cada mapa dónde mueren los magos y desde dónde se hacen las bajas; los bots buscan las posiciones fuertes y evitan las trampas. La memoria se desvanece un poco cada partida (se adaptan a cómo juega la clase) y el proyector la guarda en su navegador para que no se pierda cuando Render reinicia.
- **Medallas**: experiencia guardada en cada teléfono (partida +20, baja +10, headshot +3, captura +30, colina +1 cada 3 s, victoria +50, empate +20, MVP +30). Medallas: Initiate, Bronze (250), Silver (750), Gold (1500), Platinum (2750), Sapphire (4500), Amethyst (7000), Mythic (10000). La medalla aparece junto al nombre en el lobby, en las placas del juego y en el podio. La práctica no da experiencia.
- **Play of the Match**: al terminar, antes de los resultados, el proyector repite en 3D los mejores ~8 segundos (más bajas, headshots y capturas de un mismo jugador) desde detrás de ese jugador, con la locutora diciendo "Play of the match!". Se quitó el panel de feedback del final.

## Instalación en el teléfono

La primera vez, el teléfono muestra la pantalla **INSTALL** (unos 3 MB: personajes, mapas, código y efectos; la música y la locutora no, son del proyector). Hay una barra de progreso y al terminar aparece **▶ PLAY**, que lleva a la pantalla de entrada. En Android, el botón también ofrece poner el ícono en la pantalla de inicio. En iPhone/iPad (Safari o Chrome) aparece primero una guía de 3 pasos con dibujos para añadirlo a la pantalla de inicio, con una flecha que señala el botón Compartir; quien no lo logre puede tocar "PLAY IN SAFARI INSTEAD". Los archivos quedan guardados por su huella (`/install.json` lista lo que el teléfono necesita); cuando hay una versión nueva solo se descargan los archivos que cambiaron (pantalla **UPDATE**, arranca sola). Si el estudiante estaba en una partida, la actualización termina y vuelve a entrar sin tocar nada.

## Sonido

- **Efectos** (`public/sfx/fx/`, ElevenLabs): cada hechizo con 4 tomas que se alternan, impactos, headshot, daño, muerte, kill, salto, aterrizaje, pasos (en silencio al ir agachado), respawn; en el proyector: jugador entra, cuenta regresiva, gong de inicio, victoria, alarma de grimorio robado, captura, colina. Si un archivo no carga suena el tono sintético de respaldo.
- **Música** (`public/sfx/music/`, solo el proyector; los teléfonos nunca la descargan): *Angelic Warfare* en el lobby y *Military Warzone* durante la intro y la partida. Hace fundido entre pistas y baja de volumen mientras Noctis habla.

## Locutora (ElevenLabs · Alice) y otras funciones del proyector

- **Locutora** (`public/sfx/announcer/`, cortes en `tools/announcer_cuts.txt`), solo en el proyector: "Two minutes / One minute remaining", "Thirty seconds", "Ten seconds", cuenta 5-4-3-2-1, "Time's up!" o "Match over." al final (antes de que Noctis nombre al ganador), "Five / Three / One kill(s) remaining" (TDM y FFA), "Match point!" (CTG, KOTH, Elimination) y "Final round!". En los teléfonos aparecen avisos de 1 minuto, 30 y 10 segundos y el reloj se pone rojo.
- **First Blood**: Noctis lo anuncia (voz robótica) en el proyector y en el teléfono de quien hizo la primera baja.
- **Sacar jugadores**: en el lobby del proyector, ✕ junto al nombre; un segundo toque (KICK?) confirma. El teléfono vuelve a la pantalla de entrada y no se reconecta solo.

## Líneas de voz automáticas (estilo Overwatch)
Cada mago tiene una voz (Liam, Charlie, Jessica o Laura, ElevenLabs `eleven_v4`) que se elige en el lobby (fila VOICE). Durante la partida el servidor dispara 20 frases cortas según lo que pasa: saludo al empezar, «Got one!» al eliminar, «Nice shot!» de un compañero cercano, «I need help!» con poca vida, «Behind you!» / «Watch out!» si atacan a un aliado cerca, «Thanks!» al ser salvado, «I'm back!» al reaparecer, frases de bandera/colina y «Good game!» al final. Hay enfriamiento por jugador (7 s) y por sala para que no se pisen; los bots hablan menos. De los enemigos solo se oyen las burlas de eliminación y racha (sin globo, para no delatar su posición); los globos de los aliados apuntan con la colita a la boca.
En el teléfono suena la voz propia y la de magos a menos de 30 m (con volumen por distancia y paneo), con un globo de texto sobre la cabeza. En el proyector solo aparece el globo en el mapa (sin audio). Los cortes de cada toma están en `tools/voicelines.txt`; los archivos en `public/sfx/vl/v0..v3/`.

## Voz de Noctis (ElevenLabs · Cassius)

1. Descarga la toma completa de las 20 frases (en el orden de `tools/noctis_voice.py`).
2. `python3 tools/noctis_voice.py ruta/a/la_toma.mp3` (o con `--cuts tools/noctis_cuts.txt` para cortes exactos, como la toma actual) → corta por silencios y crea `public/sfx/noctis/*.mp3` (narración con reverb suave; rachas con voz robótica + reverb). Si no encuentra exactamente 20 frases, ajusta `--noise` o `--gap`.
3. Sube la versión del service worker. Mientras no existan los archivos, el proyector usa la voz del navegador y las rachas usan los sonidos anteriores.

## Carga rápida y ancho de banda

- Primera visita del celular ≈ 430 KB (modelos, texturas, Three.js, fuentes). Un *service worker* lo guarda en el teléfono: desde la segunda vez carga desde el celular y no gasta Render.
- La página se puede **instalar** (Android: botón INSTALL en el lobby; iPhone: Compartir → Agregar a pantalla de inicio). Instalada abre en pantalla completa y Safari no borra la caché tan fácil.
- Si cambias modelos, texturas o audios, sube la versión en `public/sw.js` (`nbg-v8` → `nbg-v9`).
- Durante la partida el servidor manda 15 actualizaciones por segundo: unos 10 MB por partida de 4 minutos con 6 celulares + proyector.

## Técnica

- `server.js`: Express + Socket.IO (empieza con long-polling para pasar el proxy de la academia). El servidor es la autoridad: valida movimiento (velocidad y paredes), simula los hechizos, decide impactos y muertes, y mueve a los bots.
- `public/shared/arena.js`: mapa y colisiones, compartido entre servidor y celulares.
- `public/lib/kit.js`: Noctis y los magos con su auto-rig (reutilizados de *Noctis and the Lost Spell*).
- `public/play.html`: juego del celular. `public/index.html`: pantalla del proyector (el mapa es 2D para no exigir al PC de la academia).
- Local: `npm install` y `npm start` → http://localhost:3000 (proyector) y http://localhost:3000/play (celular).
- Render: `render.yaml` incluido (servicio web gratuito, `npm start`).

## Mapas

Geometría en `public/shared/arena.js` (registro de mapas: la misma para colisiones, disparos y bots, con navegación A* automática). Render 3D por tema en `public/lib/arena3d.js` (texturas procedurales, sin descargas extra).
- **Noctis Castle:** patio largo con balcón (norte), torreón de dos pisos (centro, colina), galerías estrechas (sur).
- **Arcane Library:** mezzanines de lectura con escaleras junto a cada base, pasillos de estanterías, rotonda de columnas con el orbe (colina), archivo sur.
- **Night Harbor:** muelles a ambos lados de un canal (el agua frena), dos puentes, barco atracado con cubierta a 1.4 m (colina), bodegas y torres de vigía.
- **Fairy Grove** (inspirado en el bosque Kokiri): aldea de casas en los árboles con rampas, el Gran Tocón en el centro (colina) y el árbol-casa de los elfos al fondo.
- **Haunted Hollow** (cabaña tipo Hagrid, embrujada): la cabaña bloquea el centro, la colina frente al porche, cementerio con cripta, calabazas que brillan, fantasmas y dos miradores.
- **Moss Shrine:** ruinas de un templo con estrado de tres escalones (colina), columnata rota, cuatro templos con piso alto y la estatua del bosque vigilando desde el norte.
- **Mushroom Hollow (rediseñado, dic 2026):** el primer mapa estilo Valorant/CS, 100×72 m (el más grande). Justo por **simetría rotada** (el lado de un equipo es el del otro girado 180°): tres rutas desde cada base (norte, centro, sur), dos **cuartos elevados** con tres puertas cada uno (la **taza de té** al norte, de porcelana, y la **maceta** al sur, de barro), la **hondonada** central con el hongo gigante (colina en el sombrero, dos tramos de hongo repisa), muros de raíz con caras a 45°, **anillos de hadas** que teletransportan (ruta lateral ↔ ruta central) y **cortinas de hojas** en las puertas de la hondonada (se camina y se dispara a través, pero no se ve). Decoración por bando: el lado de la Orden es un prado soleado con margaritas; el del Aquelarre, hongos violetas que brillan. El motor ahora admite bloques girados (`a` en `B()`), cortinas (`leaf`), teletransportes (`TP`) y el ayudante `twin()` para mapas rotados.
- **Frostspire:** paso helado bajo la aurora: estanque congelado con agujas de hielo (colina), cornisa alta al norte, pinos nevados y nieve cayendo.
- Modelos de José Saavedra (árbol-casa élfico, estatua del bosque, cabaña, diorama y niños): convertidos a GLB con `meshopt` + texturas WebP (≈1,4 MB en total) en `public/assets/jose/`; se decodifican con `vendor/three/addons/libs/meshopt_decoder.module.js`.
- **Vista previa:** en el lobby del proyector, al pasar el puntero sobre un mapa (o al tocarlo) sale una tarjeta con el mapa **girando** despacio (video corto de 60 cuadros pintado en un canvas, una vuelta cada ~7 s, `public/maps/<id>.mp4`, ~1,7 MB los 8; solo el proyector los descarga, y solo al pasar el puntero) y una descripción. Se regeneran con `public/_laborbit.html` (página de laboratorio, no va al repo).
- Decoración: KayKit Medieval Hexagon (Kay Lousberg, CC0) y Kenney (CC0).

## Pendiente (siguientes versiones)

- Kill cams 3D reales en el proyector y repetición de la "Play of the game".
- Escuelas de magia con habilidades distintas (control, movilidad, ultimate) y varitas tipo SMG / sniper / escopeta.
- Leaderboard global (Supabase).

## Ultimates, zoom, cámara y medallas (dic 2026)
- **Ultimate (botón izquierdo ✦, Q en PC, Y en mando):** se carga solo con el tiempo (lleno en 2,5 min) y más rápido con cada eliminación (+22 %); máximo **2 por partida**. Cada túnica tiene el suyo: Emerald *Wild Growth* (cura al equipo cercano, espinas a enemigos a 7 m), Crimson *Meteor* (cae donde apuntas tras 1 s, área de 5 m), Violet *Arcane Beam* (rayo grueso que atraviesa a todos), Azure *Frost Nova* (daña y congela 2,5 s a los enemigos a 8 m), Amber *Storm Chain* (rayo que salta entre 4 enemigos), Rose *Comet Rain* (6 cometas donde apuntas). Los bots también lo usan. En el mapa del proyector se ve el área y el nombre.
- **Gritos de ulti:** al lanzarlo, el mago grita al azar en latín (*Ignis Caelum!*, *Glacies Totalis!*…), en inglés (*Look out below!*, *Winter is here!*…) o ambas; lo oyen todos (también los enemigos), sale el nombre en pantalla para todos, quien lo lanza ve un destello con medio segundo en cámara lenta y temblor, y Noctis lo anuncia en el proyector. 96 clips en `public/sfx/ult/v<voz>/<túnica><l1|l2|e1|e2>.mp3` + `sfx/noctis/ult0..5.mp3` (cortes en `tools/voicelines.txt`).
- **Controles táctiles:** ya no hay botón de lanzar: en la mitad derecha, **tocar lanza**, **arrastrar apunta** y **dejar el dedo quieto** sigue lanzando. Saltar quedó donde estaba lanzar (más pequeño), con agacharse y zoom al lado; todos los botones son iconos.
- **Zoom:** botón 🔍 en el celular, clic derecho en PC, LT en mando: cámara más cerrada y mira más lenta para apuntar lejos.
- **Cámara:** en ⚙ (antes 🔊) hay control de velocidad de cámara (30–250 %), guardado en el teléfono; ahora se puede mirar bastante más hacia arriba.
- **Lobby del celular:** la apariencia (personaje, pelo, colores, piel, voz) va en el submenú **🎨 CUSTOMIZE**; antes del lobby hay botones para **añadir a la pantalla de inicio** y **pantalla completa**.
- **Fin de partida:** antes de la Jugada de la partida hay una transición (destello, "MATCH OVER / TIME UP" con el ganador, oscurece) en el proyector.
- **Medallas más difíciles:** Bronze 600 · Silver 1.800 · Gold 4.000 · Platinum 7.500 · Sapphire 12.500 · Amethyst 20.000 · Mythic 32.000 XP; por partida: 10 + 6/kill + 2/headshot + 20/captura + 30 victoria + 25 MVP. Las medallas ya ganadas se conservan (piso guardado en el teléfono).
- **6 vs 6:** la sala admite 12 jugadores (humanos + bots).

## Cámara mística, salto y capa (dic 2026)
- **Lobby del proyector = cámara mística** (`public/lib/chamber.js`): biblioteca circular con estantes hasta el techo, dos galerías con barandas, escalera de caracol, orbes de luz flotando, libros volando, polvo en el haz de luz que cae sobre el círculo rúnico donde está Noctis. Los magos forman dos arcos; la fila de atrás sobre una grada de piedra con el borde del color de su orden. Todo es procedural (texturas en canvas, pocas luces) para el PC de la oficina. La intro y el podio final usan la misma sala.
- **Teletransporte:** dos segundos antes de FIGHT cada mago se vuelve un haz de luz del color de su orden y sale disparado hacia arriba; el mapa táctico aparece cuando terminan los haces.
- **Salto animado:** impulso (se estira, brazos arriba) → recoge las piernas → baja estirando las piernas con los brazos abiertos → aterriza agachándose. Se calcula con la velocidad vertical real, así que también se ve en los demás jugadores.
- **Escala del proyector:** toda la interfaz (botones, QR, marcador, tablas, globos de Noctis, fichas de los jugadores) mantiene la misma proporción en cualquier pantalla: está diseñada a 2560×1440 y se reduce o amplía con `--k` (CSS `zoom`), así que en 1080p o con escalado de Windows se ve igual que en la pantalla 2K.
- **QR grande:** al pasar el puntero sobre el QR (o tocarlo en la pantalla táctil) se amplía ×2,2 para escanearlo desde el fondo del salón.
- **Túnica:** los costados y el cinturón ya no siguen a los brazos (el peso del brazo se calcula por distancia al hueso, no por altura), así que no se deforman al levantar los brazos.
- **Capa:** la parte que cuelga se envuelve hacia la espalda y los lados ya no siguen al hueso de la capa, para que no crucen por delante de la túnica al correr.

## Instalar la app (dic 2026)
- **Botón 📲 GET THE APP** en el lobby del proyector (junto al QR): muestra un **segundo QR**, solo cuando lo tocas, que abre `/get`.
- **`/get`** en el teléfono: en Android con Chrome, un botón **INSTALL** abre la ventana de instalación de Chrome (un toque). Si el QR se abrió dentro del lector de QR, de Google Lens o de otro navegador (donde no se puede instalar bien), ofrece **OPEN IN CHROME**. En iPhone muestra los 3 pasos de Safari. Siempre queda **PLAY IN THE BROWSER**.
- **La app ya no se queda con el código viejo:** al abrirla desde el ícono (sin código en el enlace), pregunta al servidor qué salas están abiertas (`/rooms`); si hay una sola, la escribe sola; si hay varias, las muestra para tocarla. También lo hace cuando sale "Room not found".
- La app se reconoce como instalada también en pantalla completa (antes seguía mostrando "Add to home screen" dentro de la app).

## Pasada AAA (dic 2026)
- **Transmisión 3D en vivo en el proyector:** durante la partida el proyector ya no muestra solo el mapa 2D: muestra la arena en 3D con todos los magos, sus hechizos, anillos en las eliminaciones y una **cámara director** que sigue la acción (dónde vuelan los hechizos en los últimos 3 s, corta a cada eliminación, busca el ángulo más bajo que vea por encima de muros y torres). Las copas de árboles y techos se vuelven transparentes en esta vista. El mapa táctico queda como **minimapa** abajo a la derecha, con la etiqueta LIVE. Botón **VIEW · MAP / VIEW · 3D** (o tecla **V**) para cambiar; se recuerda en ese PC. Si el PC va lento, primero apaga las sombras y luego vuelve solo al mapa 2D.
- **Sombras reales del sol** (teléfono y proyector): la luz direccional más fuerte del tema proyecta sombras en una caja de ~38 m que sigue al jugador (o a la cámara del proyector); con sombras el sol se hace más fuerte y el cielo más suave, para dar contraste. En el teléfono vienen activadas salvo en teléfonos modestos, se pueden cambiar en ⚙ → GRAPHICS → Shadows, y si el teléfono va lento se apagan solas.
- **Oclusión ambiental falsa:** una franja oscura suave en el piso al pie de cada muro, caja y pilar (una sola llamada de dibujo por mapa).
- **Feedback de combate en el teléfono:** arco rojo en el borde de la pantalla que señala de dónde vino el golpe, pulso rojo cuando la vida está baja (<35), marcas de quemadura donde caen los hechizos (24 en un pool, se desvanecen), y al eliminar a alguien: mini pausa de 90 ms, sacudida y golpe de FOV. Viñeta cinematográfica suave.
- **Arreglos:** la cuenta atrás del teléfono sigue al reloj y se corta al empezar la partida (antes un teléfono lento podía mostrar "2" o el nombre del modo encima del juego); favicon (404).

## Renovación visual completa (25 dic 2026)
- **`public/lib/look.js` (el aspecto):** un solo parche para todos los materiales Lambert (mapas, magos, props), compartido por teléfono y proyector:
  - **Mapa de luz horneado** visto desde arriba (256 px, se calcula al cargar): cada antorcha, farol, cristal y calabaza ilumina con su color y los muros le hacen sombra; en el mismo mapa va la oclusión ambiental. Cuesta una lectura de textura.
  - **Luces viajeras** (3): los hechizos, impactos, ultis y eliminaciones iluminan muros, piso y magos.
  - Contraluz en los magos, niebla baja, brillo hacia el sol, cielos pintados con nubes y viento en el pasto.
  - **Agrupado de mallas** (`batchStatic`): todo lo que no se mueve se une en pocas mallas (castillo: de 99 a 53 llamadas de dibujo).
- **`public/lib/tex.js`:** texturas procedurales nuevas a 512 px con relieve (mapa de normales): piedra, losas, tablones, mármol, libros, corteza, follaje, roca, cajas.
- **`public/lib/dress.js`:** decoración que no cambia las colisiones: antorchas, tapices (sol de la Orden, eclipse del Aquelarre, Noctis en el centro), zócalos y remates, hiedra, pasto, flores, hongos que brillan, escombros, carámbanos, alfombras.
- **`public/lib/fx.js`:** motor de hechizos para teléfono y proyector: círculo rúnico al lanzar, cabeza y estela propias por túnica, impacto por estilo, el alma del mago al caer y columna de luz al reaparecer. Todas las chispas son una llamada de dibujo y las estelas otra.
- **`public/lib/stage.js`:** lobby del teléfono: rincón de la biblioteca con tarima de runas, velas, libros flotando y vitral. La cámara mística del proyector tiene velas y piso nuevos.
- **Calidad automática:** si el teléfono baja de ~38 fps (o el PC del proyector de ~33) baja un escalón y lo recuerda unos días: resolución → materiales ligeros → sin sombras → (proyector) mapa táctico. En ⚙ GRAPHICS del teléfono: AUTO / HIGH / LIGHT. El mapa de sombras se redibuja un cuadro sí y uno no.
- **Red:** cada foto de la partida lleva solo lo que cambió (completa una vez por segundo): ~40 % menos datos.
- **Sonido:** 12 efectos nuevos sintetizados (`sfx/fx/hit_*, ui_*, ready, heart, soul_*, arrive_*, ult_*`), limitador al final de la mezcla, latido con vida baja, la transmisión del proyector ya tiene hechizos (bajitos) y la música se acelera un poco en los últimos 30 s.

## Autoría y créditos

© 2026 Leonardo Pérez Espinosa (Rischoker Arcade). Idea, diseño y código: todos los derechos reservados.
Personajes chibi Mage, Monk y Necromancer ("Cute RPG Character"): **José Saavedra**, usados con su permiso · Modelos de los mapas (Cherry Blossom Elf Tree, Forest Statue, Stylized Forest Cabin, Maya and Espen): **José Saavedra**, usados con su permiso · Three.js r169 (MIT) · Wizard ×3: BRUNO 365 (CC-BY-4.0) · Universal Animation Library: Quaternius (CC0) · Fuentes Bebas Neue y Barlow Condensed (SIL OFL) · QR: Kazuhiko Arase (MIT) · Efectos de sonido generados con ElevenLabs · Música del proyector: "Angelic Warfare" (nickpanek) y "Military Warzone" (desifreemusic), Pixabay · Noctis, bastones y demás recursos aportados por el docente (verificar licencias antes de publicar).
