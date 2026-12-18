# 018 · Móvil: los botones ocupan media pantalla del globo (fila 20)

- **Origen:** la dueña (captura en `../DiveGlobe/data/cache/errores/e20-movil-botones.png`, iPhone, copia privada)
- **Para:** Codex
- **Rama:** `codex/018-movil-botones`
- **Estado:** en curso

## Qué hay que conseguir
En el móvil, la pantalla de inicio (globo) sigue teniendo **los botones flotantes ocupando media pantalla**: «El meu diari» (naranja), «A prop meu», «A la barca / el punt més proper i el seu rumb» y «Explora», apilados a la izquierda, más la columna de controles a la derecha, más la cifra grande «267 /21.985 llocs on has baixat» **encima de ellos y de las bolitas del mapa** (el texto «llocs on has baixat» se pisa con las bolitas y con «El meu diari»). Ya se hizo una limpieza en `d16e9ad` (barra inferior de cinco destinos) y sigue sin bastar. Hay que dejar el globo despejado: lo que no se necesita a la vista, se esconde o se compacta, sin quitar funciones.

## Qué se pide (decisiones cerradas)
1. «El meu diari» **desaparece del globo en móvil**: ya está en la barra inferior (Diari). Solo en pantalla estrecha (`src/lib/narrow.ts`); en escritorio no cambia.
2. «A prop meu» y «A la barca» pasan a **botones redondos de solo icono** (con `aria-label` y tooltip largo en los tres idiomas), en la columna de controles de la derecha o en una fila baja junto a Explora, sin texto ni subtítulo. «Explora» queda como un solo enlace pequeño.
3. La cifra «267 /21.985 llocs on has baixat» pasa a **una sola línea pequeña** (≈ 14–16 px de alto de texto) en una esquina que no pise bolitas ni botones; o se muestra dentro de la ficha «Diari»/«Cifras» si no cabe. No puede tapar el mapa.
4. Con la ficha de un punto o cualquier panel abierto, nada se solapa con ella (revisa `Dock.tsx`, `App.tsx`, `styles.css`, `features.css`).

## Criterios de aceptación (medibles con Playwright, viewport 390×844 y 360×640)
- [ ] La suma de las áreas de **todos** los elementos flotantes sobre el globo (botones, cifra, controles) es **≤ 15 %** del viewport; hoy ronda el 35–40 %. Mídelo en la prueba y pega los números antes/después en el informe.
- [ ] Ningún par de elementos flotantes se solapa entre sí (comprueba bounding boxes) ni con la barra inferior.
- [ ] «A prop meu», «A la barca», «Explora» y la cifra siguen accesibles (click funciona, `aria-label` en ca/es/en).
- [ ] Escritorio (1280×800): sin cambios visuales (compara captura antes y después).
- [ ] Prueba de navegador nueva `tests/browser/mobilehome.mjs` con esas mediciones, y `tour.mjs`, `nav.mjs`, `screen.mjs` en `MOBILE=1` siguen pasando.
- [ ] Capturas de antes y después en `data/cache/codex-movil/` (mira las capturas tú y corrige lo feo).

## Modelo y esfuerzo
gpt-6.1-terra, medio: es CSS/maquetación y se juzga mirando capturas.

## Pruebas
`npx tsc -b`; `npx vitest run`; build sin nube (`data/cache/codex-solo`, puerto 4291) y `URL=http://localhost:4291/diveglobe/ MOBILE=1 node tests/browser/mobilehome.mjs` (también `tour`, `nav`, `screen`).

## Fuera de alcance
Publicar, migraciones, `main`.

---

## Informe de Codex
_Lo rellena quien hace el encargo al acabar._

- **Commits:**
- **Qué se ha hecho:**
- **Pruebas ejecutadas y resultado:**
- **Fallos encontrados (no arreglados):**
- **Mejoras propuestas:**
- **Dudas para Claude o la dueña:**


### Informe de Codex ? 2026-12-18

- **Commits:** ninguno; los har? el lanzador.
- **Qu? se ha hecho:** acceso m?vil a la barca con icono y etiqueta traducida; controles redondos y cifra reducida. El diario ya estaba oculto en la portada m?vil y Explora ya estaba en la barra inferior. Nueva prueba `mobilehome` y adaptaci?n de `nav` al cuarto control.
- **Pruebas:** `tsc -b` correcto; Vitest completo 27 archivos y 260 pruebas correctas; `sync` aislado 11/11 y `backend` aislado 51/51 con los tiempos solicitados. Build sin nube correcto. `mobilehome`, `nav`, `screen` y `tour`: TODO BIEN; estos dos ?ltimos se ejecutaron sobre la primera compilaci?n, antes del ajuste final de forma de los botones. `tour` usa su propio viewport de escritorio pese a MOBILE=1. Capturas antes/despu?s en `data/cache/codex-movil/`; revisadas las de 390 y 1280: disposici?n de escritorio igual, aunque las im?genes del mapa difieren por la carga de teselas.
- **Mediciones:** la prueba suma cifra, botones de mapa y barra inferior: 10,72 % en 390?844 y 14,48 % en 360?640, sin solapes entre esos elementos. Antes se registraron cajas del contenedor de cifra (302?27,59 y 272?27,59), tres controles de 44?44 y la barra de 390?64 o 360?64; no son comparables exactamente con la medici?n posterior que usa la caja del texto. No se incluyeron buscador, botones superiores ni atribuci?n: falta medir todos los flotantes para verificar el criterio completo del 15 %.
- **Pendiente:** probar clic de geolocalizaci?n y accesibilidad real de la cifra en los tres idiomas, tooltip largo de ubicaci?n, superposiciones con todos los paneles y c?lculo completo comparable antes/despu?s. No se declara cumplido el encargo hasta completar estas comprobaciones. El puerto 4291 estaba ocupado; se usaron 4292 y 4293 con copias locales. `nav` primero fall? por esperar tres controles; tras adaptar la expectativa pas?.


### Informe de Codex ? apartado B, 2026-12-18

- **Cambios:** elevada la cifra m?vil para separarla de la atribuci?n; ampliada la prueba con buscador, botones superiores y atribuci?n, textos completos en ca/es/en y captura con diario sembrado. No se han hecho commits.
- **Pruebas reales:** `tsc -b` correcto; Vitest completo 27 archivos y 260 pruebas correctas; `sync` 11/11 y `backend` 51/51, aislados con los tiempos solicitados. Build sin nube correcto; puerto 4291 ocupado, se us? 4294. `screen` TODO BIEN. `mobilehome` falla: 18,18 % a 390?844 y 32,67 % a 360?640, incluyendo la barra inferior; a 360 se solapan controles y atribuci?n desplegada. En ambas medidas las tres frases completas y las etiquetas existen, y abren barca y Explorar. La captura con diario `data/cache/codex-movil/diario-390.png` se ha revisado: atribuci?n desplegada alcanza los controles.
- **Pendiente:** corregir el solape con atribuci?n desplegada y resolver el l?mite del 15 % con todos los elementos; medir el antes comparable, comprobar clic de geolocalizaci?n y ficha de punto en los tres idiomas, y volver a ejecutar la prueba completa. El encargo sigue en curso; no se declara cumplido.
- **Resto de navegador:** `nav` y `tour` terminaron en TODO BIEN; `tour` usa su propio viewport de escritorio.
