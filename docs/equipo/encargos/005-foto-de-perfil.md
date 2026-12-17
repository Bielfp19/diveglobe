# 005 · Foto de perfil

- **Origen:** la dueña (documento de errores, fila 8), repartido por Claude
- **Para:** Codex
- **Rama:** `codex/005-foto-de-perfil`
- **Estado:** hecho

## Qué hay que conseguir
Cada persona puede poner una foto de perfil que ven los demás.

## Criterios de aceptación
- [x] En la ficha de cuenta: poner, cambiar y quitar la foto. Sin foto, se sigue viendo el buceador con su máscara (`Pal`).
- [x] La foto se recorta a cuadrado y se reduce en el navegador (JPEG de 256 px, menos de 60 kB) antes de salir del aparato; se guarda en `profiles` como data URL.
- [x] La ven quienes ya ven tu nombre y color: amigos, solicitudes, buscador, combates, opiniones y clasificaciones. Nadie sin sesión.
- [x] Migración nueva con la columna, su límite y las funciones que devuelven perfiles; el servidor de juguete la aplica; prueba en `tests/backend.test.ts`.
- [x] Borrar la cuenta borra la foto. Los textos nuevos, en los tres idiomas, y la política de privacidad (`public/privacitat.html`) lo menciona.

## Fuera de alcance
Aplicar la migración en Supabase y publicar: lo hace Claude cuando la dueña lo diga.

---

## Informe de Codex

- **Commits:** ninguno, por instrucción de la dueña; los crea el lanzador.
- **Hecho:** añadida la edición de foto de perfil en Cuenta y el recorte central a JPEG cuadrado de 256 px, inferior a 60 kB. La foto queda en `profiles`; se entrega en las respuestas autenticadas para amigos, solicitudes, buscador, combates, opiniones y clasificaciones. Se mantiene la máscara si no hay foto; al borrar la cuenta, la fila de perfil y la foto desaparecen en cascada. Actualizados los tres idiomas y la política de privacidad.
- **Pruebas:** `npx.cmd tsc -b` pasa; `npx.cmd vitest run tests/backend.test.ts` pasa (47 pruebas), con cobertura de búsqueda, amigos, combates, opiniones, rechazo sin sesión, datos inválidos y borrado en cascada; `npm.cmd run build` pasa. Vite muestra el aviso existente de paquetes grandes (>1,5 MB). `git diff --check` pasa.
- **Fallos encontrados:** ninguno pendiente.
- **Mejoras propuestas:** hacer una ronda visual en navegador con dos cuentas; quedó apuntada en «Para probar» del tablero.
- **Dudas y límites:** la migración `20261225120000_foto_perfil.sql` está lista y el servidor de juguete la aplica, pero no se ha aplicado en Supabase, según el alcance del encargo.

## Revisión de Claude
- La migración pasa a `20261225120000`: el número `20261224120000` ya lo usa `opiniones_buceadas`, aplicada en producción.
