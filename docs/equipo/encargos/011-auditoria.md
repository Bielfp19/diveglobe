# 011 · Auditoría profunda del código

- **Origen:** la dueña
- **Para:** Codex
- **Rama:** `codex/011-auditoria`
- **Estado:** pendiente

## Qué hay que conseguir
Un análisis profundo, **solo de lectura**, de todo el código (`src/`, `supabase/migrations/`, `tests/`, `scripts/`, `public/`, `.github/`): errores probables, vulnerabilidades, cosas que podrían estar mejor hechas y mejoras que propones. **No cambies código de la app ni hagas commits de código.**

El repositorio es público, así que **el informe completo NO va en git**: escríbelo en `data/cache/auditoria-2026-12.md` (carpeta ignorada por git). En el «Informe de Codex» de este archivo pon solo un resumen sin detalles explotables (cuántos hallazgos por gravedad y qué áreas), y di dónde está el archivo.

## Qué mirar (todo)
1. **Seguridad:** políticas RLS y funciones `security definer` de `supabase/migrations/` (¿alguien puede leer o escribir lo de otro?, ¿se pueden saltar las reglas de «solo opina quien tiene una inmersión», regalos, amistades, foto de perfil, límites de espacio?); XSS e inyección en todo lo que se pinta (nombres, cartas de regalo, comentarios, importaciones de archivos UDDF/Subsurface/CSV/ZIP/FIT); enlaces y fotos remotas (`remote.ts`: SSRF, tipos de archivo, tamaños); lo guardado en el navegador; claves o datos personales en el repo o en `public/`; cabeceras y dependencias (`npm audit`).
2. **Errores:** condiciones de carrera en la sincronización (`sync.ts`, `cloud.ts`, `db.ts`), pérdida de datos al fusionar o borrar, fechas y zonas horarias, importadores con archivos raros o enormes, memoria y rendimiento (globo con muchos puntos, fotos, trabajadores `eye.worker.ts`), accesibilidad y teclado, fallos sin conexión.
3. **Calidad:** código muerto o duplicado, archivos demasiado grandes (`i18n.ts`, `critters.ts`, `styles.css`), tipos flojos (`any`, `as`), pruebas que faltan para lo delicado, traducciones que faltan en algún idioma, scripts frágiles.
4. **Mejoras de producto** que veas, ordenadas por valor para quien bucea.

## Formato del informe (`data/cache/auditoria-2026-12.md`)
Tabla por hallazgo: `ID · gravedad (crítica/alta/media/baja) · tipo (seguridad/error/calidad/mejora) · archivo:línea · qué pasa · cómo reproducirlo o por qué es un riesgo · arreglo propuesto · esfuerzo (S/M/L) · modelo de Codex sugerido para arreglarlo`. Primero un resumen de 10 líneas con lo más urgente. **Comprueba cada hallazgo contra el código antes de apuntarlo** (nada de suposiciones: si no estás seguro, márcalo «por confirmar»). Si puedes reproducir un fallo con una prueba, escríbela en `data/cache/auditoria-pruebas/` (no en `tests/`).

## Criterios de aceptación
- [ ] Informe completo en `data/cache/auditoria-2026-12.md`, con al menos las cuatro áreas cubiertas y cada hallazgo con archivo y línea reales.
- [ ] `npm audit --omit=dev` ejecutado y su resultado resumido.
- [ ] Resumen sin detalles explotables en el informe de este encargo; `git status` no muestra el informe completo como cambio a subir.

## Modelo y esfuerzo
gpt-6.2-sol (lo pide la dueña), esfuerzo alto: es una revisión extensa. Va en un segundo worktree (`../DiveGlobe-codex2`), en paralelo a los demás encargos. Puertos propios si necesitas navegador: 4391, 4383, 54529.

## Pruebas
`npx tsc -b` y `npx vitest run` solo como línea base (anota qué falla ya antes de tocar nada).

## Fuera de alcance
Publicar, aplicar migraciones en Supabase, tocar `main`, `overpass-api.de`. Lo que no esté en este encargo.

---

## Informe de Codex
_Lo rellena quien hace el encargo al acabar._

- **Commits:**
- **Qué se ha hecho:**
- **Pruebas ejecutadas y resultado:**
- **Fallos encontrados (no arreglados):**
- **Mejoras propuestas:**
- **Dudas para Claude o la dueña:**
