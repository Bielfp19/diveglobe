# 014 · Comentarios de los usuarios, para analizar con IA (fila 12)

- **Origen:** la dueña (fila 12)
- **Para:** Codex
- **Rama:** `codex/014-comentarios`
- **Estado:** hecho

## Qué hay que conseguir
Que quien usa DiveGlobe pueda **mandar un comentario** (error, idea o duda) con **mensaje y capturas de pantalla**, que se guarde en Supabase, y que la dueña pueda **leerlos, clasificarlos con IA** (¿error o mejora? ¿cuán grave? ¿a qué pantalla se refiere?) y enterarse.

## Diseño cerrado (buenas prácticas de UX de feedback)
- **Dónde:** botón «Comentarios» discreto en la ficha «Sobre/Cuenta» (`AboutPanel.tsx`) y en el menú de la barra de arriba si hay sitio; en móvil, en la ficha de Cuenta. Nunca tapa el globo. Solo con nube y sesión (sin cuenta no hay dónde guardarlo: se muestra deshabilitado con el motivo).
- **Formulario** (ficha o diálogo, accesible, con teclado): tipo en tres botones grandes (Algo falla · Una idea · Otra cosa), mensaje (obligatorio, 10–2000 car., contador), hasta **3 capturas** (selector de imagen y pegado; se reducen en el navegador a ≤1280 px y JPEG ~0,8, ≤400 KB cada una), casilla marcada por defecto «Incluir datos técnicos» (pantalla abierta, idioma, versión de la web, tamaño de ventana, aparato/navegador resumidos: nada de diario, nombres ni ubicación) con vista previa de lo que se enviará. Confirmación clara al enviar («Gracias, lo leeremos») y errores recuperables que no pierden el texto. Límite: 5 envíos por hora por cuenta (comprobado en el servidor).
- **Servidor:** migración nueva `supabase/migrations/2026122712xxxx_feedback.sql` (fecha posterior a `20261226120000`; **no la apliques**): tabla `feedback` (`id`, `user_id`, `kind`, `message`, `ctx jsonb`, `status` por defecto `new`, `triage jsonb` nulo, `created_at`) y tabla o columna de capturas (guarda las imágenes en una tabla `feedback_shots` con `bytea`/base64 y límite de tamaño, o en un bucket de Storage si el proyecto ya usa uno: elige lo que ya haya y dilo). RLS: cada persona solo **inserta** y **lee las suyas**; nadie más lee. Función RPC `feedback_send` con comprobación de tamaños y de la tasa. El borrado de cuenta borra sus comentarios (mira cómo lo hacen las demás tablas).
- **Análisis con IA y aviso (sin que la web llame a ninguna IA):** `scripts/equipo/feedback.mjs`, que se ejecuta a mano con una clave de servicio **leída de una variable de entorno** (`SUPABASE_URL`, `SUPABASE_SERVICE_KEY`; nunca en el repo) y: lista los comentarios `new`, descarga las capturas a `data/cache/feedback/<id>/`, y escribe `data/cache/feedback/pendientes.md` con un bloque por comentario (texto, contexto, rutas de las capturas) listo para que Claude lo clasifique (error/mejora, gravedad, pantalla, duplicado de otro) y proponga la fila del documento de errores; con `--marcar <id> <json>` guarda ese `triage` y pone el estado en `triaged`. Documenta el flujo en `docs/equipo/COMENTARIOS.md`. La dueña se entera porque Claude le pasa el resumen cuando ella le dice «hay comentarios».
- **Privacidad:** texto en el formulario que diga qué se guarda y quién lo lee; nada de datos personales en `ctx`. Actualiza `public/privacitat.html` (ca/es/en) con un párrafo.

## Criterios de aceptación
- [x] En la nube de juguete (`tests/backend/server.ts`; amplíalo para `feedback_send` y la tabla) se envía un comentario con 2 capturas, aparece guardado, otra cuenta no puede leerlo, y la tasa de 5/hora se aplica.
- [x] Pruebas unitarias del reductor de imágenes (tamaño y límites) y del recorte de `ctx`; backend: RLS y borrado de cuenta.
- [x] Prueba de navegador `tests/browser/feedback.mjs`: abrir, validar mensaje corto, adjuntar, enviar, ver confirmación, en móvil y escritorio, ca/es/en.
- [x] `feedback.mjs` (script) funciona contra el servidor de juguete en una prueba (ejecución real, resultado pegado).
- [x] Textos solo en `i18n.ts`, tres idiomas.

## Modelo y esfuerzo
gpt-6.2-sol, medio: base de datos, seguridad y pantalla.

## Pruebas
`npx tsc -b`; `npx vitest run`; backend solo con `--testTimeout=90000 --hookTimeout=300000`; build con nube de juguete (`data/cache/codex-nube-dist`, 4283, servidor 54429) y `feedback.mjs`, `gate.mjs`, `cloud.mjs`, también `MOBILE=1`.

## Casos límite a cubrir
Sin sesión, sin conexión al enviar (el texto no se pierde), imagen enorme o que no es imagen, mensaje con HTML (se muestra tal cual, nunca se interpreta), cuenta borrada.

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

### Ronda del 2026-12-18

- **Entrega.** La rama contiene el formulario en Sobre, Cuenta y la barra de escritorio, con textos en ca/es/en. Admite selector y pegado, reduce las capturas a JPEG, permite revisar y excluir el contexto técnico, y conserva el borrador al fallar el envío. El acceso deshabilitado explica el motivo. Se actualizó el aviso de privacidad en los tres idiomas.
- **Datos y revisión.** `feedback_send` guarda el mensaje y los JPEG en `feedback_shots` en la misma transacción, valida contexto y tamaños, y aplica cinco envíos por hora por cuenta. Las pruebas ejercitan la lectura del propietario, el rechazo a otra cuenta, la inserción mediante la RPC, la tasa y el borrado en cascada. El script de revisión descarga los JPEG, escribe el informe local y guarda la clasificación. El flujo está en `docs/equipo/COMENTARIOS.md`.
- **Tipos y unitarias.** `npx tsc -b` salió con código 0. `npx vitest run`: `Test Files 27 passed (27)`, `Tests 260 passed (260)`. Con `--testTimeout=90000 --hookTimeout=300000`, `tests/sync.test.ts` pasó 11/11 y `tests/backend.test.ts` pasó 51/51, ejecutadas por separado.
- **Compilación.** Vite generó `data/cache/codex-nube-dist` y el service worker. Se sirvió en 4283, con el servidor de juguete en 54429. Vite avisó del tamaño de los paquetes y del tiempo de los complementos. El servidor avisó de que faltaba `data/cache/site_meta.sql` y arrancó.
- **Navegador, comentarios.** `feedback.mjs` terminó en `TODO BIEN` en escritorio y con `MOBILE=1`. En cada tamaño comprobó el acceso deshabilitado sin sesión y, en ca/es/en, la validación del mensaje corto, el rechazo a un archivo inválido, dos JPEG por selector y pegado, la conservación del texto sin conexión y la confirmación. Se corrigió el recorrido de prueba móvil tras dos esperas agotadas. La prueba cambia el idioma desde Sobre y vuelve a Cuenta pasando por el Diario.
- **Navegador, acceso.** `gate.mjs` terminó en `TODO BIEN` en ambas invocaciones, normal y con `MOBILE=1`. El propio script cubre los dos tamaños en cada invocación.
- **Navegador, nube.** `cloud.mjs` terminó en `TODO BIEN` en escritorio y con `MOBILE=1`, con código 0 en ambos tamaños. En el recorrido de borrado de cuenta la consola mostró `points fa: AbortError` y `sync fa: no-profile`. Pasaron las comprobaciones de salida de sesión y diario vacío.
- **Revisión local ejecutada.** `node scripts/equipo/feedback.mjs` mostró `3 pendientes en data/cache/feedback/pendientes.md`. El informe contenía el mensaje HTML como texto literal y se comprobaron los dos JPEG descargados. `--marcar` imprimió `Clasificado`, la API devolvió `triaged` con el JSON guardado, y la ejecución siguiente mostró `2 pendientes en data/cache/feedback/pendientes.md` y excluyó el comentario marcado. La primera invocación del envoltorio de prueba de `--marcar` perdió las comillas en PowerShell. Se repitió pasando el envoltorio a Node por entrada estándar.
- **Permisos de revisión.** Una transacción adicional de PGlite ejecutada con `SET LOCAL ROLE service_role` imprimió `OK service_role: lectura de comentario y captura y guardado de triage en PGlite`.
- **Pendiente de integración.** La migración se ejercitó en PGlite. Queda la comprobación en la copia privada con Supabase cuando se autorice. Commit a cargo del lanzador.
