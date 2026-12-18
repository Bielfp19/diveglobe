# 007 · El lastre en la inmersión (fila 13, primera parte)

- **Origen:** la dueña (documento de errores, fila 13); plan aprobado el 2026-12-18
- **Para:** Codex
- **Rama:** `codex/007-lastre`
- **Estado:** hecho

## Qué hay que conseguir
El lastre (kg) es un dato básico de la inmersión. El apartado «Avanzado» es la segunda parte y **no** entra aquí.

## Criterios de aceptación
- [x] `Dive` tiene `extra?: { weight?: number }` (kg), pensado para crecer con la segunda parte.
- [x] Campo «Lastre (kg)» junto a profundidad, duración y agua en `DiveForm.tsx` (con coma o punto, de 0 a 40), y se ve en la ficha (`DivePanel.tsx`) solo si está puesto. Móvil y ordenador, los tres idiomas.
- [x] Al importar se rellena si el archivo lo trae (UDDF `leadquantity`, Subsurface `weightsystem`, columna de CSV). No se inventa: sin dato, vacío. Prueba con un ejemplo de cada formato.
- [x] Se guarda y sincroniza: migración `supabase/migrations/20261226120000_extra_inmersion.sql` con `dives.extra jsonb` (objeto, tamaño limitado), y las funciones que suben y bajan el diario propio lo incluyen. Los amigos **no** lo reciben. Prueba en `tests/backend.test.ts`.
- [x] Una app antigua que sube una inmersión sin `extra` no borra el que ya había.

## Fuera de alcance
Aplicar la migración en Supabase y publicar.

## Pruebas
`npx tsc -b`, `npx vitest run`.

## Apartado 2 · Revisión de Claude
- [x] Borrar el lastre no llega al servidor: la app manda `extra` sin definir y el `coalesce` conserva el anterior. La app nueva debe mandar siempre `extra` (`{}` si no hay nada) en `diveRow`; una app antigua, que no lo manda, sigue sin borrar. Prueba en `tests/backend.test.ts`: poner, quitar, sincronizar y que no vuelva. Comprueba que un `extra` vacío no deja ruido en la app.
- [x] En UDDF el lastre va en `informationbeforedive` o `informationafterdive` > `equipmentused` > `leadquantity` (en kg), no suelto en `informationafterdive`. Lee esas rutas (y deja la actual como respaldo) y que la prueba use la estructura real del formato.

---

## Informe de Codex

_Lo rellena Codex al acabar._

- **Commits:** ninguno; el lanzador hará el commit al terminar.
- **Hecho:** añadí `extra.weight` en kg, el campo del formulario y la ficha en catalán, castellano e inglés; importación desde UDDF, Subsurface (suma los sistemas de lastre) y CSV; serialización local/nube y migración SQL con límite de tamaño. Una subida sin `extra` conserva el valor previo. Los diarios de amigos siguen usando la selección explícita de campos y no reciben `extra`.
- **Pruebas:** `npx.cmd tsc -b` pasó; `npx.cmd vitest run` pasó (25 archivos, 243 pruebas); `npm.cmd run build` pasó; `git diff --check` pasó. Las pruebas nuevas cubren valores presentes y ausentes en los tres formatos, sincronización, límite del JSON y cliente antiguo. La primera ronda completa detectó que un fixture añadía un diario y alteraba otros tests; corregí el fixture para reutilizar uno existente y repetí con todo en verde.
- **Fallos encontrados:** ninguno pendiente. La compilación avisa de un chunk mayor de 1.5 MB.
- **Mejoras propuestas:** revisión visual en móvil y escritorio pendiente en la ronda de prueba del tablero.
- **Dudas:** la migración está escrita, no aplicada en Supabase (fuera de alcance).

### Informe de Codex · Apartado 2

- **Commits:** ninguno; el lanzador hará el commit al terminar.
- **Hecho:** `diveRow` manda siempre `extra`, usando `{}` cuando no quedan datos, para que el servidor procese el borrado. La ficha solo presenta el lastre si `extra.weight` está puesto; un objeto vacío no añade contenido visible. UDDF lee `equipmentused/leadquantity` desde `informationbeforedive` y `informationafterdive`, y conserva como respaldo el `leadquantity` suelto.
- **Pruebas:** añadí casos para poner, quitar y volver a descargar el lastre, comprobar `{}` en la fila enviada, mantener intacto el valor enviado por una app antigua sin `extra`, y leer la estructura UDDF anidada y la forma antigua. `git diff --check` pasa. La primera ejecución dirigida dio 68/69 (solo falló el test de app antigua por reutilizar el id del test nuevo); aislé el id. La siguiente ejecución dio 63/69: las dos pruebas de lastre pasaron, pero un registro que quedaba en el backend de pruebas afectó seis pruebas posteriores. Añadí limpieza explícita de ese registro. No pude verificar esa limpieza: Vitest y también `node.exe --version` quedaron colgados antes de producir salida, así que los interrumpí.
- **Fallos encontrados:** queda pendiente repetir las pruebas tras la limpieza del registro de prueba; las seis fallidas en la segunda ejecución fueron afectadas por el registro adicional compartido, con un timeout y discrepancias posteriores de recuentos/estado. No hay un fallo de producto confirmado.
- **Mejoras propuestas:** sigue pendiente la revisión visual en móvil y escritorio anotada en el tablero.
- **Dudas:** ninguna nueva; la migración sigue sin aplicarse en Supabase.
