# Aclaraciones de Claude para el encargo 017 (mandan sobre el encargo)

## Cómo se ejecuta (aclaración de Claude)
Dos llamadas. **Apartado 1 (diagnóstico):** escribe un script que recorra el catálogo y liste los grupos de especies que dan cromos distintos siendo lo mismo (mismo nombre común en un idioma, sinónimos, subespecies, `sp.`); resultado en `data/cache/cromos-duplicados.md` con su causa y la regla de unificación que propones. **Apartado 2 (unificar):** aplica la regla en `cards.ts`/`keyOf` y la migración de claves en cliente, con las pruebas del encargo. Cada apartado acaba con código o archivos nuevos, no con «pendiente».

## Decisión de Claude tras el diagnóstico (apartado 2: aplícala, no la discutas)
Tu diagnóstico (508 coincidencias de nombre) mezcla dos casos distintos. Regla cerrada:
1. **Unifica** (una sola clave canónica, una sola rareza) cuando dos especies tienen **el mismo nombre común en el idioma mostrado Y el mismo género** (primera palabra del nombre científico): p. ej. *Scomber japonicus/colias* («bis»), *Aplysia brasiliana/fasciata*, *Actinia equina/mediterranea*, *Gambusia affinis/holbrooki*, *Carassius*, *Gadus*, *Parablennius*, *Cerastoderma*, *Ensis*. Es justo lo que la dueña ve: «dos cromos que parecen la misma especie y tienen la misma traducción».
2. **Rareza del cromo unificado:** la **más alta** de las especies agrupadas (es la que más valor da a quien lo tiene).
3. **No unifiques** nombres iguales de **géneros distintos** (p. ej. «bacora»: *Trichiurus* y *Thunnus*): son animales distintos. Para evitar la confusión, en esos casos muestra bajo el nombre el **nombre científico** del cromo (pequeño), en el álbum y en la ficha.
4. Lo ya coleccionado (diario, verificados, regalos con `proof`) cuenta para el cromo unificado, migrando las claves en el cliente; el cromo unificado se considera verificado si **cualquiera** de sus especies lo estaba.
5. Entrega la lista de los grupos unificados en `data/cache/cromos-duplicados.md` (no en git) y el número en el informe, y las pruebas unitarias pedidas.
Esto es suficiente: no queda ninguna decisión por tomar. Termina el apartado con código y pruebas.
