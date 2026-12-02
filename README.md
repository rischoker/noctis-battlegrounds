# Noctis Battlegrounds (prototipo)

Shooter de magos en tercera persona para clase. Cada celular muestra el juego en 3D (estilo Free Fire / Valorant); el proyector muestra a Noctis, el lobby con los personajes, el mapa táctico en vivo, los kill cards y la tabla final.

> Nombre provisional. "Magicraft" ya existe en Steam (bilibili) y "MagicCraft" es otro juego PvP: conviene elegir otro antes de publicarlo.

## Cómo se juega

- **Proyector:** abre la página principal y pulsa **OPEN THE ARENA** (activa el sonido y la voz de Noctis).
- **Celulares:** escanean el QR (o entran a `/play` con el código de 4 letras), escriben su nombre y eligen túnica. Ven su mago en 3D y su equipo (**Luna** o **Sol**).
- El docente puede cambiar a alguien de equipo (clic en su nombre), mezclar equipos, y agregar o quitar **bots** (sirve para grupos de 1 o 2 estudiantes y para probar solo).
- **START MATCH** → cuenta regresiva → Team Deathmatch: gana el primer equipo en llegar a 25 eliminaciones o el que tenga más al terminar los 4:00.
- **Controles del celular:** joystick a la izquierda (aparece donde pongas el dedo), deslizar a la derecha para girar la cámara, **CAST** (mantener = disparo continuo, también gira la cámara al arrastrar), **BLINK** (salto corto, 5 s de recarga) y un segundo botón de disparo a la izquierda. Hay **auto-apuntado suave**.
- **En PC (para probar):** WASD, clic para disparar (captura el ratón), Shift o Espacio para Blink.
- Al morir, la cámara muestra al mago que te eliminó y reapareces a los 4 s.
- **Final:** tabla con K/D, daño, precisión y racha; MVP; "Play of the game" (mejor multikill); retroalimentación por estudiante en el tablero. Cada celular ve sus propias estadísticas.

## Carga rápida y ancho de banda

- Primera visita del celular ≈ 430 KB (modelos, texturas, Three.js, fuentes). Un *service worker* lo guarda en el teléfono: desde la segunda vez carga desde el celular y no gasta Render.
- La página se puede **instalar** (Android: botón INSTALL en el lobby; iPhone: Compartir → Agregar a pantalla de inicio). Instalada abre en pantalla completa y Safari no borra la caché tan fácil.
- Si cambias modelos o texturas, sube la versión en `public/sw.js` (`nbg-v1` → `nbg-v2`).
- Durante la partida el servidor manda 15 actualizaciones por segundo: unos 10 MB por partida de 4 minutos con 6 celulares + proyector.

## Técnica

- `server.js`: Express + Socket.IO (empieza con long-polling para pasar el proxy de la academia). El servidor es la autoridad: valida movimiento (velocidad y paredes), simula los hechizos, decide impactos y muertes, y mueve a los bots.
- `public/shared/arena.js`: mapa y colisiones, compartido entre servidor y celulares.
- `public/lib/kit.js`: Noctis y los magos con su auto-rig (reutilizados de *Noctis and the Lost Spell*).
- `public/play.html`: juego del celular. `public/index.html`: pantalla del proyector (el mapa es 2D para no exigir al PC de la academia).
- Local: `npm install` y `npm start` → http://localhost:3000 (proyector) y http://localhost:3000/play (celular).
- Render: `render.yaml` incluido (servicio web gratuito, `npm start`).

## Mapa: Castillo Noctis

Tres rutas inspiradas en CS / Valorant / Halo, en espejo para que ambos equipos tengan lo mismo:
- **Patio largo (norte):** visión lejana, cobertura baja y un balcón de madera a 3 m con escaleras en ambos extremos (se puede pasar por debajo).
- **Torre (centro):** torreón de dos pisos con cuatro puertas, escaleras interiores y techo con parapeto (zona de Rey de la colina).
- **Galerías (sur):** pasillos estrechos, puertas y esquinas ciegas.
- Geometría en `public/shared/arena.js` (la misma para colisiones, disparos y bots). Los bots navegan con una malla de puntos generada automáticamente (A*).
- Decoración: torres, castillo, cajas, barriles, estandartes, faroles, rastrillo y montañas de KayKit Medieval Hexagon (Kay Lousberg, CC0) y Kenney (CC0), tomados de Castle Quest.

## Pendiente (siguientes versiones)

- Modos Captura el grimorio y Rey de la torre (la zona central ya está marcada en el mapa).
- Kill cams 3D reales en el proyector y repetición de la "Play of the game".
- Escuelas de magia con habilidades distintas (control, movilidad, ultimate) y varitas tipo SMG / sniper / escopeta.
- Voz de Noctis con ElevenLabs (Cassius); por ahora usa la voz del navegador (mejor en Edge).
- Leaderboard global (Supabase).

## Autoría y créditos

© 2026 Leonardo Pérez Espinosa (Rischoker Arcade). Idea, diseño y código: todos los derechos reservados.
Three.js r169 (MIT) · Wizard ×3: BRUNO 365 (CC-BY-4.0) · Universal Animation Library: Quaternius (CC0) · Fuentes Bebas Neue y Barlow Condensed (SIL OFL) · QR: Kazuhiko Arase (MIT) · Noctis, bastones y demás recursos aportados por el docente (verificar licencias antes de publicar).
