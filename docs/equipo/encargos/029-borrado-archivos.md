# 029 · Borrado de archivos en la nube que no se pierde (auditoría E03)

- **Origen:** Claude, desde la auditoría 011 (hallazgo E03 de `data/cache/auditoria-2026-12.md`, fuera de Git)
- **Para:** Codex
- **Rama:** `codex/029-borrado-archivos`
- **Estado:** en curso

## Qué hay que conseguir
Cuando se borra una inmersión con archivos, los archivos desaparecen de la nube aunque falle la red o se cierre la app a mitad.

## Contexto
- **E03:** un borrado puede quedar hecho en el diario y el archivo seguir en la nube. La cola de metadatos se confirma antes de retirar archivos. Los errores de Storage no se inspeccionan y los lanzados se silencian. Sin marcador durable no hay reintento tras un corte. Ver `src/lib/sync.ts:120,122` y `src/lib/cloud.ts:54`.
- Propuesta: guardar cada borrado de objeto como pendiente hasta recibir confirmación individual, y reflejar su estado en cuota y cuenta.
- **Depende de 028**: comparte `sync.ts`. Si 028 no está unido, Codex trabaja sobre su propia rama sin esperar.
- Mira `docs/equipo/MAPA.md` antes de explorar.

## Criterios de aceptación
- [ ] Si Storage falla al borrar un archivo, el archivo sigue marcado como pendiente y el siguiente intento lo borra. Prueba con Storage simulado que falla una vez.
- [ ] Si la app se cierra a mitad de un borrado, al volver se termina. Prueba que lo simule.
- [ ] La cuota y la cuenta no cuentan un archivo como liberado hasta su confirmación. Prueba.
- [ ] Los errores de Storage ya no se silencian: quedan en el registro y en el estado del diario. Prueba.
- [ ] `npx.cmd tsc -b` y `npx.cmd vitest run` pasan; `sync` y `backend` pasan solas, con `--testTimeout=90000 --hookTimeout=300000`.
- [ ] `cloud.mjs` termina en `TODO BIEN` en escritorio, en 4283 y 54429, con el borrado de cuenta.

## Modelo y esfuerzo
gpt-6.2-sol, medio: el cambio es acotado a un flujo, pero exige pruebas de corte.

## Casos límite a cubrir
Archivo único; varios archivos; fallo a la primera; sin red; corte a mitad; borrado de cuenta; sin sesión.

## Fuera de alcance
- La cola de fichas (E01 y E02): va en el encargo 028.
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
