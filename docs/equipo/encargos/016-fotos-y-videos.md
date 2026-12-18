# 016 · Añadir fotos y vídeos: zona, punto nuevo, coincidencias y fotos (filas 15 a 18)

- **Origen:** la dueña (filas 15, 16, 17 y 18 del documento de errores)
- **Para:** Codex
- **Rama:** `codex/016-fotos-y-videos`
- **Estado:** en curso

Las capturas están en el documento de errores y Codex no las ve: descríbelas tú tras reproducir el flujo con `tests/browser/seed.mjs` y fotos de prueba con GPS (crea las que falten con `exif` mínimo en `tests/fixtures/`). Flujo: «Añadir fotos/vídeos» en `LogPanel.tsx` → `src/lib/media.ts`, `mediaMeta.ts`, `logbook.ts`, `twins.ts`, `ImportReview.tsx`, `DiveForm.tsx`.

## 15 · El punto o la zona no se detecta y «los dos puntos que recomienda» no se entienden
Hoy, con fotos con GPS, a veces no detecta el punto ni la zona, y salen dos puntos recomendados sin explicar de dónde vienen.
- [ ] A partir del GPS de las fotos, si no hay punto de buceo cercano (usa el radio que ya use el proyecto para emparejar punto), se propone **la zona** (ver `src/lib/zones.ts`) y los puntos de buceo de esa zona, ordenados por distancia.
- [ ] Cada punto recomendado muestra **por qué**: «a 340 m de tus fotos», o «de la zona X», en ca/es/en. Nunca se muestra un punto sin esa razón. Máximo 5 propuestas; si no hay ninguna, mensaje claro y la opción de elegir a mano o pedir un punto nuevo (16).
## 16 · No se puede pedir un punto nuevo ni elegir uno a mano desde este apartado
- [ ] En esa pantalla hay «Elegir otro punto» (buscador de puntos, el mismo que en el diario) y «Pedir un punto nuevo» (usa el mismo flujo de peticiones de punto que ya existe en el proyecto, `points.ts`/`wanted.ts`; sin cuenta o sin nube, solo guarda localmente como ya hace el resto).
- [ ] Al volver de elegir o pedir el punto, **se regresa a este mismo apartado** con las fotos y la inmersión asignadas al nuevo punto (sin perder las fotos ya cargadas ni el progreso).
## 17 · Se avisa de «inmersión ya añadida» aunque la hora no coincide
Hoy se detectan como inmersiones distintas por la hora, pero se recomienda tratarlas como la misma.
- [ ] Una inmersión del diario solo se propone como la misma si su intervalo (hora de inicio y duración; si no hay duración, **90 min** de margen) se solapa con el de las fotos/vídeos. Si no coincide ninguna, se dice «No coincide con ninguna inmersión tuya» y se ofrece «Añadir una inmersión nueva». Misma regla en zona horaria correcta (usa la hora del lugar si existe).
- [ ] Pruebas unitarias del emparejado: solapa, justo al borde, separadas 2 h, mismo día distinta hora, sin hora en las fotos.
## 18 · Al crear la inmersión desde las fotos, la sección de fotos pregunta si quieres añadir fotos
- [ ] Si la inmersión se crea a partir de fotos/vídeos, el apartado de fotos de la inmersión **muestra esas fotos y vídeos** ya añadidos (y deja quitar o añadir más); no la pregunta «¿quieres añadir fotos?».

## Criterios generales
- [ ] Móvil (390×844) y escritorio, ca/es/en, textos solo en `src/i18n.ts`.
- [ ] Prueba de navegador nueva `tests/browser/photoflow.mjs` que cubra 15 a 18 con fixtures; capturas en `data/cache/codex-fotos/`; míralas y corrige lo feo.

## Modelo y esfuerzo
gpt-6-luna, alto (la dueña quiere gastar lo mínimo y subir de modelo solo si las comprobaciones lo piden). Si algo te desborda, dilo en el informe con el motivo: Claude decidirá si sube a sol.

## Pruebas
`npx tsc -b`; `npx vitest run`; build sin nube (`data/cache/codex-solo`, puerto 4291) y `photoflow.mjs`, `new.mjs`, `screen.mjs` (también `MOBILE=1`).

## Fuera de alcance
Publicar, aplicar migraciones, tocar `main`, `overpass-api.de`. Lo que no esté en este encargo.

---

## Informe de Codex
_Lo rellena quien hace el encargo al acabar._

- **Commits:**
- **Qué se ha hecho:**
- **Pruebas ejecutadas y resultado:**
- **Fallos encontrados (no arreglados):**
- **Mejoras propuestas:** (también van a la tabla «Mejoras propuestas por Codex» del documento de errores, la copia Claude)
- **Dudas para Claude o la dueña:**

### Avance parcial de Codex (2026-12-18)

- **Commits:** ninguno, los hace el lanzador.
- **Hecho:** recuperada esta ficha de la rama `nube`; `suggest` exige solapamiento horario inclusivo y usa 90 minutos si falta duración. Se ha desactivado la corrección automática del reloj en este flujo porque podía forzar una coincidencia. Pruebas unitarias adaptadas.
- **Pruebas:** `tsc -b` correcto; `vitest run` 27 archivos y 258 pruebas correctas; `sync` 11/11 y `backend` 51/51 por separado con los tiempos solicitados. Build sin nube correcto. `screen` en escritorio y móvil: TODO BIEN. `new` escritorio y móvil: interrumpidas sin resultado final tras quedarse en la comprobación de persistencia.
- **Pendiente:** criterios 15, 16 y 18; mensaje de no coincidencia, revisión de zona horaria, fixtures GPS, `photoflow.mjs`, capturas y revisión visual. No se ha completado el encargo y no debe integrarse como terminado.
- **Dudas para Claude:** revisar el alcance de desactivar la corrección automática del reloj y la representación de la hora local antes de cerrar el criterio 17.

### Apartado 15: avance de Codex (2026-12-18)

- **Hecho:** propuestas cercanas con el radio existente de 1,5 km, o puntos de la zona geogr?fica m?s peque?a que contiene el GPS, ordenados por distancia y limitados a cinco. Cada propuesta indica distancia o zona en ca/es/en; sin propuestas se ofrece la b?squeda manual existente.
- **Pruebas reales:** `npx.cmd tsc -b` correcto; `vitest run` 27 archivos y 258 pruebas correctas; `sync` 11/11 y `backend` 51/51 por separado con los tiempos solicitados. Build sin nube correcto. `screen` escritorio y m?vil: TODO BIEN, en el puerto 4292 porque 4291 estaba ocupado. `new` escritorio y m?vil se interrumpieron sin resultado final. Se intent? ejecutar `photoflow.mjs`: MODULE_NOT_FOUND, a?n no existe. No hay capturas revisadas.
- **Pendiente:** probar el flujo de fotos con GPS y fixtures en escritorio y m?vil y los tres idiomas; crear `photoflow.mjs`; verificar los casos sin punto o zona y el comportamiento cuando se propone una inmersi?n existente. La petici?n de punto nuevo corresponde al apartado 16 y a?n no est? disponible en este flujo. No se marca el apartado 15 ni el encargo como terminados.
- **Commits:** ninguno; los har? el lanzador.

### Apartado 16: avance de Codex (2026-12-18)

- Se mantiene el buscador de puntos en la revisión de fotos y se añade la petición de un punto propio usando el GPS de las fotos; con cuenta se usa `askSite`, sin cuenta se guarda localmente. La selección conserva los archivos y el grupo en la revisión. Textos en los tres idiomas. Sin GPS la petición queda deshabilitada: falta un flujo para indicar ubicación manualmente. El cambio de punto solo aparece al elegir una inmersión nueva, no mientras está seleccionada una existente; queda pendiente resolver ese caso. No se considera terminado el apartado.
- Pruebas ejecutadas: `npx tsc -b` correcto; `npx vitest run` 27 archivos y 258 pruebas correctas; sync 11/11 y backend 51/51 por separado con `--testTimeout=90000 --hookTimeout=300000`. Build sin nube correcto. `screen` escritorio y móvil: TODO BIEN en 4292 (4291 ocupado). `photoflow` escritorio y móvil: MODULE_NOT_FOUND; no existe el script. `new` escritorio y móvil: interrumpidas tras quedarse sin resultado; no se dan por buenas. No se ha comprobado el nuevo recorrido en navegador ni revisado capturas.
- Pendiente: ubicación manual sin GPS, selección al asociar una inmersión existente, prueba `photoflow` con fixtures y capturas, y completar la validación en navegador y los tres idiomas. Los apartados 15, 17 y 18 siguen sus propias llamadas. Sin commits: los hace el lanzador.

### Apartado 18: avance de Codex (2026-12-18)

- El formulario de una inmersión existente muestra su galería de fotos y vídeos guardados, con la eliminación ya disponible en la galería. La selección de archivos adicionales acumula las selecciones. Al crear desde fotos, el flujo las guarda antes de abrir el formulario. La eliminación de la galería se aplica inmediatamente, también si se cancela el formulario.
- Pruebas ejecutadas: `npx tsc -b` correcto; `npx vitest run` 27 archivos y 258 pruebas correctas; `sync` 11/11 y `backend` 51/51 por separado con `--testTimeout=90000 --hookTimeout=300000`; build sin nube correcto. `screen` en escritorio y móvil: TODO BIEN en 4292 (4291 ocupado). `photoflow` en escritorio y móvil: MODULE_NOT_FOUND, el script todavía no existe. `new` escritorio y móvil se interrumpieron sin resultado tras quedar sin salida. No hay capturas revisadas ni prueba específica del recorrido de fotos; no se da por validado el apartado 18. Falta comprobar los tres idiomas y quitar y añadir archivos en el recorrido real.
- Sin commits: los hace el lanzador. El encargo sigue en curso; los otros apartados corresponden a otras llamadas.

### Apartado 15: nueva comprobación de Codex (2026-12-18)

- Se ha creado `tests/browser/photoflow.mjs`, que genera un JPEG con EXIF y comprueba el aviso y el buscador cuando no hay propuestas. Pasa en escritorio y móvil; se han revisado ambas capturas en `data/cache/codex-fotos/`. La captura se tomó durante la animación del diálogo, por lo que queda pendiente repetirla estabilizada.
- `npx tsc -b`: correcto. `npx vitest run`: 27 archivos, 258 pruebas correctas. `sync` aislada: 11/11; `backend` aislada: 51/51, ambas con los tiempos solicitados. Build sin nube: correcto. `screen`: TODO BIEN en escritorio y móvil. Puerto 4291 ocupado; se usó 4292.
- `new` escritorio y móvil: interrumpidas sin resultado final; llegaron a comprobar la creación de la inmersión y tres fotos, pero quedaron esperando tras esa comprobación. No se dan por aprobadas.
- Pendiente para completar el apartado: pruebas de propuestas por distancia y zona, límite y orden, los tres idiomas, capturas estabilizadas y comprobación con una inmersión existente. La prueba nueva solo cubre ausencia de propuestas; no acredita el resto. No se marca el apartado ni el encargo como hechos. Sin commits: los realiza el lanzador.

### Apartado 16: nueva intervención de Codex (2026-12-18)

- Se permite cambiar el punto con una inmersión existente seleccionada y se actualiza al guardar; para fotos sin GPS se pueden introducir latitud y longitud al pedir un punto. Se conserva el grupo de fotos durante la selección. Textos en ca/es/en. Sin commits: los realiza el lanzador.
- `tsc -b`: correcto tras el cambio. `vitest run`: 27 archivos y 258 pruebas correctas; `sync`: 11/11 y `backend`: 51/51, aisladas con los tiempos solicitados (ejecutadas antes del último cambio de interfaz). Build sin nube: correcto. Puerto 4291 ocupado; copia en 4292.
- `screen` escritorio y móvil: TODO BIEN. `photoflow` ampliada para pedir un punto con GPS y conservar la foto: TODO BIEN en escritorio y móvil; capturas de ambos formatos revisadas. `new` falló inicialmente por un selector ambiguo ante los campos nuevos; se corrigió el selector y la repetición se interrumpió tras quedar esperando sin resultado final, por lo que no se da por aprobada.
- Pendiente para validar el apartado: pruebas del caso sin GPS, cambio de punto de una inmersión existente y persistencia de sus fotos anteriores, con y sin cuenta y en los tres idiomas. No se marca terminado ni se da por completo el flujo; revisar especialmente la coherencia de los medios ya guardados al mover una inmersión.

### Apartado 18: comprobación adicional de Codex (2026-12-18)

- Se corrigieron los botones de la galería para que abrir o quitar una foto no envíe el formulario. Se amplió `photoflow` para crear una inmersión desde una foto, verificar su galería, quitarla y seleccionar otra. Las capturas de escritorio y móvil se revisaron; la miniatura negra corresponde al JPEG negro generado por la prueba.
- Pruebas reales: `npx tsc -b` correcto; `npx vitest run` 27 archivos y 258 pruebas correctas; suites aisladas `sync` 11/11 y `backend` 51/51 con los tiempos solicitados. Estas pruebas se ejecutaron antes del cambio de tipo de los botones. Build sin nube correcto después del cambio. `photoflow` y `screen`: TODO BIEN en escritorio y móvil, puerto 4293 porque 4291 estaba ocupado. `new` se ejecutó en ambos formatos y se interrumpió sin resultado tras quedar sin salida; no se da por aprobado.
- Pendiente: verificar vídeos, persistencia de los archivos añadidos, los tres idiomas y terminar `new`; no se declara completo el apartado ni el encargo. Sin commits: los realiza el lanzador.

### Apartado F: comprobación parcial de Codex (2026-12-18)

- `npx tsc -b`: correcto. `npx vitest run`: 27 archivos y 258 pruebas correctas. `sync` aislada: 11/11; `backend` aislada: 51/51, ambas con `--testTimeout=90000 --hookTimeout=300000`. Build sin nube: correcto.
- Puerto 4291 ocupado; copia propia servida en 4293. `photoflow`, `new` y `screen`: TODO BIEN en escritorio y móvil. `new` tarda por las esperas y capturas incorporadas; en esta ejecución terminó sin cambiar el script y verificó persistencia y reproducción de vídeo. Registra dos errores de recurso `net::ERR_FAILED` durante las migraciones, que sí pasan.
- La prueba `photoflow` existente solo comprueba el recorrido de una foto con GPS; no acredita el caso sin GPS, mover una inmersión existente con fotos anteriores, cuenta y tres idiomas, ni la persistencia de archivos añadidos desde el formulario. El vídeo de `new` no acredita específicamente la galería del formulario creada desde medios. No se han completado esos casos ni revisado nuevas capturas; el apartado F y el encargo siguen en curso. Sin cambios de código ni commits.

### Apartado G: avance de Codex (2026-12-18)

- Ampliada `photoflow` con foto sin GPS: comprueba que no se proponen puntos y que se ofrecen búsqueda y petición con coordenadas. Comprueba seis claves de recomendaciones en ca/es/en; no cubre aún todas las cadenas de los apartados 15, 16 y 18.
- `npx tsc -b`: correcto. `npx vitest run`: 27 archivos y 258 pruebas correctas. `sync` aislada: 11/11; `backend` aislada: 51/51, con los tiempos solicitados. Build sin nube: Vite informó compilación y PWA generadas, aunque PowerShell devolvió código 1 al tratar avisos de stderr como errores. Puerto 4291 ocupado; copia propia en 4293.
- `photoflow` y `screen`: TODO BIEN en escritorio y móvil. `new`: TODO BIEN en escritorio y móvil; pasó reproducción de vídeo y migraciones, con errores de recurso `net::ERR_FAILED`.
- Falta escribir y pasar las pruebas de traslado de inmersión con fotos existentes y vídeo añadido desde el formulario con persistencia tras recargar, ampliar la comprobación de idiomas a todos los textos pertinentes y revisar capturas nuevas. Apartado G y encargo siguen en curso. Sin commits: los realiza el lanzador.
