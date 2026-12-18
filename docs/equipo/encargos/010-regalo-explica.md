# 010 · El regalo explica qué es DiveGlobe (fila 6)

- **Origen:** la dueña (fila 6 del documento de errores)
- **Para:** Codex
- **Rama:** `codex/010-regalo-explica`
- **Estado:** pendiente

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
- [ ] Con regalo abierto y sesión o sin ella, tras la carta aparece la sección con los 5 puntos, en ca/es/en, sin textos sueltos fuera de `i18n.ts`.
- [ ] Con 1 inmersión regalada y con varias, el punto 2 concuerda en número; con regalo sin inmersiones, ese punto se omite.
- [ ] Móvil (390×844) y escritorio (1280×800): sin scroll horizontal, sin solapes, el botón de aceptar sigue visible al final.
- [ ] Con `prefers-reduced-motion` no hay animación.
- [ ] Prueba de navegador nueva `tests/browser/giftwhat.mjs` (con nube de juguete, como `gate.mjs`): abre un regalo de prueba y comprueba que están los 5 puntos y el botón; escribe `OK`/`MAL` y `TODO BIEN`. Capturas en `data/cache/codex-regalo/` (escritorio y móvil, ca/es/en; mira tú las capturas y corrige lo feo).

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
