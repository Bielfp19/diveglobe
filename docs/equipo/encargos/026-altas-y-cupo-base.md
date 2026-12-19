# 026 · Altas con regalo y cupo protegidos en la base (auditoría S01 y S03)

- **Origen:** Claude, desde la auditoría 011 (hallazgos S01 y S03 de `data/cache/auditoria-2026-12.md`, fuera de Git)
- **Para:** Codex
- **Rama:** `codex/026-altas-y-cupo-base`
- **Estado:** en curso

## Qué hay que conseguir
Nadie puede crear un perfil con regalo saltándose la admisión, ni reservar más espacio del que le toca aunque suba varios archivos a la vez.

## Contexto
- **S01:** el alta con regalo se valida solo en la función `puerta_regalo`; la política de perfiles deja escribir al titular. Ver `supabase/migrations/20261223120000_puerta_regalo.sql:33` y `supabase/migrations/20261214120000_tablas.sql:161,174`.
- **S03:** la reserva de cupo evalúa la cifra antes de escribir, y la autorización de Storage se centra en el objeto reservado. Ver `supabase/migrations/20261218130000_cupo_pendiente.sql:17,29` y `supabase/migrations/20261216120000_espacio.sql:55,65,74`.
- Migración nueva con fecha posterior a `20261227121000` y **distinta de `20261228120000`** (esa es de la rama 022, no se mezcla). Usa `20261229120000` o posterior.
- **No se aplica** a Supabase: la dueña decide y la aplica Claude tras validarla.
- Mira `docs/equipo/MAPA.md` antes de explorar.

## Criterios de aceptación
- [ ] Una cuenta sin admisión no puede crear un perfil con regalo, ni llamando a la función ni escribiendo la tabla. Prueba en `tests/backend.test.ts` sobre PGlite.
- [ ] Dos reservas concurrentes que juntas superan el cupo: solo una se concede. Prueba de concurrencia.
- [ ] Storage solo acepta la subida dentro de una reserva vigente, con su tamaño y su propietario; una reserva caducada no permite subir. Prueba.
- [ ] Una reserva que no llega a subirse se libera y devuelve el cupo. Prueba.
- [ ] `npx.cmd tsc -b` y `npx.cmd vitest run` pasan; `sync` y `backend` pasan solas, con `--testTimeout=90000 --hookTimeout=300000`.
- [ ] `cloud.mjs` y `gate.mjs` terminan en `TODO BIEN` en escritorio, en 4283 y 54429.
- [ ] El informe nombra la migración nueva y dice qué hay que aplicar y en qué orden.

## Modelo y esfuerzo
gpt-6.2-sol, alto: permisos de base de datos, concurrencia y Storage a la vez.

## Casos límite a cubrir
Cuenta sin admisión, con admisión, con regalo ya reclamado; cupo justo en el límite; reserva caducada; subida que falla a mitad.

## Fuera de alcance
- Aplicar la migración en Supabase, publicar, tocar `main`.
- La rama 022 (administración) y sus migraciones.
- S02 (credencial en las URL multimedia): va en el encargo 027.

---

## Informe de Codex
_Lo rellena quien hace el encargo al acabar._

- **Commits:**
- **Qué se ha hecho:**
- **Pruebas ejecutadas y resultado:**
- **Fallos encontrados (no arreglados):** pasos, qué pasa, qué debería pasar, archivo y línea.
- **Mejoras propuestas:**
- **Dudas para Claude o la dueña:**
