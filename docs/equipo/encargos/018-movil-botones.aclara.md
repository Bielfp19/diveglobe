
## Ronda 2 (apartado B) — revisión de Claude
En tu captura `despues-390.png` el globo queda despejado: bien. Falta:
1. **Solape:** la cifra «21.983 llocs on baixar» (abajo a la izquierda) queda **encima de la atribución del mapa** («OpenFreeMap © OpenMapTiles…», «OpenStreetMap»). Muévela para que no pise ni tape la atribución (que debe seguir legible por licencia): p. ej. sobre ella o en la esquina superior, o integra la cifra en la barra inferior; comprueba a 390×844 y 360×640. Además dice «baixar» en vez de la frase completa: comprueba que el texto es el de i18n completo en ca/es/en.
2. **Medición completa** pedida en el encargo: suma de **todos** los elementos flotantes (buscador, botones superiores, controles, cifra, atribución) antes y después, y que cada par no se solape; pega los números.
3. Clic de «A prop meu» (geolocalización) y de «A la barca» funcionan y tienen `aria-label` en los tres idiomas; con una ficha de punto abierta nada se solapa.
4. Con un diario con datos (usa `seed.mjs`), no solo vacío: captura a 390×844.
