# 008 · Foto de perfil: dos fallos de la ronda de pruebas

- **Origen:** la ronda de navegador sobre el encargo 005, repartido por Claude
- **Para:** Codex
- **Rama:** `codex/008-foto-de-perfil-repaso`
- **Estado:** pendiente

## Fallos
1. **Quitar la foto no llega al otro aparato.** Quito la foto en el aparato 1 y sincronizo el 2 sin recargar: la foto sigue en `.me img.face`. `src/account.ts` (cerca de la línea 30) hace `{ ...st().acct!, ...r.profile }` y un perfil que llega sin foto no la borra del estado. Asigna `photo` explícitamente (`photo: r.profile.photo`), y revisa los demás sitios donde se mezcla el perfil recibido (`savePhoto`, `saveProfile`, el arranque).
   - [ ] Prueba unitaria de esa mezcla (extrae una función si hace falta).
2. **Texto de privacidad falso.** `src/i18n.ts` (`worldHint`, línea ~184) dice en los tres idiomas que en la clasificación mundial sales «con el nombre y el color y nada más». Ahora sale también la foto de perfil, si la tienes.
   - [ ] Corrige los tres idiomas, con el mismo tono, y mira que ningún otro texto (`privacitat.html`, avisos del buscador) diga lo contrario.

## No hacer
- La invitación (`invite_peek`) **no** debe devolver la foto: es una función pública.

## Pruebas
`npx tsc -b`, `npx vitest run`.

---

## Informe de Codex
_Lo rellena Codex al acabar._
