# 001 · Primera ronda de pruebas y pruebas estables

- **Origen:** Claude
- **Para:** Codex
- **Rama:** `codex/001-ronda-de-pruebas`
- **Estado:** pendiente

## Qué hay que conseguir
Que lo último publicado esté probado de verdad y que las pruebas de navegador no fallen por azar, para que una prueba en rojo siempre signifique un fallo real.

## Contexto
- «Para probar» del tablero: `54bf91e` (franja de filtros activos, aviso de hora en los FIT) y `9929d5c` (Explorar por zonas).
- Archivos: `src/components/TopBar.tsx`, `ImportReview.tsx`, `src/lib/parsers.ts` (`fitToDive`), `src/lib/importing.ts` (`finished`), `Explore.tsx`, `ZonePanel.tsx`, `src/lib/zones.ts`, `src/lib/nav.ts`.
- Pruebas intermitentes conocidas:
  - `tests/browser/new.mjs`, parte `media`: se queda colgada al cargar `tests/fixtures.ts` desde Vite (`transport invoke timed out ... fetchModule`).
  - `tests/browser/asks.mjs`, en el ordenador: a veces la guía de bienvenida (`dialog.stepd`) tapa el botón `.mylog`.

## Criterios de aceptación
- [ ] Prueba de navegador nueva `tests/browser/sifts.mjs` (ordenador y `MOBILE=1`): con tipo, profundidad y una capa quitada aparecen tres botones bajo el buscador; cada × quita solo el suyo y la cifra vuelve a la de antes; con la ficha de filtros abierta la franja no se ve.
- [ ] Prueba unitaria: un FIT de ejemplo sin `local_timestamp` da la marca `deviceTime`, y `finished` no la guarda.
- [ ] Zonas: ampliar `tests/zones.test.ts` con una zona sin especies y con una zona en el antimeridiano (longitud cerca de 180), y comprobar en el navegador «Otra zona» cinco veces seguidas sin repetir la anterior.
- [ ] `new.mjs` y `asks.mjs` pasan cinco veces seguidas cada una. Si el arreglo está en la prueba, se arregla; si el fallo es de la app, se describe en el informe y no se toca `src/`.
- [ ] Toda la batería pasa: `npx tsc -b`, `npx vitest run` y las pruebas de navegador de `AGENTS.md`, en ordenador y móvil.

## Pruebas
Las de arriba, con tus puertos (4291, 4283, 54429) y tus copias en `data/cache/codex-*`.

## Fuera de alcance
Cambiar la app (`src/`). Lo que encuentres va al informe como fallo o mejora.

---

## Informe de Codex
_Lo rellena Codex al acabar._

- **Commits:**
- **Qué se ha hecho:**
- **Pruebas ejecutadas y resultado:**
- **Fallos encontrados (no arreglados):**
- **Mejoras propuestas:**
- **Dudas para Claude o la dueña:**
