# Tablero

Lo que se está haciendo, lo que toca probar y lo que viene. Lo mantienen Claude y Codex (ver `AGENTS.md`). Fechas en AAAA-MM-DD. Lo más nuevo, arriba.

## En curso

| Tarea | Quién | Rama | Encargo | Archivos | Desde |
|---|---|---|---|---|---|
| Fotos y v?deos (016) | Codex | `codex/016-fotos-y-videos` | [016](encargos/016-fotos-y-videos.md) | flujo de fotos, pruebas | 2026-12-18 |
| M?s especies (015), sin terminar | Codex | `codex/015-mas-especies` | [015](encargos/015-mas-especies.md) | `src/lib/critters.ts`, pruebas | 2026-12-18 |
| Etiquetas de aÃ±o en Cifras | Codex | `codex/012-anos-en-el-eje` | [012](encargos/012-anos-en-el-eje.md) | `src/lib/yearLabels.ts`, pruebas | 2026-12-18 |

## Para probar

Lo programado que espera una ronda de pruebas de Codex.

| Commit | Qué cambia | Qué probar |
|---|---|---|
| Pendiente del lanzador | Encargo 014: formulario de comentarios con capturas y revisión local. | Tras integrar, comprobar la migración y el recorrido contra Supabase en la copia privada cuando la dueña lo autorice. Resultados locales en el [informe](encargos/014-comentarios.md). |
| Pendiente del lanzador | Encargo 013: apartado Avanzado en el diario, importación y sincronización propia. | Tras integrar, contrastar con exportaciones reales de varios ordenadores y probar la migración en la copia privada cuando la dueña lo autorice. La batería local consta en el [informe](encargos/013-avanzado.md). |
| Pendiente del lanzador | Encargo 010: el regalo explica DiveGlobe en ca/es/en y se conserva al restaurar una sesión. | Al integrar, comprobar el enlace directo y el botón final con y sin sesión. La ronda de Codex y las capturas constan en el [informe](encargos/010-regalo-explica.md). |
| Pendiente del lanzador | Encargo 009: corrige el agrupado de medallones a 42°, evita que los nombres ocultos tapen bolitas vecinas y centra la foto del regalo. | Revisar fotos horizontales, verticales y panorámicas en escritorio y móvil; comprobar la ×. |
| Pendiente del lanzador | Encargo 008: al sincronizar se borra la foto quitada; el aviso mundial ya menciona la foto de perfil. | Repetir sincronización de quitar foto entre dos aparatos y revisar el texto ca/es/en. En unitarias queda un fallo previo en `sync.test.ts` por `extra: {}` frente al esperado. |
| Pendiente del lanzador | Encargo 007: lastre en kg en el diario, importadores UDDF/Subsurface/CSV y sincronización propia; apartado 2 corrige borrado y ruta UDDF. | Revisión visual en escritorio y móvil; confirmar formulario, edición y ficha en ca/es/en. La migración no está aplicada en Supabase. |
| Pendiente del lanzador | Encargo 006: corrige las etiquetas de años y el marco de la foto del regalo; agrupa medallones por un centro, mantiene solo el seleccionado desde zoom 10 y usa 56/72 px de separación. | Repetir `numbers.mjs` y revisar foto/medallones en móvil y escritorio cuando esté instalada `country-flag-icons`. |
| `b5f1be7` | Encargo 005: foto de perfil, recortada en el navegador y visible para personas con cuenta en amigos, solicitudes, buscador, combates, opiniones y clasificaciones. | En el navegador: poner, cambiar y quitar una foto; comprobar el recorte cuadrado, la alternativa de máscara, y la visibilidad en cada pantalla con dos cuentas. Confirmar que sin sesión no se obtiene la foto. La migración aún no se aplica en Supabase. |
| `2c380e0` | El espacio de nube solo aparece cuando se usa al menos el 80 % o algo no cabe. | En `keep.mjs`, probar el recorrido `FULL` (el aviso abre la cuenta con el medidor); con espacio inferior al 80 %, confirmar que el medidor no aparece. La prueba de navegador requiere `G` y `P`. |
| `9929d5c` | Explorar por zonas: «Por descubrir» y el azar eligen zonas; ficha de zona con mejores puntos, lo que se ve y tus inmersiones; el buscador abre la ficha. | Zonas sin especies o con pocos puntos; «Otra zona» varias veces seguidas; atrás desde un punto y desde una inmersión; los tres idiomas; móvil y ordenador. |
| `54bf91e` | Franja de filtros activos bajo el buscador, cada uno con su ×. Aviso en la revisión de importación cuando un FIT no trae la hora del lugar. | Combinaciones de filtros en móvil y ordenador (que la franja no tape nada, que cada × quite solo el suyo). Un FIT real sin `local_timestamp`: aviso arriba y en la fila, y que la marca no se guarde en la inmersión. |

## Resultados de prueba

- 2026-12-18 ? Codex ? 016 apartado 15 parcial: tipos, 258 unitarias, sync 11/11 y backend 51/51 correctos; screen escritorio y m?vil TODO BIEN. `new` sin resultado y `photoflow` inexistente. Detalle y pendientes en el [informe](encargos/016-fotos-y-videos.md).

Cada ronda: fecha, quién, qué se ha probado, resultado y fallos encontrados (pasos para reproducirlos).

- 2026-12-18 · Codex · Encargo 016 parcial: tipos y 258 unitarias correctos; sync 11/11, backend 51/51; screen escritorio y móvil TODO BIEN. Pendientes en el [informe](encargos/016-fotos-y-videos.md).

- 2026-12-18 · Codex · Encargo 014. Tipos y compilación correctos, 260/260 unitarias, `sync` 11/11 y `backend` 51/51. `feedback`, `gate` y `cloud` terminaron en `TODO BIEN` en escritorio y móvil. El script descargó dos JPEG de un envío y guardó su clasificación contra el servidor de juguete. Detalle en el [informe](encargos/014-comentarios.md).

- 2026-12-18 · Codex · Encargo 013. Tipos y build correctos, 254/254 unitarias, `sync` 11/11 y `backend` 49/49. `advanced`, `new` y `screen` terminaron en `TODO BIEN` en escritorio y móvil con la nube de juguete. Datos y pendientes en el [informe](encargos/013-avanzado.md).

- 2026-12-18 · Codex · Encargo 010. Tipos y compilación correctos, 247 unitarias, `sync` 10/10 y `backend` 49/49. `gate`, `asks` y `giftwhat` terminaron con `TODO BIEN` en escritorio y móvil en los puertos de Codex. Revisadas seis capturas. Detalle en [010](encargos/010-regalo-explica.md).

- 2026-12-17 · Codex · Encargo 001 parcial: tipos y unitarias pasan (22 archivos, 230 pruebas); `sifts` pasa en escritorio y móvil; `new` y `asks` pasan cinco veces; `tour`, `screen`, `numbers`, `cards`, `films` y `nav` pasan en las dos ejecuciones. `social` pasa en escritorio y falla en móvil («previsión sin datos»). Batería de nube y `offline` pendientes; proceso de Windows bloqueó nuevos comandos (error 1909). Detalle en [001](encargos/001-ronda-de-pruebas.md).
- 2026-12-17 · Codex · Encargo 003: unitarias (234), tipos y compilación pasan; prueba de navegador pendiente porque requiere enlaces públicos `G` y `P`. Detalle en [003](encargos/003-espacio-solo-al-80.md).
- 2026-12-18 · Codex · Encargo 006: unitarias 239/239 y `git diff --check` pasan. Tipos y navegador bloqueados porque falta `country-flag-icons/string/3x2`; prueba visual pendiente. Detalle en [006](encargos/006-repaso-de-5-7-10.md).
- 2026-12-18 · Codex · Encargo 006, apartado 2: pruebas del agrupador (4/4) y `tsc -b` pasan. Revisión visual de navegador pendiente, como se indica en el informe. Detalle en [006](encargos/006-repaso-de-5-7-10.md).
- 2026-12-18 · Codex · Encargo 007: tipos, build y 243 pruebas pasan; importación de lastre en UDDF, Subsurface y CSV; sincronización propia probada y excluida del diario de amigos. Pendiente revisión visual. Detalle en [007](encargos/007-lastre.md).
- 2026-12-18 · Codex · Encargo 007, apartado 2: `diveRow` manda `{}` para borrar el lastre; UDDF lee `equipmentused/leadquantity` antes y después, con respaldo antiguo. `git diff --check` pasa. En backend, las pruebas del apartado pasaron, pero seis casos posteriores acusaron el registro de prueba compartido; se añadió limpieza y no se pudo repetir porque Vitest y Node quedaron colgados al arrancar. Revisión visual y repetición de pruebas pendientes. Detalle en [007](encargos/007-lastre.md).
- 2026-12-17 · Codex · Encargo 005: tipos y compilación pasan; backend 47/47, incluida la propagación a búsquedas, amigos, combates y opiniones, el acceso autenticado y el borrado en cascada. Pendiente ronda visual en navegador; detalle en [005](encargos/005-foto-de-perfil.md).
- 2026-12-18 · Codex · Encargo 008: `tsc -b` y prueba nueva de mezcla de perfil pasan. En `sync.test.ts`, 9/10; falla el caso previo por `extra: {}` en el recibido. Suite completa interrumpida al no mostrar progreso. Detalle en [008](encargos/008-foto-de-perfil-repaso.md).

## Siguiente

| Tarea | Para | Encargo |
|---|---|---|
| Dibujos de especies (11) | Claude, con plan aprobado | — |
| Contrastar datos avanzados con exportaciones reales, en especial variantes propietarias | Claude | [013](encargos/013-avanzado.md) |

## Hecho

| Fecha | Commit | Qué |
|---|---|---|
| 2026-12-18 | Pendiente del lanzador | Encargo 014: comentarios con capturas en ca/es/en y revisión local. Migración pendiente en Supabase. |
| 2026-12-18 | Pendiente del lanzador | Encargo 013: campos avanzados plegables, seis formatos de importación, sincronización y pruebas. Migración pendiente en Supabase. |
| 2026-12-18 | Pendiente del lanzador | Encargo 010: explicación del regalo, recuento de inmersiones y prueba de navegador en ca/es/en con y sin sesión. |
| 2026-12-18 | Pendiente del lanzador | Encargo 009: Mercator correcto al agrupar bolitas, etiquetas ocultas sin clics y foto del regalo centrada. En «Para probar» queda la revisión visual. |
| 2026-12-18 | Pendiente del lanzador | Encargo 008: corregir borrado de foto al sincronizar y el aviso de privacidad mundial. En «Para probar» queda la comprobación entre aparatos. |
| 2026-12-18 | Pendiente del lanzador | Encargo 007: lastre en kg en formulario, ficha, importadores, sincronización y corrección del apartado 2. En «Para probar» queda la revisión visual; migración Supabase pendiente. |
| 2026-12-18 | Pendiente del lanzador | Encargo 006: correcciones de años, foto del regalo y agrupación de medallones; revisión visual pendiente. |
| `b5f1be7` | Encargo 005: foto de perfil. Pendiente de la ronda visual indicada en «Para probar». |
| 2026-12-17 | `2c380e0` | Encargo 003: ocultar la sección de espacio hasta el 80 %, salvo que algo ya no quepa. |
| 2026-12-17 | `11aa904` | Publicado: errores 1 a 4; migraciones de Supabase al día |
| 2026-12-17 | `6caa45f` | Errores 1 a 4 (encargo 002) |
| 2026-12-17 | `bf83a6a` | Encargo 001: prueba de la franja de filtros y pruebas estables |
| 2026-12-17 | `40c5a5f` | Publicado en la web todo lo anterior |
| 2026-12-17 | `9929d5c` | Explorar por zonas |
| 2026-12-17 | `54bf91e` | Franja de filtros activos y aviso de hora en los FIT |
| 2026-12-17 | `d16e9ad` | Globo despejado en el móvil: barra de cinco destinos |
| 2026-12-17 | `7c6227c` | Barra inferior, Explorar, guía de cinco paradas, entrar con regalo, opiniones |
| 2026-12-17 | `da38a9f` | Puntos que suenan igual unidos, Colombia completa, peticiones de punto |

- 2026-12-18 · Codex · 016 apartado 16 parcial: tipos, 258 unitarias, sync 11/11 y backend 51/51 correctos; screen escritorio y móvil TODO BIEN. Falta validar el recorrido y completar los casos sin GPS o con inmersión existente; detalles en el [informe](encargos/016-fotos-y-videos.md).

- 2026-12-18 · Codex · 016 apartado 18: galería de la inmersión en el formulario; tipos, 258 unitarias, sync 11/11 y backend 51/51 correctos; screen escritorio y móvil TODO BIEN. Falta validar el recorrido de fotos: photoflow no existe y new quedó sin resultado. Detalles en el [informe](encargos/016-fotos-y-videos.md).

- 2026-12-18 · Codex · 016 apartado 15 sigue parcial: creada prueba de ausencia de propuestas con GPS, correcta en escritorio y móvil; tipos, 258 unitarias, sync 11/11, backend 51/51 y screen correctos. `new` sin resultado final. Pendientes y capturas en el [informe](encargos/016-fotos-y-videos.md).

- 2026-12-18 · Codex · 016 apartado 16: selección de punto para inmersión existente y coordenadas manuales implementadas; validación parcial, faltan casos sin GPS y con inmersión existente. Véase el [informe](encargos/016-fotos-y-videos.md).

- 2026-12-18 · Codex · 016 apartado 18: corregido envío accidental del formulario desde la galería; photoflow y screen correctos en escritorio y móvil. `new` sin resultado; vídeo, persistencia y tres idiomas pendientes. Detalle en el [informe](encargos/016-fotos-y-videos.md).

- 2026-12-18 · Codex · 016 apartado F parcial: tipos, 258 unitarias y suites aisladas correctos; photoflow, new y screen TODO BIEN en escritorio y móvil. Faltan casos de cuenta, idiomas, movimiento de inmersión y persistencia de medios; detalle en el [informe](encargos/016-fotos-y-videos.md).

- 2026-12-18 · Codex · 016 apartado G parcial: prueba sin GPS y comprobación de seis claves en tres idiomas; photoflow y screen correctos en ambos tamaños. Faltan traslado con fotos, vídeo desde formulario y completar idiomas; detalle en el [informe](encargos/016-fotos-y-videos.md).
