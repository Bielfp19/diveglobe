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
### Apartado A de Codex (2026-12-18)

- Medición reproducible con `node scripts/equipo/cobertura-critters.mjs`; usa las reglas reales y distingue la elección por regla de la alternativa de grupo. La tabla completa también queda en `data/cache/codex-critters/cobertura.md`. La elección genérica es una medida de selección, no una garantía de que un dibujo sea exclusivo.
- `critters.mjs` respeta `URL` y genera `data/cache/codex-critters/hoja.png`; hoja examinada: se ven todas las formas actuales y ejemplos, sin recortes evidentes. No se han alterado dibujos.
- Ejecutado: `npx tsc -b` correcto; `npx vitest run` 27 archivos y 258 pruebas correctas; sync 11/11 y backend 51/51 por separado con los tiempos solicitados. Build sin nube correcto, JS principal 1.929,58 kB (585,89 kB gzip).
- Navegador en servidor Vite de desarrollo propio, puerto 4291: critters generó la hoja; cards y screen TODO BIEN en escritorio y móvil. Primer intento de las seis pruebas agotó el tiempo mientras Vite optimizaba dependencias y coincidía con el build; tras terminar la optimización se repitieron correctamente las pruebas indicadas. Registros `data/cache/codex-015a-*.log`.
- Pendiente en B, C y D: dibujos nuevos, comparación de cobertura y tamaño, pruebas de determinismo y cierre. Sin commits ni publicación; el lanzador hace el commit.
# Cobertura de dibujos

Total: 24112. Por regla específica: 6477; alternativa genérica de grupo: 17635.

La alternativa genérica es la selección por GROUP cuando ninguna regla válida coincide; no implica que el dibujo sea exclusivo de ese grupo.

## Dibujos

| Dibujo | Especies |
|---|---:|
| snail | 6279 |
| crab | 1949 |
| oval | 1479 |
| wrasse | 1336 |
| dorid | 1280 |
| goby | 1251 |
| banded | 1199 |
| sponge | 920 |
| star | 755 |
| feather | 699 |
| anthias | 566 |
| jelly | 552 |
| clam | 485 |
| tunicate | 437 |
| shrimp | 396 |
| fan | 334 |
| brain | 322 |
| eel | 266 |
| grouper | 242 |
| anemone | 238 |
| branch | 230 |
| rock | 225 |
| aeolid | 211 |
| disc | 192 |
| flat | 191 |
| sting | 186 |
| cucumber | 158 |
| shark | 154 |
| angel | 144 |
| pipe | 141 |
| urchin | 138 |
| parrot | 116 |
| puffer | 102 |
| jack | 100 |
| octopus | 99 |
| squid | 92 |
| snake | 89 |
| horse | 51 |
| tuna | 51 |
| frog | 48 |
| dolphin | 46 |
| clawed | 45 |
| zebra | 44 |
| seal | 35 |
| lobster | 33 |
| clown | 30 |
| box | 25 |
| penguin | 24 |
| torpedo | 23 |
| barracuda | 22 |
| eagle | 21 |
| lion | 19 |
| whale | 12 |
| manta | 10 |
| turtle | 7 |
| hammer | 5 |
| mola | 3 |
| dragon | 2 |
| hump | 1 |
| orca | 1 |
| whaleshark | 1 |

## Grupos con selección genérica

| Grupo | Especies |
|---|---:|
| mollusc | 6279 |
| fish | 2862 |
| crab | 1949 |
| slug | 1280 |
| sponge | 920 |
| star | 755 |
| coral | 735 |
| worm | 699 |
| jelly | 552 |
| other | 511 |
| tunicate | 437 |
| ray | 186 |
| shark | 154 |
| octopus | 99 |
| snake | 89 |
| seahorse | 51 |
| mammal | 46 |
| bird | 24 |
| turtle | 7 |

### Apartado B de Codex (2026-12-18)

- A?adidas cuatro variantes animadas: caracola, pez de arrecife, cangrejo ara?a y liebre de mar, para las alternativas gen?ricas de moluscos, peces, cangrejos y babosas. Las reglas espec?ficas conservan prioridad; las variantes se eligen de forma determinista. Sin commits: los realiza el lanzador.
- Hoja `data/cache/codex-critters/hoja.png` generada y examinada: las cuatro formas se ven completas; el pez es una variante de la silueta existente.
- Ejecutados: `npx tsc -b` correcto; `npx vitest run` 27 archivos y 258 pruebas correctas; sync 11/11 y backend 51/51 por separado con los tiempos solicitados. Build sin nube correcto. Cards y screen: salida correcta en escritorio y m?vil en servidor preview propio (4292). Critters: la ejecuci?n contra preview fall? al importar TypeScript; ejecutado con ?xito en servidor Vite propio (4293). Registros en `data/cache/codex-015b-*.log`.
- El puerto 4291 estaba ocupado y Windows deneg? identificar su proceso; se usaron 4292 y 4293. Pendientes los apartados C y D, la comparaci?n de cobertura y tama?o y la prueba de determinismo del cierre. No se ha publicado.

### Apartado C de Codex (2026-12-18)

- A?adidas cuatro variantes animadas para las alternativas gen?ricas de esponja, estrella, coral y gusano; las reglas espec?ficas mantienen prioridad y la elecci?n usa el hash existente. Hoja `data/cache/codex-critters/hoja.png` generada y revisada: las cuatro figuras se ven completas. Sin commits ni publicaci?n; el lanzador hace el commit.
- Pruebas ejecutadas: `npx tsc -b` correcto; `npx vitest run` 27 archivos y 258 pruebas correctas; sync 11/11 y backend 51/51 por separado con los tiempos solicitados. Build sin nube completado; JS principal 1.931,89 kB (586,85 kB gzip).
- Navegador: critters gener? la hoja; cards y screen dieron TODO BIEN en escritorio y m?vil. Servidor Vite propio en 4293 porque 4291 ya estaba ocupado; critters necesita el servidor de desarrollo para importar TypeScript. `MOBILE=1` no cambia el viewport fijo de critters. Registros en `data/cache/codex-015c2-*.log`.
- Pendiente apartado D: grupos 9 y 10, prueba de determinismo, cobertura final y comparaci?n del paquete. El encargo global sigue en curso.


### Apartado D de Codex (2026-12-18)

- A?adidas medusa de campana y ascidia para las alternativas de los grupos jelly y other, sin alterar las reglas espec?ficas. La hoja `data/cache/codex-critters/hoja.png` se gener? y examin?: ambas figuras aparecen completas. Selecci?n determinista comprobada para las 24.112 especies y un grupo desconocido. Sin commits: los realiza el lanzador.
- Cobertura final en `data/cache/codex-critters/cobertura.md`: 6.477 especies elegidas por regla espec?fica y 17.635 por alternativa de grupo, igual que antes porque las variantes no son reglas espec?ficas. De estas ?ltimas, 8.280 usan las diez variantes nuevas: conch 3.131, reefFish 1.390, spiderCrab 992, seaHare 669, vaseSponge 457, cushionStar 385, plateCoral 369, tubeWorm 349, bellJelly 278 y seaSquirt 260; las otras 9.355 conservan alternativas anteriores. No se debe interpretar esta clasificaci?n como exclusividad biol?gica del dibujo.
- `npx tsc -b` correcto. `npx vitest run`: 27 archivos correctos, uno fallido; 258 pruebas correctas y una fallida en `tests/duel.test.ts:43` (el caso ?qui?n se come a qui?n? esperaba true y recibi? false). Sync aislada 11/11 y backend aislada 51/51 con los tiempos solicitados. `npm run build` correcto: JS principal 1.932,43 kB (587,07 gzip), +2,85 kB (+1,18 gzip) frente a 1.929,58 kB (585,89 gzip) del apartado A.
- Build sin nube correcto; navegador en Vite propio 4291: critters gener? la hoja; cards y screen terminaron en TODO BIEN en escritorio y m?vil. Registros `data/cache/codex-015d-*.log`.
- Pendiente para Claude: revisar el fallo de duelo y decidir c?mo completar el m?nimo de 12 formas de la aclaraci?n: B, C y D aportan diez, y los otros apartados est?n fuera del alcance de esta llamada. La cobertura por reglas no aumenta; las variantes son alternativas, no dibujos exclusivos. El encargo global sigue en curso. No se ha publicado.


### Apartado E de Codex (2026-12-18)

- Corregida la regresi?n del duelo: el c?lculo vuelve a usar la selecci?n original de dibujo, pues las variantes visuales no estaban incluidas en sus categor?as y dietas. No se modific? la prueba de duelo.
- A?adidas dos variantes animadas para tunicados y rayas (colony y spottedRay), con selecci?n estable. Hoja generada y examinada: ambas figuras est?n completas. La hoja solapa el ?ltimo dibujo anterior con los ejemplos inferiores; queda pendiente ajustar su distribuci?n. Cobertura regenerada en `data/cache/codex-critters/cobertura.md`.
- Ejecutados: `npx tsc -b` correcto; Vitest completo 28 archivos y 259 pruebas correctas; sync aislado 11/11 y backend aislado 51/51 con los tiempos solicitados. Build sin nube correcto. Critters gener? la hoja; cards y screen terminaron en TODO BIEN en escritorio y m?vil en 4291. Registros `data/cache/codex-015e-*.log`.
- Sin commits ni publicaci?n; el lanzador har? el commit. Queda la revisi?n de Claude y corregir la distribuci?n de la hoja de contacto.
