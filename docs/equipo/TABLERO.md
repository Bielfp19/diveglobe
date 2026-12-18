# Tablero

Lo que se estÃ¡ haciendo, lo que toca probar y lo que viene. Lo mantienen Claude y Codex (ver `AGENTS.md`). Fechas en AAAA-MM-DD. Lo mÃ¡s nuevo, arriba.

## En curso
| Cromos duplicados (017) | Codex | `codex/017-cromos-duplicados` | [017](encargos/017-cromos-duplicados.md) | src/lib/cards.ts, catálogo, pruebas | 2026-12-18 |


| Tarea | QuiÃ©n | Rama | Encargo | Archivos | Desde |
|---|---|---|---|---|---|
| Fotos y v?deos (016) | Codex | `codex/016-fotos-y-videos` | [016](encargos/016-fotos-y-videos.md) | flujo de fotos, pruebas | 2026-12-18 |
| M?s especies (015), sin terminar | Codex | `codex/015-mas-especies` | [015](encargos/015-mas-especies.md) | `src/lib/critters.ts`, pruebas | 2026-12-18 |
| Etiquetas de aÃƒÂ±o en Cifras | Codex | `codex/012-anos-en-el-eje` | [012](encargos/012-anos-en-el-eje.md) | `src/lib/yearLabels.ts`, pruebas | 2026-12-18 |

## Para probar

Lo programado que espera una ronda de pruebas de Codex.

| Commit | QuÃ© cambia | QuÃ© probar |
|---|---|---|
| Pendiente del lanzador | Encargo 014: formulario de comentarios con capturas y revisiÃ³n local. | Tras integrar, comprobar la migraciÃ³n y el recorrido contra Supabase en la copia privada cuando la dueÃ±a lo autorice. Resultados locales en el [informe](encargos/014-comentarios.md). |
| Pendiente del lanzador | Encargo 013: apartado Avanzado en el diario, importaciÃ³n y sincronizaciÃ³n propia. | Tras integrar, contrastar con exportaciones reales de varios ordenadores y probar la migraciÃ³n en la copia privada cuando la dueÃ±a lo autorice. La baterÃ­a local consta en el [informe](encargos/013-avanzado.md). |
| Pendiente del lanzador | Encargo 010: el regalo explica DiveGlobe en ca/es/en y se conserva al restaurar una sesiÃ³n. | Al integrar, comprobar el enlace directo y el botÃ³n final con y sin sesiÃ³n. La ronda de Codex y las capturas constan en el [informe](encargos/010-regalo-explica.md). |
| Pendiente del lanzador | Encargo 009: corrige el agrupado de medallones a 42Â°, evita que los nombres ocultos tapen bolitas vecinas y centra la foto del regalo. | Revisar fotos horizontales, verticales y panorÃ¡micas en escritorio y mÃ³vil; comprobar la Ã—. |
| Pendiente del lanzador | Encargo 008: al sincronizar se borra la foto quitada; el aviso mundial ya menciona la foto de perfil. | Repetir sincronizaciÃ³n de quitar foto entre dos aparatos y revisar el texto ca/es/en. En unitarias queda un fallo previo en `sync.test.ts` por `extra: {}` frente al esperado. |
| Pendiente del lanzador | Encargo 007: lastre en kg en el diario, importadores UDDF/Subsurface/CSV y sincronizaciÃ³n propia; apartado 2 corrige borrado y ruta UDDF. | RevisiÃ³n visual en escritorio y mÃ³vil; confirmar formulario, ediciÃ³n y ficha en ca/es/en. La migraciÃ³n no estÃ¡ aplicada en Supabase. |
| Pendiente del lanzador | Encargo 006: corrige las etiquetas de aÃ±os y el marco de la foto del regalo; agrupa medallones por un centro, mantiene solo el seleccionado desde zoom 10 y usa 56/72 px de separaciÃ³n. | Repetir `numbers.mjs` y revisar foto/medallones en mÃ³vil y escritorio cuando estÃ© instalada `country-flag-icons`. |
| `b5f1be7` | Encargo 005: foto de perfil, recortada en el navegador y visible para personas con cuenta en amigos, solicitudes, buscador, combates, opiniones y clasificaciones. | En el navegador: poner, cambiar y quitar una foto; comprobar el recorte cuadrado, la alternativa de mÃ¡scara, y la visibilidad en cada pantalla con dos cuentas. Confirmar que sin sesiÃ³n no se obtiene la foto. La migraciÃ³n aÃºn no se aplica en Supabase. |
| `2c380e0` | El espacio de nube solo aparece cuando se usa al menos el 80 % o algo no cabe. | En `keep.mjs`, probar el recorrido `FULL` (el aviso abre la cuenta con el medidor); con espacio inferior al 80 %, confirmar que el medidor no aparece. La prueba de navegador requiere `G` y `P`. |
| `9929d5c` | Explorar por zonas: Â«Por descubrirÂ» y el azar eligen zonas; ficha de zona con mejores puntos, lo que se ve y tus inmersiones; el buscador abre la ficha. | Zonas sin especies o con pocos puntos; Â«Otra zonaÂ» varias veces seguidas; atrÃ¡s desde un punto y desde una inmersiÃ³n; los tres idiomas; mÃ³vil y ordenador. |
| `54bf91e` | Franja de filtros activos bajo el buscador, cada uno con su Ã—. Aviso en la revisiÃ³n de importaciÃ³n cuando un FIT no trae la hora del lugar. | Combinaciones de filtros en mÃ³vil y ordenador (que la franja no tape nada, que cada Ã— quite solo el suyo). Un FIT real sin `local_timestamp`: aviso arriba y en la fila, y que la marca no se guarde en la inmersiÃ³n. |

## Resultados de prueba

- 2026-12-18 ? Codex ? Encargo 015 apartado E: duelo corregido, dos formas a?adidas, 259 unitarias y navegador correctos; hoja revisada con solapamiento en ejemplos. Detalle en el [informe](encargos/015-mas-especies.md).

- 2026-12-18 ? Codex ? Encargo 015 apartado C: cuatro variantes y hoja revisada; tipos, 258 unitarias, sync 11/11, backend 51/51, cards y screen correctos. Pendiente D; detalle en el [informe](encargos/015-mas-especies.md).

- 2026-12-18 · Codex · Encargo 015, apartado C bloqueado: no está definido. Tipos y 258 unitarias correctos; sync 11/11 y backend 51/51; build correcto. Cards y screen pasan contra un servidor ya existente en 4291; critters falla por puerto fijo. Detalle en el [informe](encargos/015-mas-especies.md).

Cada ronda: fecha, quiÃ©n, quÃ© se ha probado, resultado y fallos encontrados (pasos para reproducirlos).

- 2026-12-18 Â· Codex Â· Encargo 016 parcial: tipos y 258 unitarias correctos; sync 11/11, backend 51/51; screen escritorio y mÃ³vil TODO BIEN. Pendientes en el [informe](encargos/016-fotos-y-videos.md).

- 2026-12-18 Â· Codex Â· Encargo 014. Tipos y compilaciÃ³n correctos, 260/260 unitarias, `sync` 11/11 y `backend` 51/51. `feedback`, `gate` y `cloud` terminaron en `TODO BIEN` en escritorio y mÃ³vil. El script descargÃ³ dos JPEG de un envÃ­o y guardÃ³ su clasificaciÃ³n contra el servidor de juguete. Detalle en el [informe](encargos/014-comentarios.md).

- 2026-12-18 Â· Codex Â· Encargo 013. Tipos y build correctos, 254/254 unitarias, `sync` 11/11 y `backend` 49/49. `advanced`, `new` y `screen` terminaron en `TODO BIEN` en escritorio y mÃ³vil con la nube de juguete. Datos y pendientes en el [informe](encargos/013-avanzado.md).

- 2026-12-18 Â· Codex Â· Encargo 010. Tipos y compilaciÃ³n correctos, 247 unitarias, `sync` 10/10 y `backend` 49/49. `gate`, `asks` y `giftwhat` terminaron con `TODO BIEN` en escritorio y mÃ³vil en los puertos de Codex. Revisadas seis capturas. Detalle en [010](encargos/010-regalo-explica.md).

- 2026-12-17 Â· Codex Â· Encargo 001 parcial: tipos y unitarias pasan (22 archivos, 230 pruebas); `sifts` pasa en escritorio y mÃ³vil; `new` y `asks` pasan cinco veces; `tour`, `screen`, `numbers`, `cards`, `films` y `nav` pasan en las dos ejecuciones. `social` pasa en escritorio y falla en mÃ³vil (Â«previsiÃ³n sin datosÂ»). BaterÃ­a de nube y `offline` pendientes; proceso de Windows bloqueÃ³ nuevos comandos (error 1909). Detalle en [001](encargos/001-ronda-de-pruebas.md).
- 2026-12-17 Â· Codex Â· Encargo 003: unitarias (234), tipos y compilaciÃ³n pasan; prueba de navegador pendiente porque requiere enlaces pÃºblicos `G` y `P`. Detalle en [003](encargos/003-espacio-solo-al-80.md).
- 2026-12-18 Â· Codex Â· Encargo 006: unitarias 239/239 y `git diff --check` pasan. Tipos y navegador bloqueados porque falta `country-flag-icons/string/3x2`; prueba visual pendiente. Detalle en [006](encargos/006-repaso-de-5-7-10.md).
- 2026-12-18 Â· Codex Â· Encargo 006, apartado 2: pruebas del agrupador (4/4) y `tsc -b` pasan. RevisiÃ³n visual de navegador pendiente, como se indica en el informe. Detalle en [006](encargos/006-repaso-de-5-7-10.md).
- 2026-12-18 Â· Codex Â· Encargo 007: tipos, build y 243 pruebas pasan; importaciÃ³n de lastre en UDDF, Subsurface y CSV; sincronizaciÃ³n propia probada y excluida del diario de amigos. Pendiente revisiÃ³n visual. Detalle en [007](encargos/007-lastre.md).
- 2026-12-18 Â· Codex Â· Encargo 007, apartado 2: `diveRow` manda `{}` para borrar el lastre; UDDF lee `equipmentused/leadquantity` antes y despuÃ©s, con respaldo antiguo. `git diff --check` pasa. En backend, las pruebas del apartado pasaron, pero seis casos posteriores acusaron el registro de prueba compartido; se aÃ±adiÃ³ limpieza y no se pudo repetir porque Vitest y Node quedaron colgados al arrancar. RevisiÃ³n visual y repeticiÃ³n de pruebas pendientes. Detalle en [007](encargos/007-lastre.md).
- 2026-12-17 Â· Codex Â· Encargo 005: tipos y compilaciÃ³n pasan; backend 47/47, incluida la propagaciÃ³n a bÃºsquedas, amigos, combates y opiniones, el acceso autenticado y el borrado en cascada. Pendiente ronda visual en navegador; detalle en [005](encargos/005-foto-de-perfil.md).
- 2026-12-18 Â· Codex Â· Encargo 008: `tsc -b` y prueba nueva de mezcla de perfil pasan. En `sync.test.ts`, 9/10; falla el caso previo por `extra: {}` en el recibido. Suite completa interrumpida al no mostrar progreso. Detalle en [008](encargos/008-foto-de-perfil-repaso.md).

## Siguiente

- Para: Claude ? Encargo 015: decidir c?mo completar 12 formas y revisar el fallo de `tests/duel.test.ts:43`; detalle en el informe.

| Tarea | Para | Encargo |
|---|---|---|
| Dibujos de especies (11) | Claude, con plan aprobado | â€” |
| Contrastar datos avanzados con exportaciones reales, en especial variantes propietarias | Claude | [013](encargos/013-avanzado.md) |

## Hecho

| Fecha | Commit | QuÃ© |
|---|---|---|
| 2026-12-18 | Pendiente del lanzador | Encargo 014: comentarios con capturas en ca/es/en y revisiÃ³n local. MigraciÃ³n pendiente en Supabase. |
| 2026-12-18 | Pendiente del lanzador | Encargo 013: campos avanzados plegables, seis formatos de importaciÃ³n, sincronizaciÃ³n y pruebas. MigraciÃ³n pendiente en Supabase. |
| 2026-12-18 | Pendiente del lanzador | Encargo 010: explicaciÃ³n del regalo, recuento de inmersiones y prueba de navegador en ca/es/en con y sin sesiÃ³n. |
| 2026-12-18 | Pendiente del lanzador | Encargo 009: Mercator correcto al agrupar bolitas, etiquetas ocultas sin clics y foto del regalo centrada. En Â«Para probarÂ» queda la revisiÃ³n visual. |
| 2026-12-18 | Pendiente del lanzador | Encargo 008: corregir borrado de foto al sincronizar y el aviso de privacidad mundial. En Â«Para probarÂ» queda la comprobaciÃ³n entre aparatos. |
| 2026-12-18 | Pendiente del lanzador | Encargo 007: lastre en kg en formulario, ficha, importadores, sincronizaciÃ³n y correcciÃ³n del apartado 2. En Â«Para probarÂ» queda la revisiÃ³n visual; migraciÃ³n Supabase pendiente. |
| 2026-12-18 | Pendiente del lanzador | Encargo 006: correcciones de aÃ±os, foto del regalo y agrupaciÃ³n de medallones; revisiÃ³n visual pendiente. |
| `b5f1be7` | Encargo 005: foto de perfil. Pendiente de la ronda visual indicada en Â«Para probarÂ». |
| 2026-12-17 | `2c380e0` | Encargo 003: ocultar la secciÃ³n de espacio hasta el 80 %, salvo que algo ya no quepa. |
| 2026-12-17 | `11aa904` | Publicado: errores 1 a 4; migraciones de Supabase al dÃ­a |
| 2026-12-17 | `6caa45f` | Errores 1 a 4 (encargo 002) |
| 2026-12-17 | `bf83a6a` | Encargo 001: prueba de la franja de filtros y pruebas estables |
| 2026-12-17 | `40c5a5f` | Publicado en la web todo lo anterior |
| 2026-12-17 | `9929d5c` | Explorar por zonas |
| 2026-12-17 | `54bf91e` | Franja de filtros activos y aviso de hora en los FIT |
| 2026-12-17 | `d16e9ad` | Globo despejado en el mÃ³vil: barra de cinco destinos |
| 2026-12-17 | `7c6227c` | Barra inferior, Explorar, guÃ­a de cinco paradas, entrar con regalo, opiniones |
| 2026-12-17 | `da38a9f` | Puntos que suenan igual unidos, Colombia completa, peticiones de punto |


- 2026-12-18 · Codex · Encargo 015 sin terminar: tipos, 258 unitarias, sync 11/11, backend 51/51, build, cards y screen correctos; critters falla por puerto fijo. Detalles en el [informe](encargos/015-mas-especies.md).

- 2026-12-18 · Codex · Encargo 015: el documento no define el apartado A solicitado; trabajo bloqueado hasta identificar su alcance. Tipos y 258 unitarias correctos; sync 11/11, backend 51/51; cards y screen correctos en escritorio y móvil; critters falla por puerto fijo. Detalle en el [informe](encargos/015-mas-especies.md).

- 2026-12-18 · Codex · Encargo 015, apartado B bloqueado: el documento no lo define. Tipos, 258 unitarias, sync 11/11, backend 51/51, build, cards y screen correctos; critters falla por puerto fijo. Detalle en el [informe](encargos/015-mas-especies.md).

- 2026-12-18 · Codex · Encargo 015, apartado D bloqueado: no está definido. Tipos y 258 unitarias correctos; sync 11/11, backend 51/51 y build correctos. Cards y screen pasan contra servidor existente en 4291; critters falla por puerto fijo. Detalle en el [informe](encargos/015-mas-especies.md).
- 2026-12-18 · Codex · Encargo 015 apartado A medido y hoja revisada; tipos, 258 unitarias, sync 11/11, backend 51/51, cards y screen correctos. Pendientes B, C y D. Detalle y tabla en el [informe](encargos/015-mas-especies.md).

- 2026-12-18 ? Codex ? Encargo 015 apartado B: cuatro variantes y hoja revisada; tipos, unitarias y navegador comprobados. Siguen C y D; detalle en el [informe](encargos/015-mas-especies.md).

- 2026-12-18 ? Codex ? Encargo 015 apartado D: dos variantes, cobertura y pruebas; queda pendiente el m?nimo de 12 formas y revisi?n del fallo de duelo. Detalle en el [informe](encargos/015-mas-especies.md).
