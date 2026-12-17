# 005 · Foto de perfil

- **Origen:** la dueña (documento de errores, fila 8), repartido por Claude
- **Para:** Codex
- **Rama:** `codex/005-foto-de-perfil`
- **Estado:** pendiente

## Qué hay que conseguir
Cada persona puede poner una foto de perfil que ven los demás.

## Criterios de aceptación
- [ ] En la ficha de cuenta: poner, cambiar y quitar la foto. Sin foto, se sigue viendo el buceador con su máscara (`Pal`).
- [ ] La foto se recorta a cuadrado y se reduce en el navegador (JPEG de 256 px, menos de 60 kB) antes de salir del aparato; se guarda en `profiles` como data URL, como la foto del regalo (`supabase/migrations/20261223120000_puerta_regalo.sql`).
- [ ] La ven quienes ya ven tu nombre y color: amigos, solicitudes, buscador, combates, opiniones y clasificaciones. Nadie sin sesión.
- [ ] Migración nueva (nombre posterior al último) con la columna, su límite y las funciones que devuelven perfiles; el servidor de juguete la aplica; prueba en `tests/backend.test.ts`.
- [ ] Borrar la cuenta borra la foto. Los textos nuevos, en los tres idiomas, y la política de privacidad (`public/privacitat.html`) lo menciona.

## Fuera de alcance
Aplicar la migración en Supabase y publicar: lo hace Claude cuando la dueña lo diga.

---

## Informe de Codex
_Lo rellena Codex al acabar._
