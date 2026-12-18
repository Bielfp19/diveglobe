# 010 · El regalo explica qué es DiveGlobe (fila 6)

- **Origen:** la dueña (fila 6 del documento de errores)
- **Para:** Codex
- **Rama:** `codex/010-regalo-explica`
- **Estado:** hecho

## Qué hay que conseguir
Hoy, al abrir un regalo (`src/components/Present.tsx`, estado `letter`), quien lo recibe ve la carta con foto y mensaje, el mapa, los cromos y el botón de aceptar, pero **no se le explica qué recibe**. Tras la carta (antes del botón de aceptar) debe haber una sección «Qué es este regalo», muy cuidada, que cuente a alguien que no conoce DiveGlobe:
1. **Tu diario de inmersiones**, gratis, en tu aparato y, con cuenta, también en la nube.
2. **Las inmersiones que has hecho con {quien regala}** ya vienen dentro (N inmersiones: usa `dives.length` del regalo; con 1, texto en singular), y puedes completarlas con lo que viste.
3. **Compartir:** tus inmersiones las ven los amigos que tú elijas, y tú ves las suyas; ves de golpe las que habéis hecho juntos.
4. **Los cromos** de los animales que ves, y el globo con los puntos de buceo del mundo.
5. Una línea de privacidad: «Nada se comparte si tú no quieres».
Diseño (reglas del proyecto: nada genérico, del mundo del buceo, color plano y fuerte): cada punto lleva una señal de mano (`Hand` de `Gear.tsx`) o el dibujo ya existente que mejor encaje, número de «inmersión» como en el diario, y animación de entrada escalonada que respete `prefers-reduced-motion`. La sección va en `.page`, entre la carta/mapa/cromos y `.last`; en móvil y en escritorio sin desbordar. Textos en `src/i18n.ts` (ca, es, en), con nombre `giftWhat*`.

## Contexto
`Present.tsx`, `src/features.css` (estilos de `.present`, `.page`, `.sheet`), `src/i18n.ts`. Decisión previa: la tarjeta inicial con mensaje y foto se queda tal cual (la dueña: «está bien que salga la tarjeta al inicio»). No cambies la foto ni la ×.

## Criterios de aceptación
- [x] Con regalo abierto y sesión o sin ella, tras la carta aparece la sección con los 5 puntos, en ca/es/en, sin textos sueltos fuera de `i18n.ts`.
- [x] Con 1 inmersión regalada y con varias, el punto 2 concuerda en número; con regalo sin inmersiones, ese punto se omite.
- [x] Móvil (390×844) y escritorio (1280×800): sin scroll horizontal, sin solapes, el botón de aceptar sigue visible al final.
- [x] Con `prefers-reduced-motion` no hay animación.
- [x] Prueba de navegador nueva `tests/browser/giftwhat.mjs` (con nube de juguete, como `gate.mjs`): abre un regalo de prueba y comprueba que están los 5 puntos y el botón; escribe `OK`/`MAL` y `TODO BIEN`. Capturas en `data/cache/codex-regalo/` (escritorio y móvil, ca/es/en; mira tú las capturas y corrige lo feo).

## Modelo y esfuerzo
gpt-6.2-sol, medio: diseño de una pieza visual con textos en tres idiomas.

## Pruebas
`npx tsc -b`; `npx vitest run`; build con nube de juguete en `data/cache/codex-nube-dist` y servidor `node tests/backend/server.ts 54429 data/cache/codex-cuentas-test`, vista previa en 4283; ejecuta `gate.mjs`, `asks.mjs` y la nueva (`URL=http://localhost:4283/diveglobe/ node tests/browser/<n>.mjs`, y con `MOBILE=1`). Pega los resultados reales.

## Casos límite a cubrir
Regalo con fecha futura (bloqueado: no se ve la sección), regalo propio (`own`), ya abierto (`taken`), nombre muy largo, 0 / 1 / 9+ inmersiones.

## Fuera de alcance
Publicar, aplicar migraciones en Supabase, tocar `main`, `overpass-api.de`. Lo que no esté en este encargo.

---

## Informe de Codex
_Lo rellena quien hace el encargo al acabar._

- **Commits:**
- **Qué se ha hecho:**
- **Pruebas ejecutadas y resultado:**
- **Fallos encontrados (no arreglados):**
- **Mejoras propuestas:**
- **Dudas para Claude o la dueña:**

### Entrega de Codex

- **Commits.** Pendiente del lanzador, en `codex/010-regalo-explica`.
- **Implementación.** «Qué es este regalo» aparece entre la carta, el mapa y los cromos y el botón final. Incluye diario, inmersiones regaladas, amigos, cromos y globo, y privacidad en ca/es/en. Usa dibujos de buceo del proyecto, números de inmersión y una entrada escalonada al llegar a la sección. El texto usa el nombre de quien regala y el recuento real, con singular y omisión del apartado cuando hay cero inmersiones.
- **Arranque con sesión.** Se conserva el enlace de regalo mientras se restablece una sesión guardada. La prueba del enlace directo reprodujo el cierre del regalo antes de este cambio.
- **Prueba nueva.** `giftwhat.mjs` prepara cuentas y regalos mediante la API de la nube de juguete. Comprueba los textos, el orden, la geometría y el botón final en los tres idiomas, con casos de 0, 1, 2 y 10 inmersiones, nombre largo, movimiento reducido, regalo propio, futuro y ya aceptado.
- **Tipos y unitarias.** `npx tsc -b` pasó. `npx vitest run` pasó con 25 archivos y 247 pruebas, también con `--testTimeout=90000 --hookTimeout=300000`. Con esos mismos límites, `tests/sync.test.ts` pasó 10/10 y `tests/backend.test.ts` pasó 49/49, ejecutadas por separado.
- **Compilación.** Vite terminó con código 0 en `data/cache/codex-nube-dist` y avisó del tamaño de un paquete (1.914 kB). Nube de juguete en 54429 y vista previa en 4283.
- **Regalo en navegador.** `giftwhat.mjs` terminó con 10 `OK` y `TODO BIEN` tanto en escritorio (1280 × 800) como con `MOBILE=1` (390 × 844). Las primeras ejecuciones detectaron el cierre del enlace al restaurar la sesión y esperas frágiles del guion. La prueba final abre el enlace desde una pestaña nueva con una sesión guardada.
- **Capturas.** Revisadas las seis imágenes `d-ca.png`, `d-es.png`, `d-en.png`, `m-ca.png`, `m-es.png` y `m-en.png` de `data/cache/codex-regalo/`. Los textos ajustan dentro de la sección y los dibujos conservan su espacio. Playwright comprobó además que el botón final entra entero en la pantalla al desplazarse.
- **Regresiones de navegador.** En la compilación final, `gate.mjs` dio 26 `OK` y `TODO BIEN` en su recorrido combinado de ordenador y móvil. `asks.mjs` dio 10 `OK` y `TODO BIEN` en escritorio y otros 10 `OK` y `TODO BIEN` con `MOBILE=1`. Una primera ejecución paralela de `asks` reutilizó las mismas cuentas por compartir el sufijo temporal y falló al buscar el botón de solicitud. La repetición en serie resolvió el fallo del montaje.
- **Pendiente.** Commit del lanzador y revisión de integración por Claude.
