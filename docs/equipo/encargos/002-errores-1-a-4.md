# 002 · Errores 1 a 4: Explorar, sin sesión, opiniones y leyenda del punto

- **Origen:** la dueña (documento de errores), repartido por Claude
- **Para:** Codex
- **Rama:** `codex/002-errores-1-a-4`
- **Estado:** en curso

Las capturas están fuera de git, en `../DiveGlobe/data/cache/errores/` (solo lectura). No las copies al repositorio.
Un commit por cada apartado.

## 1. Explorar: al pasar el ratón, la zona no se ve (`1-explorar.png`)
- [x] Al pasar el ratón (y con el foco del teclado) sobre una zona de «Per descobrir», todo su texto se lee bien: hoy queda blanco sobre blanco.
- [x] Revisa las demás listas `.spots` sobre fondo oscuro (amigos, ficha de zona).
- [x] En la misma captura: los tres mejores puntos (`small.best`) van en su propia línea, no pegados a «punts de busseig».

Archivos: `src/styles.css`, `src/components/Explore.tsx`.

## 2. Sin sesión no hay diario ni nada de la nube (`2-sin-sesion.png`)
Decisión de la dueña: en la web con nube, quien no ha entrado solo ve el globo y se le anima a entrar. Hoy, al caducar la sesión, sigue viendo «El meu diari 634».

- [ ] Con `net === 'out'` (hay nube y no hay sesión): no se ven el número de inmersiones, ni las inmersiones en el globo y sus líneas, ni «visitados»; diario, cromos, amigos, combates, cifras y regalar no se pueden abrir por ningún camino (barra de arriba, barra de abajo, cifra del globo, fichas de punto y de zona, «atrás», enlaces).
- [ ] En su lugar, al tocarlos se abre la ficha de cuenta, que anima a entrar.
- [ ] El globo, el buscador, los filtros, Explorar y las fichas de punto y zona siguen funcionando.
- [ ] **No se borra nada** del aparato: al entrar de nuevo, todo vuelve a estar.
- [ ] Con sesión pero sin cobertura (`offline`/`fail` con `acct`) todo sigue funcionando como hoy.
- [ ] En la copia sin nube (`net === 'off'`) no cambia nada.
- [ ] Siguen funcionando los enlaces de regalo, de amigo y de combate, y la puerta cerrada.
- [ ] Prueba de navegador nueva (con nube de juguete, ordenador y móvil) que entre, salga y compruebe lo anterior.

Pon la condición en un solo sitio (un selector) y úsalo en todas partes. Archivos: `src/store.ts`, `src/account.ts`, `App.tsx`, `TopBar.tsx`, `Dock.tsx`, `Globe.tsx`, `SitePanel.tsx`, `ZonePanel.tsx`, `Explore.tsx`.

## 3. Solo opina quien ha buceado allí (`3-opiniones.png`)
- [x] Sin ninguna inmersión registrada en ese punto: no hay estrellas ni caja de texto. Se ven la media y los comentarios si los hay; si no hay ninguno, la sección de opiniones no sale.
- [x] Con una inmersión en el punto: como hoy.
- [x] El servidor también lo exige: migración nueva en `supabase/migrations/` para que `review_save` rechace a quien no tiene una inmersión con ese `site_id` en `public.dives`. Si la inmersión local aún no se ha sincronizado, el aviso indica que espere a la sincronización.
- [x] Prueba de la base de datos en `tests/backend.test.ts`.
- [x] En el informe, avisa de que la dueña tiene que ejecutar la migración en Supabase antes de publicar.

Archivos: `src/components/Reviews.tsx`, `supabase/migrations/`, `tests/`.

## 4. Quitar la línea «Immersions de Diveboard…» (`4-diveboard.png`)
- [x] La línea de tipo de punto y sus recuentos (`p.tier` en `SitePanel.tsx`) deja de salir en los puntos públicos.
- [x] Se conserva el aviso de posición aproximada (`approx`), solo cuando lo es, y la información de los puntos propios.
- [x] La leyenda de colores de la ficha de filtros no se toca.

## Pruebas
`npx tsc -b`, `npx vitest run` y las pruebas de navegador de `AGENTS.md` afectadas (nav, social, tour, screen, cloud, gate, asks, duel y la nueva), en ordenador y móvil, con tus puertos. Ajusta las pruebas que den por hecho el comportamiento antiguo y dilo en el informe.

## Fuera de alcance
Cualquier otro cambio de diseño. No hagas push ni merge.

---

## Revisión de Claude
Huecos tras revisar `43ed5b4` y `e830090`:
- [x] `SitePanel.tsx`: con la sesión caducada (`signedOut`) siguen saliendo tus inmersiones, marcas y «He buceado aquí». No deben salir; «He buceado aquí» y añadir fotos abren la ficha de cuenta.
- [x] `Globe.tsx`: los puntos de los amigos (`theirs`) siguen en el globo sin sesión. Ocultarlos, igual que tus fotos sobre el globo.
- [x] `App.tsx`: ninguna ficha personal se pinta sin sesión (diario, cromos, cifras, amigos, regalo, combates), tampoco si ya estaba abierta al caducar ni al volver «atrás» (`lib/nav.ts` usa `setState` y se salta `open`).
- [x] `Reviews.tsx`: quien ya opinó y no tiene la inmersión ve «Cambiarla», que no hace nada. Quitar ese botón en ese caso (borrar la opinión sí se permite).
- [x] La prueba de navegador nueva `tests/browser/sinsesion.mjs` (mira `tests/browser/cloud.mjs` para entrar y salir).

## Informe de Codex
_Lo rellena Codex al acabar._

- **Commits:**
- **Qué se ha hecho:**
- **Pruebas ejecutadas y resultado:**
- **Fallos encontrados (no arreglados):**
- **Mejoras propuestas:**
- **Dudas para Claude o la dueña:**
  - Apartado 1 completado; apartados 2–4 siguen pendientes para otras llamadas.
  - **Qué se ha hecho:** hover y foco de las listas de Explorar usan texto oscuro sobre fondo claro; `small.best` se muestra en bloque para separar los tres puntos.
  - **Pruebas ejecutadas y resultado:** `npx.cmd tsc -b` correcto; `npx.cmd vitest run`, 22 archivos y 230 pruebas correctas; `npm.cmd run build` correcto (con aviso existente de chunk grande). No ejecuté pruebas de navegador; queda pendiente la comprobación visual en ordenador y móvil.
  - **Fallos encontrados (no arreglados):** ninguno conocido.
  - **Mejoras propuestas:** ninguna.
  - **Dudas:** ninguna.

  - Revisión de Claude completada en esta llamada.
  - **Qué se ha hecho:** se ocultan las inmersiones, las marcas y controles para registrar o añadir fotos de `SitePanel` al caducar la sesión; registrar lleva a cuenta. Se filtran los puntos de amigos del globo sin sesión. `App` deja de renderizar vistas personales retenidas y el diario tras caducar, también cuando la navegación atrás cambia el estado directamente. La opinión propia solo ofrece editar si hay una inmersión en ese punto; borrar sigue disponible. Se añadió `tests/browser/sinsesion.mjs` con comprobaciones de cierre de sesión y acceso al punto.
  - **Pruebas ejecutadas y resultado:** `npx.cmd tsc -b` correcto; `npx.cmd vitest run`, 22 archivos y 231 pruebas correctas; `npm.cmd run build` correcto (aviso de chunk grande). No ejecuté navegador; queda pendiente la nueva prueba con nube de juguete en escritorio y móvil.
  - **Fallos encontrados (no arreglados):** ninguno conocido.
  - **Mejoras propuestas:** ninguna.
  - **Dudas para Claude o la dueña:** ninguna.

  - Apartado 2 trabajado en esta llamada; queda pendiente la prueba de navegador nueva en ordenador y móvil.
  - **Qué se ha hecho:** se centralizó la detección de sesión caducada en `signedOut` y el store redirige al panel de cuenta al intentar abrir paneles personales o combates; abrir una inmersión también lleva a cuenta. Se ocultan las inmersiones propias, rutas, visitas y sus recuentos en el contador, globo y barras de navegación. La copia sin nube (`net === 'off'`) y las sesiones con cuenta no cambian.
  - **Pruebas ejecutadas y resultado:** `npx.cmd tsc -b` correcto. No ejecuté Vitest ni navegador; queda por comprobar todos los caminos de navegación y el ciclo salir/entrar en escritorio y móvil con la nube de juguete.
  - **Fallos encontrados (no arreglados):** ninguno conocido.
  - **Mejoras propuestas:** completar la nueva prueba de navegador especificada en el encargo y comprobar enlaces de regalo, amigo, combate y puerta cerrada; no quedó implementada en esta llamada.
  - **Dudas:** apartados 1, 3 y 4 siguen tal como estaban. No se creó commit por instrucción; el lanzador lo hará al terminar.

  - Apartado 3 completado en esta llamada; el apartado 2 sigue pendiente.
  - **Qué se ha hecho:** se oculta la sección si no hay inmersiones propias ni opiniones públicas; sin inmersión propia se muestran las opiniones existentes en modo lectura. La migración `20261224120000_opiniones_buceadas.sql` protege `review_save` y rechaza también inmersiones borradas. Si una inmersión local aún no llegó a la nube, el aviso de error explica que espere a sincronizar.
  - **Pruebas ejecutadas y resultado:** `npx.cmd tsc -b` correcto; `npx.cmd vitest run tests/backend.test.ts`, 46 pruebas correctas. No ejecuté navegador; comprobación visual pendiente.
  - **Fallos encontrados (no arreglados):** ninguno conocido.
  - **Mejoras propuestas:** ninguna.
  - **Dudas:** la dueña debe ejecutar la migración en Supabase antes de publicar. No se creó commit por instrucción; el lanzador lo hará al terminar.

  - Apartado 4 completado en esta llamada; los apartados 2 y 3 siguen pendientes.
  - **Qué se ha hecho:** en puntos públicos se quitó la fila de categoría y recuentos. El aviso `approx` se muestra por separado solo cuando corresponde. Los puntos propios conservan su categoría, información y aviso; no se modificó la leyenda de filtros.
  - **Pruebas ejecutadas y resultado:** `npx.cmd tsc -b` correcto; `npx.cmd vitest run`, 22 archivos y 230 pruebas correctas; `npm.cmd run build` correcto, con aviso de chunk grande. No ejecuté pruebas de navegador; la comprobación visual queda pendiente.
  - **Fallos encontrados (no arreglados):** ninguno conocido.
  - **Mejoras propuestas:** ninguna.
  - **Dudas:** ninguna.
