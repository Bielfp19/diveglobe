# 013 · Apartado «Avanzado» en el diario (fila 13, segunda parte)

- **Origen:** la dueña (fila 13)
- **Para:** Codex
- **Rama:** `codex/013-avanzado`
- **Estado:** hecho

## Qué hay que conseguir
En el formulario de inmersión (`DiveForm.tsx`), tras lo básico (donde ya está el lastre, encargo 007), un apartado plegable **«Avanzado»** (cerrado por defecto) con **todo el resto de datos** que sacan los ordenadores de buceo (Garmin, Mares, Suunto, Shearwater, Cressi, Subsurface/UDDF…) y que hoy se pierden al importar. Se guarda, se ve en la ficha de la inmersión (`DivePanel.tsx`) en un bloque «Avanzado» también plegado y solo con lo que haya, se sincroniza y se rellena al importar.

## Paso 1: inventario (primero, y va al informe)
Lee `src/lib/parsers.ts` y la definición de FIT (campos de `session`/`dive_summary`/`dive_gas`/`dive_settings`/`tank_summary`), UDDF (`dive/informationbeforedive`, `informationafterdive`, `equipmentused`, `tankdata`, `mix`, `samples`), Subsurface XML (`divecomputer`, `cylinder`, `extradata`, `event`), Mares y Suunto, CSV. Haz una tabla: dato · dónde lo trae cada formato · si hoy se lee · si hoy se guarda. Candidatos (usa los que de verdad traigan los archivos, no inventes): mezcla de gas por botella (O2/He %), tamaño y presión inicial/final de botella, consumo (SAC/RMV), número de botellas, modo (circuito abierto / CCR / manómetro / apnea), modelo de descompresión y GF bajo/alto, paradas de deco y techo máximo, CNS y OTU, profundidad media, intervalo en superficie, temperatura mínima/máxima/superficie, visibilidad, corriente, oleaje/clima, altitud, tipo de traje, modelo y número de serie del ordenador, versión de firmware, frecuencia de muestreo, descenso y ascenso máximos (m/min), número de inmersión del ordenador.

## Paso 2: guardarlo
- Todo va dentro de `extra` (`Dive.extra`, ya sincroniza como `jsonb`; mira cómo lo hace el lastre y `diveRow`/`sync.ts`; un `extra` vacío no vuelve del servidor, es decisión ya tomada). Claves nuevas dentro de un subobjeto `extra.adv` para no mezclar con `weight`. Tipado en `src/types.ts`. Sin migración nueva si basta con `extra`; si hace falta una, escríbela con fecha posterior a `20261226120000` y no la apliques.
- Los importadores rellenan `extra.adv` con lo que traiga el archivo; la revisión de importación (`ImportReview.tsx`) no se complica: no se muestra el detalle, solo se guarda. Los duplicados (`logbook.ts`) no cambian de criterio.
- Cada dato con unidad en el modelo en sistema métrico; la pantalla respeta los ajustes de unidades si el proyecto ya los tiene (compruébalo; si no, métrico).

## Paso 3: pantalla
- Formulario: `<details>` «Avanzado» con campos agrupados (Gas y botellas · Descompresión · Agua y entorno · Equipo y ordenador), numéricos con su unidad y teclado numérico en móvil, todo opcional. Accesible con teclado. Textos en ca/es/en en `src/i18n.ts`.
- Ficha: bloque «Avanzado» plegado, solo filas con valor.
- Los amigos NO ven `extra.adv` (como el lastre: «excluido del diario de amigos»; mira cómo se hizo en 007 y repítelo).

## Criterios de aceptación
- [x] La tabla del inventario está en el informe, con al menos FIT, UDDF, Subsurface y CSV.
- [x] Importar los archivos de ejemplo de `tests/` (y los que haya en `data/raw` o `tests/fixtures` para cada formato) deja `extra.adv` relleno con lo que traen; prueba unitaria por formato con un archivo mínimo de ejemplo.
- [x] Crear/editar una inmersión con datos avanzados, recargar y verlos; sincronizar con la nube de juguete (`sync.test.ts` ampliada) y que **no** salgan en el diario de un amigo.
- [x] Sin datos avanzados, la ficha no muestra el bloque y el formulario sigue cerrado.
- [x] Móvil y escritorio sin desbordes, tres idiomas.
- [x] Prueba de navegador `tests/browser/advanced.mjs`.

## Modelo y esfuerzo
gpt-6.2-sol, medio: varias piezas (importadores, tipos, sync, pantalla).

## Pruebas
`npx tsc -b`; `npx vitest run`; sync y backend solas con `--testTimeout=90000 --hookTimeout=300000`; build con nube de juguete (`data/cache/codex-nube-dist`, 4283, servidor 54429) y `advanced.mjs`, `new.mjs`, `screen.mjs` con `URL=...`, también `MOBILE=1`.

## Casos límite a cubrir
Archivo sin ningún dato avanzado, valores absurdos (negativos, texto en campo numérico), inmersión ya existente sin `adv`, edición que borra un valor (debe borrarse también en el servidor), varios ordenadores en un mismo archivo.

## Fuera de alcance
Publicar, aplicar migraciones en Supabase (las escribes, las aplica Claude cuando la dueña lo diga), tocar `main`, `overpass-api.de`.

---

## Informe de Codex
_Lo rellena quien hace el encargo al acabar._

- **Commits:**
- **Qué se ha hecho:**
- **Pruebas ejecutadas y resultado:**
- **Fallos encontrados (no arreglados):**
- **Mejoras propuestas:**
- **Dudas para Claude o la dueña:**

### Inventario antes del cambio

| Dato | FIT | UDDF | Subsurface XML | Mares / Suunto | CSV | Lectura y guardado previos |
|---|---|---|---|---|---|---|
| Gas, tamaño y presión de botellas | `dive_gas` (O₂/He), `tank_summary` (presiones y volumen consumido; sin enlace directo al gas) | `tankdata`, enlace a `gasdefinitions/mix`; volumen en m³, presión en Pa | `cylinder` (mezcla, litros y bar) | Suunto registra presión con sensor; estructura variable | Columnas opcionales, sin esquema universal | No |
| Consumo | SAC en bar/min y L/min, RMV en L/min en `dive_summary` | `breathingconsumptionvolume` | Presiones y volumen en cilindros | Depende de la exportación y del sensor | SAC y RMV si aparecen | No |
| Modo, modelo y GF | `session.sub_sport`, `dive_settings.model/gf_low/gf_high` | `waypoint/divemode`; los ajustes de deco dependen del exportador | `divecomputer.@dctype`, `extradata` del dispositivo | Suunto `Header.Diving` | Columnas opcionales | Modo FIT solo para identificar la actividad |
| Paradas y techo | `record.next_stop_depth/time` indica la próxima parada | `samples/waypoint/decostop` | `sample` con `in_deco/stopdepth/stoptime`; `event` también contiene avisos y cambios de gas | Suunto `Samples[].Ceiling` | Columnas opcionales | No |
| CNS y OTU | `dive_summary.start_cns/end_cns/o2_toxicity` | `samples/waypoint/cns` y `otu` | `dive.@cns/@otu`, CNS en muestras | Sin muestra utilizable en el repositorio | Columnas opcionales | No |
| Profundidad media, intervalo y velocidades | `dive_summary`; profundidad media también en `session` | `averagedepth`, `surfaceintervalbeforedive`, perfil | `depth.mean`, `surfacetime`, perfil | Mares `avgDepth`; Suunto `Header.Depth.Avg`; ambos incluyen muestras | Columnas opcionales | Solo perfil y profundidad máxima |
| Temperaturas y entorno | `session.min_temperature/max_temperature`, altitud; muestras; agua y densidad en `dive_settings` | Temperaturas en K; `lowesttemperature`, muestras, sitio y condiciones | `temperature.water/air`, `sample.temp`, `water.salinity`, `surface.pressure`, visibilidad ordinal | Mares `minTemp` y perfil °C; Suunto muestras K | Columnas opcionales | Solo temperatura básica |
| Equipo, ordenador y número | `device_info`, `dive_summary.dive_number` | `equipmentused`, enlaces a ordenador y traje; `divenumber` | `dive.suit/number`, `divecomputer.model`, `extradata` | Mares `number`; Suunto `Header.SampleInterval` y datos del dispositivo según exportación | Columnas opcionales | Solo lastre en XML/CSV donde ya se admitía |

Referencias del inventario. Perfil instalado de `fit-file-parser`, ejemplos de `tests/logbook.test.ts`, [especificación UDDF](https://www.streit.cc/resources/UDDF/v3.2.2/en/index.html), [escritor XML de Subsurface](https://raw.githubusercontent.com/subsurface/subsurface/master/core/save-xml.cpp) e [importador de JSON Suunto de Subsurface](https://raw.githubusercontent.com/subsurface/subsurface/master/core/import-suunto-json.cpp).

### Entrega

- **Commits** · Los hace el lanzador en `codex/013-avanzado`.
- **Código** · Formulario y ficha plegables en ca/es/en. Edición de botellas, mezclas, ordenadores, paradas y campos de resumen. Importación FIT, UDDF, Subsurface XML, CSV, Mares `exportTrak` y Suunto `DeviceLog`. Las paradas son indicaciones del archivo. La prueba de sincronización comprueba altas, borrados parciales y totales, y el diario de amigos sin `extra`.
- **Migración** · `20261227120000_avanzado_inmersion.sql` amplía solo el espacio de `adv` para que se puedan sincronizar perfiles con muchas paradas. Validada en PGlite. Pendiente de aplicar en Supabase.
- **Alcance de las muestras** · `data/raw` trae catálogos de puntos y especies. Los ejemplos de inmersión del repositorio son los de Vitest. Se probaron con datos adicionales y se generó un FIT binario mínimo. Queda por contrastar la cobertura con exportaciones reales de los modelos citados, incluidas variantes propietarias de Mares, Shearwater y Cressi. Los avisos y cambios de gas de `event` de Subsurface y las series completas de presión quedan fuera de los resúmenes guardados. Las exportaciones CSV y UDDF de DiveGlobe siguen usando los campos básicos. La copia JSON incluye `extra`.

### Resultados ejecutados

| Prueba | Resultado |
|---|---|
| `npx.cmd tsc -b` | Salida 0. Se usó `npx.cmd` porque PowerShell bloquea `npx.ps1`. |
| `npx.cmd vitest run` | 26 archivos, 254 pruebas aprobadas. |
| `npx.cmd vitest run tests/sync.test.ts --testTimeout=90000 --hookTimeout=300000` | 11/11. |
| `npx.cmd vitest run tests/backend.test.ts --testTimeout=90000 --hookTimeout=300000` | 49/49. |
| Build de Vite con nube de juguete | Salida 0. Aviso de tamaño de bloque de Vite. Servidor 54429 y vista previa 4283. |
| `advanced.mjs`, escritorio y `MOBILE=1` | `TODO BIEN` en ambos. 26 comprobaciones por tamaño, ca/es/en; revisadas las capturas móvil es y escritorio en. |
| `screen.mjs`, escritorio y `MOBILE=1` | `TODO BIEN` en ambos, 10 comprobaciones por tamaño. OCR en 9,4 s y 7,6 s. Se leen las cinco tarjetas y la petición llega al servidor. Hubo un 404 de recurso en cada pasada. |
| `new.mjs`, escritorio y `MOBILE=1` | `TODO BIEN` en ambos en 4283, con sesión de prueba y 14 comprobaciones por tamaño. La ronda en 4291 sin nube también terminó en `TODO BIEN`. La prueba de migración de IndexedDB aborta deliberadamente la carga inicial de JS y por eso aparecen dos `ERR_FAILED`. |
| `git diff --check` | Salida 0. |

Las primeras ejecuciones detectaron un desborde de 4 px en el formulario móvil en castellano y selectores que presuponían que el diario era accesible sin cuenta en la compilación con nube. Se repitieron después de corregir el ancho del formulario y la entrada con sesión de prueba. Backend pasó de 43/49 a 49/49 al conservar el límite de 2 kB para el resto de `extra` y ampliar solo `adv`.
