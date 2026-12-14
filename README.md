# DiveGlobe

Los puntos de buceo del mundo en un globo 3D, con la fauna observada en cada uno y tu diario de inmersiones encima.

**Web: https://bielfp19.github.io/diveglobe/** (catalán, castellano e inglés; se puede instalar en el móvil)

*A 3D globe of the world's dive sites, with the wildlife recorded around each one and your own dive log on top.*

## Qué hace

- Globo con zoom continuo, del planeta a la cala, en vista de satélite o de carta.
- Ficha de cada punto: tipo, profundidad y dificultad si se conocen, temperatura del agua y oleaje actuales, y especies observadas cerca, con foto.
- Búsqueda por punto, zona, país o animal, y filtro «¿dónde se ha visto…?».
- Importa inmersiones de Garmin (FIT), Subsurface, UDDF, CSV o ZIP, y las exporta en UDDF, CSV o copia completa.
- El diario se guarda solo en el navegador. No hay servidor ni cuentas.

## Qué no es

- **No están todos los puntos del mundo.** No existe ninguna base abierta que los tenga, y las mayores son comerciales y no permiten copiarlas. Cada usuario puede añadir los que falten.
- **La fauna no es una promesa.** Son observaciones reales de iNaturalist a unos 8 km a la redonda.
- **No sirve para planificar inmersiones.**

Cada punto indica qué se sabe de él:

| Nivel | Significado |
|---|---|
| Punto de buceo | La fuente confirma que se bucea |
| Inmersiones de Diveboard | Alguien registró una inmersión allí |
| Censado por buceadores | Voluntarios han contado fauna allí |
| Arrecife o pecio | Está en la carta, sin confirmar que se bucee |

## Desarrollo

```sh
npm install
npm run dev
npm test
npm run build
```

Para rehacer los datos hace falta Python 3.12, sin dependencias:

```sh
python scripts/data/test_build_sites.py
python scripts/data/build_sites.py    # une las fuentes de data/raw
python scripts/data/fetch_zones.py    # zonas, desde Wikidata
python scripts/data/fetch_fauna.py    # más de una hora; se puede reanudar
python scripts/data/build_fauna.py
```

## Fuentes y licencias

| Datos | Licencia |
|---|---|
| [OpenStreetMap](https://www.openstreetmap.org/copyright), también a través de [Thermocline](https://github.com/616fun/thermocline-site-data) | ODbL 1.0 |
| [OpenDiving Commons](https://github.com/opendiving/opendiving-commons) | ODbL 1.0 / CC0 |
| [Wikidata](https://www.wikidata.org) | CC0 |
| NOAA y Florida FWC | Dominio público |
| [Reef Life Survey](https://www.gbif.org/dataset/38f06820-08c5-42b2-94f6-47cc3e83a54a) | CC BY 4.0 |
| [Seasearch](https://www.gbif.org/dataset/52422715-c1db-40a0-ba16-b84a295d248a) | CC BY 4.0 |
| [Diveboard](https://www.gbif.org/dataset/66f6192f-6cc0-45fd-a2d1-e76f5ae3eab2) | CC BY-NC 4.0 |
| [iNaturalist](https://www.inaturalist.org) | Creative Commons; autoría en cada foto |
| [Natural Earth](https://www.naturalearthdata.com) | Dominio público |
| Sentinel-2 cloudless 2024, [EOX](https://cloudless.eox.at) | CC BY-NC-SA 4.0 |
| NASA GIBS, [OpenFreeMap](https://openfreemap.org), [Open-Meteo](https://open-meteo.com) | Las de cada servicio |

La base `public/data/sites.json` es una obra derivada de OpenStreetMap y se publica bajo **ODbL 1.0**. Diveboard va en un archivo aparte, `diveboard.json`, con su propia licencia.

Las imágenes de satélite de EOX, Diveboard y parte de las fotos **no permiten uso comercial**.
