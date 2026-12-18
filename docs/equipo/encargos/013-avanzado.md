# 013 · Apartado «Avanzado» en el diario (fila 13, segunda parte)

- **Origen:** la dueña (fila 13)
- **Para:** Codex
- **Rama:** `codex/013-avanzado`
- **Estado:** pendiente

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
- [ ] La tabla del inventario está en el informe, con al menos FIT, UDDF, Subsurface y CSV.
- [ ] Importar los archivos de ejemplo de `tests/` (y los que haya en `data/raw` o `tests/fixtures` para cada formato) deja `extra.adv` relleno con lo que traen; prueba unitaria por formato con un archivo mínimo de ejemplo.
- [ ] Crear/editar una inmersión con datos avanzados, recargar y verlos; sincronizar con la nube de juguete (`sync.test.ts` ampliada) y que **no** salgan en el diario de un amigo.
- [ ] Sin datos avanzados, la ficha no muestra el bloque y el formulario sigue cerrado.
- [ ] Móvil y escritorio sin desbordes, tres idiomas.
- [ ] Prueba de navegador `tests/browser/advanced.mjs`.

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
