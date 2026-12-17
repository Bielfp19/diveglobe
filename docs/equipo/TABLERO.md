# Tablero

Lo que se está haciendo, lo que toca probar y lo que viene. Lo mantienen Claude y Codex (ver `AGENTS.md`). Fechas en AAAA-MM-DD. Lo más nuevo, arriba.

## En curso

| Tarea | Quién | Rama | Encargo | Archivos | Desde |
|---|---|---|---|---|---|
| Errores 1 a 4 (apartados 1, 3 y 4 hechos; apartado 2 y revisión de Claude implementados, navegador pendiente) | Codex | `codex/002-errores-1-a-4` | [002](encargos/002-errores-1-a-4.md) | `src/store.ts`, `src/App.tsx`, `src/components/TopBar.tsx`, `src/components/Dock.tsx`, `src/components/Globe.tsx`, `src/components/SitePanel.tsx`, `src/components/Reviews.tsx`, `tests/browser/sinsesion.mjs`, docs equipo | 2026-12-17 |

## Para probar

Lo programado que espera una ronda de pruebas de Codex.

| Commit | Qué cambia | Qué probar |
|---|---|---|
| `9929d5c` | Explorar por zonas: «Por descubrir» y el azar eligen zonas; ficha de zona con mejores puntos, lo que se ve y tus inmersiones; el buscador abre la ficha. | Zonas sin especies o con pocos puntos; «Otra zona» varias veces seguidas; atrás desde un punto y desde una inmersión; los tres idiomas; móvil y ordenador. |
| `54bf91e` | Franja de filtros activos bajo el buscador, cada uno con su ×. Aviso en la revisión de importación cuando un FIT no trae la hora del lugar. | Combinaciones de filtros en móvil y ordenador (que la franja no tape nada, que cada × quite solo el suyo). Un FIT real sin `local_timestamp`: aviso arriba y en la fila, y que la marca no se guarde en la inmersión. |

## Resultados de prueba

Cada ronda: fecha, quién, qué se ha probado, resultado y fallos encontrados (pasos para reproducirlos).

_Todavía ninguna._

## Siguiente

| Tarea | Para | Encargo |
|---|---|---|
| Errores 1 a 4 (apartado 2 pendiente) | Codex | [002](encargos/002-errores-1-a-4.md) |
| Primera ronda de pruebas y pruebas estables (`new`, `asks`) | Codex | [001](encargos/001-ronda-de-pruebas.md) |

## Hecho

| Fecha | Commit | Qué |
|---|---|---|
| 2026-12-17 | `40c5a5f` | Publicado en la web todo lo anterior |
| 2026-12-17 | `9929d5c` | Explorar por zonas |
| 2026-12-17 | `54bf91e` | Franja de filtros activos y aviso de hora en los FIT |
| 2026-12-17 | `d16e9ad` | Globo despejado en el móvil: barra de cinco destinos |
| 2026-12-17 | `7c6227c` | Barra inferior, Explorar, guía de cinco paradas, entrar con regalo, opiniones |
| 2026-12-17 | `da38a9f` | Puntos que suenan igual unidos, Colombia completa, peticiones de punto |
