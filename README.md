# Centinela Estelar

Videojuego de defensa espacial hecho con HTML, CSS y JavaScript puro. No requiere instalación, compilación ni servidor especial.

## Abrir localmente

1. Descarga o copia esta carpeta completa.
2. Abre `index.html` con un navegador moderno.
3. Pulsa **Jugar** y luego **Iniciar defensa**. El sonido se activa únicamente después de esa interacción.

## Controles

| Dispositivo | Movimiento | Disparo | Pausa |
| --- | --- | --- | --- |
| Computadora | A/D o flechas | Espacio | P o botón Pausar |
| Teléfono/tableta | Botones ◀ y ▶ | Mantener DISPARAR | Botón Ⅱ / Pausar |

El juego se adapta a móvil vertical y horizontal. Los controles táctiles aparecen debajo del Canvas solo durante una misión.

## Publicar con GitHub Pages

Necesitas una cuenta de GitHub y crear un repositorio nuevo, por ejemplo `centinela-estelar`.

1. En GitHub, crea el repositorio público y súbele todos los archivos de esta carpeta, manteniendo `index.html` en la raíz.
2. En el repositorio, abre **Settings → Pages**.
3. En **Build and deployment**, selecciona **Deploy from a branch**.
4. Elige la rama `main` y la carpeta `/(root)`; guarda los cambios.
5. GitHub mostrará el enlace público tras finalizar el despliegue, normalmente con la forma `https://TU-USUARIO.github.io/centinela-estelar/`.

No hay un repositorio remoto configurado actualmente, por lo que todavía no existe un enlace público.

## Publicar con Netlify

1. Crea una cuenta en [Netlify](https://www.netlify.com/).
2. En el panel de sitios, arrastra esta carpeta (o conéctala a un repositorio de GitHub).
3. Netlify detectará `index.html` y publicará el sitio sin configuración adicional.
4. Copia el enlace `*.netlify.app` que genere; puede abrirse desde computadora y celular.

## Personalización

- Colores y puntos de ruptura: `styles.css`.
- Cantidad, velocidad y cadencia de enemigos: constante `LEVELS` en `game.js`.
- Sprites y audio sustituibles: consulta `ASSETS.md`; las rutas son relativas y aptas para publicación estática.
