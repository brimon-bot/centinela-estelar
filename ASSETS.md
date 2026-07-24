# Plan de sprites — Centinela Estelar

Los gráficos actuales son figuras Canvas provisionales; las rutas siguientes permiten sustituirlas sin cambiar la estructura del juego.

| Elemento | Archivo y ubicación | Tamaño sugerido | Animación |
| --- | --- | --- | --- |
| Nave Centinela | `assets/images/player-centinela.png` | 96 × 72 px, 4 fotogramas | Motor/propulsor: 4 frames, 10 fps. Sprite final en pantalla: 48 × 36 px. |
| Explorador azul | `assets/images/enemy-scout-blue.png` | 64 × 48 px, 2 frames | Aleteo de propulsores: 2 frames, 6 fps. Pantalla: 30 × 22 px. |
| Caza rosado | `assets/images/enemy-fighter-pink.png` | 72 × 56 px, 3 frames | Propulsor y oscilación: 3 frames, 8 fps. Pantalla: 34 × 25 px. |
| Nave nodriza | `assets/images/boss-mothership.png` | 256 × 144 px, 4 frames | Núcleo de energía: 4 frames, 6 fps. Pantalla: 180 × 101 px. |
| Meteoritos | `assets/images/meteorites-sheet.png` | 64 × 64 px por variante | Hoja de 6–8 rocas; rotación por código. Pantalla: 24–64 px. |
| Explosiones | `assets/images/explosion-sheet.png` | 64 × 64 px, 8 frames | Secuencia de 8 frames, 14 fps; usar una fila por explosión. |

Formato recomendado: PNG con transparencia, escala base 2× para pantallas de alta densidad. El audio puede colocarse en `assets/audio/` con los nombres `plasma-shot.mp3`, `impact.mp3`, `explosion.mp3` y `music-loop.mp3`. Mientras se preparan esos archivos, `game.js` genera tonos breves con Web Audio después de pulsar **Jugar**.

## Progresión implementada con figuras Canvas provisionales

- **Nivel 1 — Órbita exterior:** 9 exploradores lentos, pocos meteoritos y disparos muy espaciados.
- **Nivel 2 — Cinturón de asteroides:** 14 enemigos (8 exploradores y 6 cazas), más rocas y fuego enemigo frecuente.
- **Nivel 3 — El corazón de la flota:** 18 enemigos (9 de cada clase), la cadencia más alta y una nave nodriza con 32 unidades de energía y ataque múltiple.

La base conserva estados de victoria/derrota, puntuación, energía e invulnerabilidad. Los sprites y el sonido siguen pendientes para la etapa de pulido final.
