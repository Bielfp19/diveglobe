# 021 · Solicitar la incorporación de un animal (fila 22)

- **Origen:** la dueña, desde «Errores y mejoras» (ficha escrita por Codex desde el panel)
- **Para:** Codex
- **Rama:** `codex/021-solicitar-animal-ausente`
- **Estado:** pendiente
- **Capturas:** hay en el documento, en la fila 22

## Qué hay que conseguir
Desde el detector, quien no encuentre un animal puede solicitar que se añada y la petición llega a la cola de revisión existente.

## Lo que pide la dueña, con sus palabras
- **22 · Detector animales:** El sistema no encuentra que animal es → Se debe poder solicitar que se añada un animal. Esa peticion pasara a revision de alguna manera y asi podremos ir apmpliando la base de datos de animales

## Contexto
En src/components/Who.tsx, Who muestra los resultados y la búsqueda por nombre; hinted usa searchSpecies y el estado whoElse aparece cuando no hay coincidencias. src/components/Feedback.tsx envía comentarios mediante feedback_send; docs/equipo/COMENTARIOS.md describe su revisión y supabase/migrations/20261227121000_feedback.sql limita el envío a cuentas autenticadas. Los textos van en src/i18n.ts en catalán, castellano e inglés. La captura de la fila no está disponible.

## Criterios de aceptación
- [ ] En el detector, tanto si no hay resultados como si los hay, aparece una acción para solicitar un animal ausente; se puede usar sin seleccionar un resultado.
- [ ] Con nube y sesión, la acción abre un formulario de comentario preconfigurado como mejora, con una indicación identificable de que se solicita un animal. La persona puede escribir el nombre o la descripción antes de enviar.
- [ ] Al enviar una petición válida, aparece la confirmación existente y la petición queda en la cola de comentarios pendientes, identificable como solicitud de animal para su revisión mediante el procedimiento documentado.
- [ ] Sin sesión o sin nube, la acción explica qué falta para enviar la solicitud y no afirma que se haya enviado.
- [ ] Si falla el envío o no hay conexión, se muestra el error y se conserva el texto para reintentar; el límite de envíos y las validaciones existentes siguen aplicándose.
- [ ] La acción, las indicaciones y los mensajes nuevos están traducidos en los tres idiomas y se pueden utilizar en móvil y escritorio.
- [ ] La petición no añade automáticamente una especie ni envía la foto o el vídeo del detector sin una selección explícita de la persona.

## Modelo y esfuerzo
gpt-6.1-terra, alto: La tarea integra el detector con un formulario y una cola de revisión existentes; no necesita cambiar la base de datos ni sus permisos.

## Pruebas
Ejecutar `npx tsc -b`, `npx vitest run` y `npm run build`; deben terminar sin errores. Añadir pruebas que cubran apertura desde el detector, petición identificable, confirmación, fallo y ausencia de sesión o nube. Con la nube de juguete, arrancar `node tests/backend/server.ts 54429 data/cache/codex-cuentas-test`; construir con `VITE_SUPABASE_URL=http://localhost:54429 VITE_SUPABASE_KEY=x npx vite build --outDir data/cache/codex-nube-dist --emptyOutDir` y servir con `npx vite preview --outDir data/cache/codex-nube-dist --port 4283 --bypass-lock`. Ejecutar `URL=http://localhost:4283/diveglobe/ node tests/browser/asks.mjs` y la prueba de navegador nueva, en escritorio y con `MOBILE=1`; deben acabar en `TODO BIEN`. Comprobar la petición pendiente mediante el procedimiento de docs/equipo/COMENTARIOS.md usando la clave de prueba fuera del repositorio. Los comandos con variables en línea son los de AGENTS.md; adaptar su asignación a PowerShell si se usa esa consola.

## Casos límite a cubrir
Cubrir búsqueda vacía y sin resultados, nombre corto o descripción válida, error de red, límite de envíos, sesión ausente, copia sin nube, tres idiomas, móvil y escritorio. No adjuntar automáticamente contenido multimedia ni contexto privado de la inmersión.

## Fuera de alcance
Modificar el modelo de reconocimiento, añadir especies al catálogo o automatizar la aprobación y la ampliación de la base de animales.

---

## Informe de Codex
_Lo rellena quien hace el encargo al acabar._

- **Commits:**
- **Qué se ha hecho:**
- **Pruebas ejecutadas y resultado:**
- **Fallos encontrados (no arreglados):**
- **Mejoras propuestas:**
- **Dudas para Claude o la dueña:**
