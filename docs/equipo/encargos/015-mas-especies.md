# 015 · Más variedad de dibujos de especies (fila 11)

- **Origen:** la dueña (fila 11)
- **Para:** Codex
- **Rama:** `codex/015-mas-especies`
- **Estado:** en curso

## Qué hay que conseguir
Hoy los animales de los cromos y «Escull» (el arrecife) se dibujan con código en `src/lib/critters.ts` (canvas, contorno de neopreno `INK`, colores planos, cada uno mira a la derecha, ~100 unidades). Hay poca variedad. Hay que **añadir muchos más dibujos con el mismo estilo** (no se copian de ningún sitio: se crean, así no hay problemas de licencia).

## Cómo
1. Lee `critters.ts` y cómo se elige el dibujo de cada especie (`hash`, familia, grupo en `public/data/species.json`; revisa `Card.tsx`, `MyReef.tsx` y `Album.tsx` para ver dónde se usan). Haz una tabla de qué grupos/familias tienen hoy dibujo propio y cuáles caen en uno genérico, ordenada por **cuántas especies del catálogo afectan**.
2. Dibuja **al menos 20 formas nuevas** que cubran los mayores huecos (ejemplos: raya águila, manta, tiburón martillo, tiburón de arrecife, pez globo, pez erizo, pez ángel, pez mariposa, pez payaso, pez loro, barracuda, atún, pez luna, caballito de mar, pez aguja, mero, morena (si falta), medusa, nudibranquio, estrella de mar, erizo, pulpo/sepia/calamar (si faltan), langosta, cangrejo, gamba limpiadora, tortuga (si falta), foca/lobo marino, delfín, ballena/orca, coral/anémona). Cada una con variaciones de paleta (`Pal`) para que dos especies de la misma forma no sean idénticas, y marcas (`Mark`) cuando encaje.
3. Que la elección sea determinista y estable (la misma especie, siempre el mismo dibujo) y que las especies ya dibujadas **no cambien de aspecto**.

## Criterios de aceptación
- [ ] ≥ 20 formas nuevas, cada una con su función `Draw` y animación suave igual que las existentes (`t`), sin salirse de ±60 unidades.
- [ ] La cobertura sube: el informe da el antes y el después (n.º de especies del catálogo con dibujo propio frente a genérico).
- [ ] Hoja de contacto: una página de pruebas (`tests/browser/critters.mjs` genera una captura con todos los dibujos en una rejilla, claros y sobre fondo de agua) en `data/cache/codex-critters/hoja.png`; **míratela tú y corrige lo que se vea mal** (proporciones, ojos, cortes) antes de dar el encargo por hecho.
- [ ] Pruebas unitarias de la elección determinista (misma especie → mismo dibujo; ninguna especie sin dibujo).
- [ ] No sube de forma notable el tamaño del paquete (`npm run build`: cuenta los KB de más en el informe).

## Modelo y esfuerzo
gpt-6.1-terra, medio: trabajo visual; sube a sol solo si la hoja de contacto sale floja.

## Pruebas
`npx tsc -b`; `npx vitest run`; build sin nube (`data/cache/codex-solo`, 4291) y `tests/browser/critters.mjs`, `cards.mjs`, `screen.mjs`.

## Casos límite a cubrir
Especie sin grupo conocido, nombres científicos raros, móvil y escritorio, pantallas pequeñas (el dibujo no se corta), `prefers-reduced-motion`.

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


### Avance de Codex (2026-12-18)

- Rama `codex/015-mas-especies`; sin commits, los realiza el lanzador.
- Revisados el encargo y `critters.ts`: ya existen numerosas formas de los ejemplos (manta, raya ?guila, tibur?n martillo, caballito, pulpo, medusa y otras). No se han a?adido dibujos ni medido la cobertura; el encargo queda sin terminar.
- Pruebas ejecutadas sobre el c?digo existente: `npx.cmd tsc -b` correcto; `npx.cmd vitest run` 27 archivos y 260 pruebas correctas; `sync` aislada 11/11 y `backend` aislada 51/51 con `--testTimeout=90000 --hookTimeout=300000`. `npm.cmd run build` termin? correctamente; paquete principal 1.930,39 kB (586,17 kB gzip), referencia anterior a cualquier cambio.
- Pendiente: tabla y recuentos de cobertura, 20 formas nuevas y pruebas de selecci?n, comparaci?n de tama?o, hoja de contacto y revisi?n visual, build de navegador y pruebas `critters`, `cards` y `screen` en escritorio y m?vil. No se han ejecutado estas pruebas de navegador.
- Duda para Claude: concretar c?mo conciliar la mejora de cobertura de especies que usan dibujos gen?ricos con la conservaci?n del aspecto de las especies ya dibujadas. No se han modificado sus dibujos.

### Nueva comprobación de Codex (2026-12-18)

- Encargo aún sin terminar: pendientes las 20 formas, recuentos, pruebas de selección y revisión visual.
- Código actual: tsc correcto; Vitest 27 archivos y 258 pruebas correctas; sync 11/11 y backend 51/51 por separado con los tiempos solicitados. Build sin nube correcto: paquete principal 1.929,58 kB (585,89 kB gzip).
- Cards y screen: TODO BIEN en escritorio y móvil en 4291. Critters falló en ambas ejecuciones: el script ignora URL y usa el puerto fijo 4178 (ERR_CONNECTION_REFUSED); no se generó ni revisó la hoja. Hay que adaptar la prueba al puerto de Codex.
- Sin commits ni publicación; el lanzador hace el commit.

### Comprobación de Codex: apartado A (2026-12-18)

- El encargo disponible no contiene ningún apartado A ni define su alcance. Para respetar la petición de trabajar solo ese apartado, no se han modificado dibujos ni pruebas; queda pendiente que se incorpore o identifique el texto del apartado A. El encargo completo permanece en curso. Sin commits: los realiza el lanzador.
- Ejecutados: `npx tsc -b` correcto; `npx vitest run` 27 archivos y 258 pruebas correctas; `sync` aislada 11/11 y `backend` aislada 51/51 con `--testTimeout=90000 --hookTimeout=300000`. Build sin nube correcto en `data/cache/codex-solo`.
- En el puerto 4291, `cards` y `screen` terminaron en TODO BIEN en escritorio y móvil. `critters` falló en ambas ejecuciones: `tests/browser/critters.mjs:5` usa el puerto fijo 4178 y no respeta `URL`; no se generó ni revisó la hoja. Los registros están en `data/cache/codex-015-*.log`.
- Pendiente: concretar el apartado A y realizarlo; siguen pendientes la cobertura, los dibujos, las pruebas de selección, la hoja y la comparación de tamaño solicitados en el encargo completo. No se ha publicado.

### Comprobación de Codex: apartado B (2026-12-18)

- El documento no contiene ni define un apartado B. La instrucción limita el trabajo a ese apartado y reserva los demás para otras llamadas; no se puede determinar qué cambios corresponden, por lo que no se ha modificado código. Pendiente incorporar o identificar el alcance de B. El encargo completo sigue en curso; sin commits ni publicación, el lanzador hace el commit.
- Ejecutados en esta llamada: `npx tsc -b` correcto; `npx vitest run` 27 archivos y 258 pruebas correctas; `sync` aislada 11/11 y `backend` aislada 51/51, ambas con `--testTimeout=90000 --hookTimeout=300000`. Build sin nube en `data/cache/codex-solo` correcto.
- En 4291, `cards` y `screen` dieron TODO BIEN en escritorio y móvil. `critters` falló en ambos: `tests/browser/critters.mjs:5` usa el puerto fijo 4178 y devuelve `ERR_CONNECTION_REFUSED`; no se generó ni revisó la hoja. Registros en `data/cache/codex-015b-*.log`.
- Pendiente el alcance B y el resto de criterios del encargo, incluidos dibujos, cobertura y hoja visual. No se afirma que estén hechos.

### Comprobación de Codex: apartado C (2026-12-18)

- El encargo no define ningún apartado C. La petición limita el trabajo a ese apartado y reserva los demás para otras llamadas: no se puede determinar su alcance y no se ha cambiado código. Pendiente identificarlo; el encargo sigue en curso. Sin commits ni publicación.
- Ejecutados: `npx tsc -b` correcto; `npx vitest run` 27 archivos y 258 pruebas correctas; `sync` 11/11 y `backend` 51/51 por separado con `--testTimeout=90000 --hookTimeout=300000`. Build sin nube correcto: 1.929,58 kB, 585,89 kB gzip.
- Navegador: 4291 ya estaba ocupado y no se pudo iniciar allí un servidor propio; `cards` y `screen` dieron TODO BIEN en escritorio y móvil contra el servidor existente, cuya copia no se pudo identificar. `critters` falló en ambos: `tests/browser/critters.mjs:5` usa el puerto fijo 4178 y devuelve `ERR_CONNECTION_REFUSED`; no se generó ni revisó la hoja. Registros en `data/cache/codex-015c-*.log`.
- Pendientes: definir el apartado C y realizarlo; siguen pendientes los criterios generales del encargo, incluidos dibujos, cobertura y hoja visual.

### Comprobación de Codex: apartado D (2026-12-18)

- El encargo no define ningún apartado D; la petición limita el trabajo a ese apartado y reserva los demás a otras llamadas. No se puede determinar su alcance y no se ha cambiado código. Pendiente identificarlo; el encargo sigue en curso. Sin commits ni publicación.
- Ejecutados: npx tsc -b correcto; npx vitest run: 27 archivos y 258 pruebas correctas; sync 11/11 y backend 51/51 por separado con --testTimeout=90000 --hookTimeout=300000. Build sin nube en data/cache/codex-solo correcto.
- Navegador: 4291 ya estaba ocupado, por lo que no se pudo iniciar un servidor propio; cards y screen dieron TODO BIEN en escritorio y móvil contra el servidor existente, cuya copia no se pudo identificar. Critters falló en ambos: tests/browser/critters.mjs:5 usa el puerto fijo 4178 y devuelve ERR_CONNECTION_REFUSED; no se generó ni revisó la hoja. Registros en data/cache/codex-015d-*.log.
- Pendientes: definir y realizar D; siguen pendientes los criterios generales del encargo, incluidos dibujos, cobertura y hoja visual.