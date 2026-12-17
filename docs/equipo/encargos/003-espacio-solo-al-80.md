# 003 · La sección de espacio solo sale cuando hace falta

- **Origen:** la dueña, repartido por Claude
- **Para:** Codex
- **Rama:** `codex/003-espacio-solo-al-80`
- **Estado:** pendiente

## Qué hay que conseguir
En la ficha de cuenta, «Espai al núvol» no sale mientras sobra sitio. A quien le queda poco, sí.

## Criterios de aceptación
- [ ] La sección (`SpaceBand`, `src/components/Account.tsx`) solo se muestra si lo usado llega al 80 % del tope o si `space.full` indica que algo ya no cabe.
- [ ] El aviso emergente de espacio lleno sigue como está; su botón «Espai al núvol» abre la cuenta y allí la sección se ve.
- [ ] La condición tiene una prueba unitaria.
- [ ] Ajusta las pruebas de navegador que den por hecho que la sección sale siempre (`git grep -n "tank\|space" tests/`).

## Fuera de alcance
Los topes y la base de datos.

---

## Informe de Codex
_Lo rellena Codex al acabar._
