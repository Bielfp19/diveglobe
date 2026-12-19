# 027 · Credencial fuera de las direcciones multimedia (auditoría S02)

- **Origen:** Claude, desde la auditoría 011 (hallazgo S02 de `data/cache/auditoria-2026-12.md`, fuera de Git)
- **Para:** Codex
- **Rama:** `codex/027-credencial-multimedia`
- **Estado:** en curso

## Qué hay que conseguir
Las fotos y vídeos se piden sin que la credencial general de sesión viaje en la dirección, y los registros no guardan credenciales.

## Contexto
- **S02:** la dirección que consume el visor incluye una credencial general de sesión. Ver `src/lib/remote.ts:20` y `supabase/functions/nube/core.ts:110`.
- Las URL de petición y los metadatos de diagnóstico pueden conservar ese valor. Hay que revisar qué se registra.
- Propuesta del hallazgo: autorización efímera limitada al recurso para las etiquetas multimedia; cabeceras para los clientes que las admitan; redacción sistemática en registros.
- Mira `docs/equipo/MAPA.md` antes de explorar.

## Criterios de aceptación
- [ ] Ninguna URL de foto o vídeo generada por la app contiene la credencial general de sesión. Prueba unitaria sobre la función que construye la URL.
- [ ] Una autorización de recurso caduca y no sirve para otro recurso. Prueba en `tests/backend.test.ts`.
- [ ] Los registros y los metadatos de diagnóstico no contienen la credencial. Prueba que lo compruebe.
- [ ] Las fotos y vídeos siguen viéndose en el diario y en la película. `films.mjs` y `tour.mjs` en `TODO BIEN` en escritorio, en 4291.
- [ ] `npx.cmd tsc -b` y `npx.cmd vitest run` pasan; `sync` y `backend` pasan solas, con `--testTimeout=90000 --hookTimeout=300000`.
- [ ] El informe dice qué comprobar en la configuración desplegada, porque no se puede probar desde aquí.

## Modelo y esfuerzo
gpt-6.2-sol, medio: el cambio es acotado, pero toca seguridad y dos capas.

## Casos límite a cubrir
Foto y vídeo; recurso ajeno; autorización caducada; sin sesión; con sesión; móvil y escritorio.

## Fuera de alcance
- Cambiar la configuración del alojamiento o de Supabase.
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
