# 017 · Cromos duplicados con distinta rareza (fila 19)

- **Origen:** la dueña (fila 19 del documento de errores)
- **Para:** Codex
- **Rama:** `codex/017-cromos-duplicados`
- **Estado:** en curso (apartado 2 realizado; quedan otras llamadas)

## Qué hay que conseguir
Con el detector de animales (y en el álbum) aparecen **dos cromos que son prácticamente la misma especie** (incluso con la misma traducción), a veces con distinta rareza. No puede haber cromos duplicados.

## Cómo
1. Reproduce y diagnostica: `src/lib/cards.ts` (`keyOf`, `collect`), `species.json`, `naming.ts`, `eye.ts`. Busca en `public/data/species.json` (y la lógica de traducción) todos los pares con **el mismo nombre común en un idioma** o el mismo nombre científico con sinónimo/subespecie/`sp.`/`cf.`, y el motivo de que den cromos distintos (¿claves distintas?, ¿rareza calculada por separado?).
2. Unifica: una clave canónica por animal (sinónimos y subespecies al mismo cromo, con **una sola rareza**, la de mayor rareza conocida o la de la especie aceptada: decide y justifícalo en el informe). Que lo ya coleccionado por quien usa la web (diario guardado, cromos verificados, regalos con `proof`) **siga contando** tras la unificación sin perder nada: migración de claves en cliente, no en datos de usuario.
3. Lista (en el informe, y en `data/cache/cromos-duplicados.md`) todos los grupos de duplicados que has unificado, para que la dueña los revise.

## Criterios de aceptación
- [ ] Prueba unitaria: los pares detectados dan el **mismo `keyOf`** y la misma rareza; ningún nombre común duplicado en el álbum.
- [ ] Un diario con las dos variantes guardadas muestra **un solo cromo**; los cromos verificados y los de regalos siguen igual.
- [ ] El informe trae el número de grupos unificados y la lista.
- [ ] `tests/browser/cards.mjs` y `films.mjs` siguen pasando.

## Modelo y esfuerzo
gpt-6-luna, alto. Si los datos son demasiado ambiguos para decidir sin criterio, dilo en el informe y no adivines.

## Pruebas
`npx tsc -b`; `npx vitest run`; build sin nube (`data/cache/codex-solo`, 4291) y `cards.mjs`, `films.mjs`.

## Fuera de alcance
Publicar, aplicar migraciones, tocar `main`, `overpass-api.de`. Lo que no esté en este encargo.

---

## Informe de Codex
### Apartado 2: unificaci?n (2026-12-18)

- Aplicada la decisi?n de Claude: componentes por mismo g?nero y nombre mostrado en cualquiera de los tres idiomas, rareza m?xima, clave can?nica estable y nombre cient?fico para coincidencias entre g?neros. El diario, las fotos, los regalos y los avisos conservan su verificaci?n; se combinan avisos dando prioridad a `v`. Las leyendas y sobres evitan repetir claves.
- Son **225 grupos**, enumerados en `data/cache/cromos-duplicados.md` (archivo ignorado). La prueba nueva cubre las variantes, los g?neros distintos, la rareza, el diario, el regalo y los avisos.
- Pruebas ejecutadas: `npx.cmd tsc -b` correcto; `npx.cmd vitest run` 28 archivos y 259 pruebas correctas; sync 11/11 y backend 51/51 aisladas con `--testTimeout=90000 --hookTimeout=300000`; build sin nube correcto; `cards.mjs` y `films.mjs` TODO BIEN en 4292, con preview propio (4291 ocupado). La primera ejecuci?n unitaria detect? un fallo de conexi?n de la clave y se corrigi? antes de repetir.
- Sin commits, staging ni publicaci?n. Quedan las dem?s llamadas del encargo y la revisi?n de la lista por la due?a.

### Apartado 2: comprobaci?n y bloqueo (2026-12-18)

- El diagn?stico entregado no contiene equivalencias taxon?micas verificadas ni una regla aplicable: sus coincidencias son candidatos y agrupan incluso especies distintas. Sin esa entrada no es posible aplicar la unificaci?n pedida sin adivinar ni garantizar la conservaci?n de cromos. No se ha modificado la aplicaci?n ni migrado claves; faltan la regla contrastada, la implementaci?n, la lista de grupos y las pruebas espec?ficas de diario, verificaciones y regalos. Claude debe resolver o proporcionar las equivalencias verificadas.
- Pruebas ejecutadas en esta llamada sobre el c?digo existente: `npx.cmd tsc -b` correcto; `npx.cmd vitest run` 27 archivos y 258 pruebas correctas; sync 11/11 y backend 51/51 por separado con `--testTimeout=90000 --hookTimeout=300000`. Build sin nube correcto; `cards.mjs` y `films.mjs` terminaron en TODO BIEN contra el preview propio de `data/cache/codex-solo` en 4292, al estar 4291 ocupado. Estas pruebas no validan la unificaci?n pendiente.
- Sin commits, staging ni publicaci?n.

### Apartado 1: detector reproducible (2026-12-18)

- Se a?adi? `scripts/data/cromos-duplicados.cjs`, que genera `data/cache/cromos-duplicados.md`: 24.112 registros, 508 grupos por campo, 940 por nombre mostrado con respaldos y 45 por base cient?fica; no encontr? marcadores `sp.`, `cf.` o `aff.` con punto. Cada lista identifica especies, IDs y rarezas; son candidatos, no equivalencias demostradas. Propone confirmar identidad taxon?mica antes de unificar y no fusionar especies distintas por nombre com?n. La b?squeda no identifica sinonimias entre g?neros: queda pendiente contrastar una fuente taxon?mica y revisar los candidatos; no se puede afirmar exhaustividad ni decidir fusiones autom?ticamente.
- Pruebas ejecutadas: `npx.cmd tsc -b` correcto; `npx.cmd vitest run` 27 archivos y 258 pruebas correctas; sync 11/11 y backend 51/51 aisladas con ambos tiempos ampliados. Build sin nube correcto; `cards.mjs` y `films.mjs` terminaron en TODO BIEN contra el preview propio de `codex-solo` en 4292, pues 4291 estaba ocupado. No validan unificaci?n ni migraci?n, reservadas al apartado 2.
- Sin commits ni publicaci?n. Pendiente completar la revisi?n taxon?mica y el apartado 2; no se han modificado cromos ni datos de usuario.

_Lo rellena quien hace el encargo al acabar._

### Apartado 2: bloqueo y pruebas (2026-12-18)

- No se ha modificado la aplicación ni unificado ningún grupo: el apartado 1 no ha establecido equivalencias taxonómicas verificadas. Un nombre común compartido no basta, como muestran las dos especies de bacalao del diagnóstico; fusionarlas perdería información. Tampoco se ha elegido una rareza sin conocer los grupos.
- La migración debe incluir las claves de notificaciones `cardsTold` de `src/store.ts`, conservando `v` frente a `u` cuando confluyan claves, además de verificar diario, fotos y regalos; `proof` y `collect` recalculan claves desde nombres. Quedan pendientes implementación y pruebas específicas del apartado 2. El apartado 3 corresponde a otra llamada.
- Pruebas sobre el código actual: `npx.cmd tsc -b` correcto; `npx.cmd vitest run`: 27 archivos y 258 pruebas correctas; suites aisladas con `--testTimeout=90000 --hookTimeout=300000`: sync 11/11 y backend 51/51. Build sin nube correcto. `cards.mjs` y `films.mjs`: TODO BIEN, contra el preview recién arrancado de `data/cache/codex-solo` en 4292; 4291 estaba ocupado. Estas pruebas no validan una unificación que aún no existe.
- Sin commits, `git add` ni publicación. Pendiente completar el diagnóstico taxonómico para poder aplicar el apartado 2 sin adivinar.

### Diagnóstico parcial del apartado 1 (2026-12-18)

- **Commits:** ninguno; el lanzador los hará. No se han modificado datos ni código de la aplicación.
- **Diagnóstico:** `keyOf` normaliza `sci` y `collect` agrupa por esa clave; `rarity` toma `r` del registro. Dos nombres científicos distintos producen claves distintas y pueden tener rarezas diferentes. El catálogo contiene 24.112 registros: se han detectado 508 grupos de coincidencia por campo de nombre normalizado y 940 grupos de nombres mostrados al aplicar los respaldos de `commonName`, contando cada idioma por separado. Hay 45 grupos que comparten las dos primeras palabras científicas; incluyen híbridos y no implican sinonimia. No se hallaron `sp.`, `cf.` ni `aff.` con punto. La lista completa de candidatos está en `data/cache/017-candidatos.md`, generada por `data/cache/017-diagnostico.cjs`.
- **Reproducción mediante datos:** «bacallà» corresponde a `Gadus morhua` (rareza 0) y `Gadus macrocephalus` (2): se muestra el mismo nombre pero son especies distintas. Igual sucede con «llenguado», `Solea solea` (2) y `Microchirus variegatus` (1). Sus claves científicas son distintas. No se deben fusionar automáticamente por nombre común.
- `speciesIndex` indexa los nombres por texto y sobrescribe coincidencias con el último registro; `commonName` usa nombres de otros idiomas como respaldo. `naming.rank` clasifica por ID y `eye` devuelve ese resultado; no agrupan sinónimos. `proof` también deriva claves mediante `find` y `keyOf`, por lo que la futura unificación debe preservar verificaciones y regalos.
- **Pruebas reales:** `npx.cmd tsc -b` correcto; `npx.cmd vitest run` 27 archivos y 258 pruebas correctas; `sync` aislada 11/11 y `backend` aislada 51/51, ambas con `--testTimeout=90000 --hookTimeout=300000`. Build sin nube correcto. `cards.mjs` y `films.mjs` terminaron en `TODO BIEN` en 4291, pero el puerto ya estaba ocupado y el nuevo preview no pudo arrancar: no se pudo verificar qué copia servía el proceso existente, así que esas dos pruebas no acreditan el build recién generado.
- **Pendiente:** el apartado 1 no está completo: las coincidencias por nombre y por prefijo son candidatos, no una identificación exhaustiva de sinónimos taxonómicos entre géneros ni una reproducción visual del detector. Hace falta contrastar una fuente taxonómica y revisar los candidatos antes de decidir fusiones. Quedan los apartados 2 y 3 y todos sus criterios de aceptación; no se ha unificado ningún grupo. Repetir las pruebas de navegador con un servidor de la copia verificado.

- **Commits:**
- **Qué se ha hecho:**
- **Pruebas ejecutadas y resultado:**
- **Fallos encontrados (no arreglados):**
- **Mejoras propuestas:** (también van a la tabla «Mejoras propuestas por Codex» del documento de errores, la copia Claude)
- **Dudas para Claude o la dueña:**

### Avance parcial de Codex (2026-12-18)

- **Commits:** ninguno, según instrucción; no se ha usado `git add` ni `git commit`.
- **Qué se ha hecho:** se recuperó la ficha 017 desde `nube`, porque no estaba presente en la rama asignada. Se confirmó que `keyOf` usa el nombre científico normalizado y que `collect` agrupa por esa clave, pero no se completó el diagnóstico del catálogo ni se cambió la lógica. No se generó la lista de grupos.
- **Pruebas ejecutadas y resultado:** `npx.cmd tsc -b` terminó correctamente (salida vacía). `npx.cmd vitest run`: 27 archivos, 258 pruebas correctas. Estos son resultados de la rama antes de cambios de código; no hubo cambios de código. La orden literal `npx` no arrancó porque PowerShell bloquea `npx.ps1`; se usó `npx.cmd` como alternativa. No ejecuté build ni `cards.mjs`/`films.mjs`, ni las suites `sync`/`backend` que pidió la dueña.
- **Fallos encontrados (no arreglados):** el encargo está incompleto. No se unificaron duplicados, no hay pruebas nuevas, ni se ha probado la persistencia de cromos verificados/regalos.
- **Mejoras propuestas:** ninguna; requiere completar agrupación taxonómica con datos antes de proponerla.
- **Dudas para Claude o la dueña:** ninguna; queda pendiente la ejecución completa del encargo por Codex.
