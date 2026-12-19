# 028 · Descarga de cambios y cola sin pérdidas (auditoría E01 y E02)

- **Origen:** Claude, desde la auditoría 011 (hallazgos E01 y E02 de `data/cache/auditoria-2026-12.md`, fuera de Git)
- **Para:** Codex
- **Rama:** `codex/028-sincronizacion-cola`
- **Estado:** en curso

## Qué hay que conseguir
Bajar cambios de la nube no pisa una ficha editada en ese momento, y ninguna ficha rechazada desaparece de la cola sin que el diario lo diga.

## Contexto
- **E01:** al aplicar cambios remotos se usa una copia de la cola tomada antes de las escrituras locales. Si se edita una ficha entre esa lectura y el `putAll`, la descarga reemplaza los datos y la cola conserva una marca equivocada. Ver `src/lib/sync.ts:52,55` y `src/lib/db.ts:44`.
- **E02:** las fichas omitidas o rechazadas salen de la cola sin estado visible. Ver `src/lib/sync.ts:39,45,47` y `src/account.ts:30`. El caso de fecha inexistente ya está demostrado en `auditoria-pruebas/fechas.test.ts`, en la carpeta de datos de la auditoría.
- Propuesta: comprobar la cola dentro de la misma transacción que escribe la ficha; mantener las rechazadas en estado reparable, con motivo visible; reservar «al día» para envíos confirmados.
- **Va después de 027, no antes**: `sync.ts` y `db.ts` no se tocan en otros encargos a la vez.
- Mira `docs/equipo/MAPA.md` antes de explorar.

## Criterios de aceptación
- [ ] Una ficha editada mientras llega una descarga conserva la edición local y su marca en la cola. Prueba determinista que intercale los dos eventos.
- [ ] Una ficha rechazada queda en estado «reparable» con su motivo, visible en el diario. Prueba.
- [ ] «Al día» solo aparece tras un envío confirmado. Prueba.
- [ ] Una fecha inexistente se rechaza antes de guardar y se muestra al revisar.
- [ ] `npx.cmd tsc -b` y `npx.cmd vitest run` pasan; `sync` (11/11 antes) y `backend` pasan solas, con `--testTimeout=90000 --hookTimeout=300000`.
- [ ] `sync.mjs` o el recorrido de sincronización que exista en `tests/browser/` termina en `TODO BIEN`; si no hay ninguno, el informe lo dice.

## Modelo y esfuerzo
gpt-6.2-sol, alto: concurrencia entre IndexedDB, la cola y la red; el error es fácil de reintroducir.

## Casos límite a cubrir
Descarga sin cambios locales; con una ficha editada; con una ficha rechazada; con dos fichas de la misma inmersión; sin red a mitad; con sesión y sin sesión.

## Fuera de alcance
- E03 (borrado de archivos en la nube): va en el encargo 029.
- Cambiar el formato de la cola en la nube.
- Publicar, tocar `main`, aplicar migraciones.

---

## Informe de Codex
_Lo rellena quien hace el encargo al acabar._

- **Commits:**
- **Qué se ha hecho:**
- **Pruebas ejecutadas y resultado:**
- **Fallos encontrados (no arreglados):** pasos, qué pasa, qué debería pasar, archivo y línea.
- **Mejoras propuestas:**
- **Dudas para Claude o la dueña:**
