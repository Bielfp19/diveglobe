# Mapa del código

Dónde está cada cosa, para no tener que explorar. Si mueves o creas un módulo importante, actualiza este archivo en el mismo commit.

## Arranque y estado
- `src/main.tsx`, `src/App.tsx`: arranque, capas de la pantalla (globo, barra de arriba, cifra, controles del mapa, fichas).
- `src/store.ts`: estado global (zustand). Fichas abiertas (`panel`), filtros, diario, amigos, nube. `visible()` decide qué puntos se ven.
- `src/lib/nav.ts`: el rastro de fichas para «atrás» (botón, gesto del móvil y del navegador).
- `src/types.ts`: `Site`, `Dive`, `Media`, `Link`. `src/i18n.ts`: todos los textos, en catalán, castellano e inglés.
- `src/styles.css`: todo el estilo; móvil por debajo de 719 px (`src/lib/narrow.ts`).

## El globo y los puntos
- `src/components/Globe.tsx` (MapLibre), `src/lib/mapStyle.ts`.
- `src/lib/data.ts`: carga de puntos, especies, zonas (`public/data/*.json`) y el buscador. `src/lib/geo.ts`: distancias y normalizar nombres.
- `src/components/TopBar.tsx`: buscador, botones de arriba y franja de filtros activos. `FiltersPanel.tsx`: ficha de filtros.
- `src/components/SitePanel.tsx`: ficha de un punto. `Explore.tsx` + `ZonePanel.tsx` + `src/lib/zones.ts`: explorar por zonas.
- `src/components/Boat.tsx` + `src/lib/boat.ts`: «A la barca», previsión y zonas guardadas sin cobertura.

## El diario
- `src/components/LogPanel.tsx`: el diario, importar archivos y grabaciones. `ImportReview.tsx` + `src/lib/importing.ts`: revisión antes de guardar.
- `src/lib/parsers.ts`: FIT, UDDF, Subsurface, Mares, Suunto, CSV, ZIP. `src/lib/screenlog.ts` + `ocr.ts`: leer capturas de otras apps.
- `src/components/DiveForm.tsx`, `DivePanel.tsx`, `Profile.tsx`, `Replay.tsx`: crear, ver y revivir una inmersión.
- `src/components/DiveAdvanced.tsx`: apartado Avanzado. `src/lib/advanced.ts` valida los campos de `Dive.extra.adv`; `advancedImport.ts` convierte las unidades de cada formato.
- `src/lib/logbook.ts`: duplicados y emparejar con un punto. `src/lib/trips.ts`: viajes. `src/lib/numbers.ts` + `Stats.tsx`: «Cifras».
- Fotos y vídeos: `MediaBits.tsx`, `src/lib/media.ts`, `mediaMeta.ts`, `remote.ts`, `copies.ts`, `twins.ts`. Reconocer animales: `src/lib/eye.ts`, `eye.worker.ts`, `naming.ts`.
- Pelis: `Reel.tsx`, `Films.tsx`, `src/lib/reel.ts`, `reelMedia.ts`, `cuts.ts`, `score.ts`.

## Cromos, amigos y nube
- Cromos: `Card.tsx`, `Album.tsx`, `MyReef.tsx`, `src/lib/cards.ts`, `critters.ts`, `about.ts`.
- Amigos y combates: `Friends.tsx`, `Duel.tsx`, `src/lib/friends.ts`, `pals.ts`, `duel.ts`. Regalos: `Gift*.tsx`, `Present.tsx`, `src/lib/gift.ts`.
- Cuenta y nube: `src/account.ts`, `Account.tsx`, `src/lib/cloud.ts`, `sync.ts`, `db.ts` (IndexedDB), `points.ts`, `wanted.ts`, `Reviews.tsx`. Base de datos: `supabase/migrations/`.
- Comentarios: `Feedback.tsx`, `src/lib/feedback.ts`, RPC `feedback_send` y revisión con `scripts/equipo/feedback.mjs` ([flujo](COMENTARIOS.md)).
- Guía de bienvenida: `Guide.tsx`. Barra de abajo del móvil: `Dock.tsx`.

## Pruebas y datos
- Unitarias: `tests/*.test.ts` (Vitest). Servidor de juguete de la nube: `tests/backend/`.
- Navegador: `tests/browser/*.mjs` (Playwright); `launch.mjs` abre el navegador y `seed.mjs` siembra un diario de ejemplo.
- Datos: `scripts/data/*.py` construyen `public/data/` desde `data/raw`. Nunca contra `overpass-api.de`.
- Panel de los agentes: `scripts/equipo/panel/` (`server.mjs` lee registros, git y procesos y lleva la cola; `panel.js` pinta). Se abre con `panel.cmd`. El título de una cola `data/cache/X.sh` sale de `X.txt`. Tras tocar `server.mjs`, reiniciarlo. `doc.mjs` lee y escribe «Errores y mejoras» a través de Claude (Haiku); el documento se configura en `data/cache/panel-doc.json`. Para avisar a un hilo: `CODEX_HILO` y `CODEX_MENSAJE` en `codex.sh`.
