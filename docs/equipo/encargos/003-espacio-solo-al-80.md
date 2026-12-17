# 003 · La sección de espacio solo sale cuando hace falta

- **Origen:** la dueña, repartido por Claude
- **Para:** Codex
- **Rama:** `codex/003-espacio-solo-al-80`
- **Estado:** hecho

## Qué hay que conseguir
En la ficha de cuenta, «Espai al núvol» no sale mientras sobra sitio. A quien le queda poco, sí.

## Criterios de aceptación
- [x] La sección (`SpaceBand`, `src/components/Account.tsx`) solo se muestra si lo usado llega al 80 % del tope o si `space.full` indica que algo ya no cabe.
- [x] El aviso emergente de espacio lleno sigue como estaba; su botón «Espai al núvol» abre la cuenta y allí la sección se ve.
- [x] La condición tiene una prueba unitaria.
- [x] Ajustadas las pruebas de navegador que daban por hecho que la sección sale siempre.

## Fuera de alcance
Los topes y la base de datos.

---

## Informe de Codex

- **Commit:** no creado por indicación de la dueña; lo creará el lanzador al terminar.
- **Hecho:** la ficha solo monta `SpaceBand` a partir del 80 % inclusive o cuando `full` es `clips`/`all`. Se conserva el aviso emergente; en estado lleno su botón abre la cuenta y la condición deja ver el espacio. `keep.mjs` ahora admite que el medidor esté oculto cuando hay espacio suficiente.
- **Pruebas:** `npx.cmd vitest run` (23 archivos, 234 pruebas), `npx.cmd tsc -b`, `npm.cmd run build` y `git diff --check`: todo pasa. La compilación conserva el aviso de Vite sobre un bloque JavaScript mayor de 1500 kB.
- **Prueba de navegador pendiente:** no se ejecutó `tests/browser/keep.mjs`; necesita las variables `G` y `P` con enlaces públicos de Google Fotos y GoPro. El recorrido `FULL` sigue comprobando aviso y apertura de la sección.
- **Fallos encontrados:** ninguno en las comprobaciones ejecutadas.
- **Mejoras propuestas:** ninguna.
- **Dudas:** ninguna.
