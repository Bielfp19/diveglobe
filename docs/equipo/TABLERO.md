# Tablero

Lo que se está haciendo, lo que toca probar y lo que viene. Lo mantienen Claude y Codex (ver `AGENTS.md`). Fechas en AAAA-MM-DD. Lo más nuevo, arriba.

## En curso

| Tarea | Quién | Rama | Encargo | Archivos | Desde |
|---|---|---|---|---|---|
| Primera ronda de pruebas y pruebas estables | Codex | `codex/001-ronda-de-pruebas` | [001](encargos/001-ronda-de-pruebas.md) | `tests/browser/`, `tests/`, `docs/equipo/` | 2026-12-17 |

## Para probar

Lo programado que espera una ronda de pruebas de Codex.

| Commit | Qué cambia | Qué probar |
|---|---|---|
| `9929d5c` | Explorar por zonas: «Por descubrir» y el azar eligen zonas; ficha de zona con mejores puntos, lo que se ve y tus inmersiones; el buscador abre la ficha. | Zonas sin especies o con pocos puntos; «Otra zona» varias veces seguidas; atrás desde un punto y desde una inmersión; los tres idiomas; móvil y ordenador. |
| `54bf91e` | Franja de filtros activos bajo el buscador, cada uno con su ×. Aviso en la revisión de importación cuando un FIT no trae la hora del lugar. | Combinaciones de filtros en móvil y ordenador (que la franja no tape nada, que cada × quite solo el suyo). Un FIT real sin `local_timestamp`: aviso arriba y en la fila, y que la marca no se guarde en la inmersión. |

## Resultados de prueba

Cada ronda: fecha, quién, qué se ha probado, resultado y fallos encontrados (pasos para reproducirlos).

- 2026-12-17 · Codex · Encargo 001 parcial: tipos y unitarias pasan (22 archivos, 230 pruebas); `sifts` pasa en escritorio y móvil; `new` y `asks` pasan cinco veces; `tour`, `screen`, `numbers`, `cards`, `films` y `nav` pasan en las dos ejecuciones. `social` pasa en escritorio y falla en móvil («previsión sin datos»). Batería de nube y `offline` pendientes; proceso de Windows bloqueó nuevos comandos (error 1909). Detalle en [001](encargos/001-ronda-de-pruebas.md).

## Siguiente

| Tarea | Para | Encargo |
|---|---|---|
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
