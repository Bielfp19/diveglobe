# 007 · El lastre en la inmersión (fila 13, primera parte)

- **Origen:** la dueña (documento de errores, fila 13); plan aprobado el 2026-12-18
- **Para:** Codex
- **Rama:** `codex/007-lastre`
- **Estado:** pendiente

## Qué hay que conseguir
El lastre (kg) es un dato básico de la inmersión. El apartado «Avanzado» es la segunda parte y **no** entra aquí.

## Criterios de aceptación
- [ ] `Dive` tiene `extra?: { weight?: number }` (kg), pensado para crecer con la segunda parte.
- [ ] Campo «Lastre (kg)» junto a profundidad, duración y agua en `DiveForm.tsx` (con coma o punto, de 0 a 40), y se ve en la ficha (`DivePanel.tsx`) solo si está puesto. Móvil y ordenador, los tres idiomas.
- [ ] Al importar se rellena si el archivo lo trae (UDDF `leadquantity`, Subsurface `weightsystem`, columna de CSV). No se inventa: sin dato, vacío. Prueba con un ejemplo de cada formato.
- [ ] Se guarda y sincroniza: migración `supabase/migrations/20261226120000_extra_inmersion.sql` con `dives.extra jsonb` (objeto, tamaño limitado), y las funciones que suben y bajan el diario propio lo incluyen. Los amigos **no** lo reciben. Prueba en `tests/backend.test.ts`.
- [ ] Una app antigua que sube una inmersión sin `extra` no borra el que ya había.

## Fuera de alcance
Aplicar la migración en Supabase y publicar.

## Pruebas
`npx tsc -b`, `npx vitest run`.

---

## Informe de Codex
_Lo rellena Codex al acabar._
