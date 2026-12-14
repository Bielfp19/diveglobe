# DiveGlobe

Los puntos de buceo del mundo en un globo 3D, con la fauna observada en cada uno y tu diario de inmersiones encima.

**Web: https://bielfp19.github.io/diveglobe/** (catalán, castellano e inglés; se puede instalar en el móvil)

*A 3D globe of the world's dive sites, with the wildlife recorded around each one and your own dive log on top.*

## Qué hace

- Globo con zoom continuo, del planeta a la cala, en vista de satélite o de carta.
- Al acercarte, relieve en 3D y ortofotos oficiales de España, Francia y Estados Unidos; y una vista a pantalla completa con tus fotos y las de Wikimedia Commons.
- Ficha de cada punto: tipo, profundidad y dificultad si se conocen, temperatura del agua y oleaje actuales, y especies observadas cerca, con foto.
- Búsqueda por punto, lugar geográfico, zona, país o animal, y filtro «¿dónde se ha visto…?».
- Importa inmersiones de Garmin (FIT), Subsurface, UDDF, CSV o ZIP, y las exporta en UDDF, CSV o copia completa.
- Fotos y vídeos, también de GoPro: lee la posición y la hora de cada archivo y propone el punto y la inmersión. Antes de guardar te deja corregirlo.
- Estadísticas, perfil y animales vistos en cada inmersión y en cada punto; y «Reviure», un vuelo por tus viajes.
- El diario, las fotos y los vídeos se guardan solo en el navegador. No hay servidor ni cuentas.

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

## Diseño

Cada panel es una bajada: agua en colores planos que se oscurece hacia el fondo, un cabo con marcas y un buceador que desciende al leer. Las cifras del cabo son la profundidad real del punto, o tu récord en el diario; si no se conoce, no salen.

- **Naranja** es lo que se puede hacer; **amarillo**, lo tuyo.
- La fauna se ve sin rojos, como a fondo, salvo donde apunta la linterna. Lo que ya has visto se queda encendido.
- Cada punto tiene su sello: forma, tinta y giro salen del nombre, y el dibujo, del tipo de lugar.
- El equipo está dibujado en `src/components/Gear.tsx`. `node tests/browser/gear.mjs lamina.png` lo reúne en una lámina, y `SHOT=carpeta node tests/browser/skin.mjs` captura todas las pantallas.
- Letra: Anybody y Archivo (SIL Open Font License).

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
python scripts/data/fetch_gbif.py     # Diveboard y Seasearch, desde GBIF
python scripts/data/build_sites.py    # une las fuentes de data/raw
python scripts/data/fetch_wiki.py     # categorías de buceo de Wikipedia, posición de Wikidata
python scripts/data/fetch_wikivoyage.py
python scripts/data/build_extra.py    # fuentes con licencia propia
python scripts/data/extract_diveboard.py
python scripts/data/fetch_zones.py    # zonas, desde Wikidata
python scripts/data/fetch_fauna.py    # más de una hora; se puede reanudar
python scripts/data/build_fauna.py
```

## Fuentes y licencias

| Datos | Licencia |
|---|---|
| [OpenStreetMap](https://www.openstreetmap.org/copyright), también a través de [Thermocline](https://github.com/616fun/thermocline-site-data) | ODbL 1.0 |
| [dive-sites-open](https://github.com/AndreiC79/dive-sites-open) | ODbL 1.0 |
| [OpenDiving Commons](https://github.com/opendiving/opendiving-commons) | ODbL 1.0 / CC0 |
| [Wikidata](https://www.wikidata.org) | CC0 |
| [Wikivoyage](https://en.wikivoyage.org) | CC BY-SA 4.0 |
| [Columbia Británica](https://www2.gov.bc.ca/gov/content/data/open-data) | Open Government Licence – BC |
| Gobierno de Bermudas | Datos públicos, sin garantía |
| Área de Conservación Marina Coco (Costa Rica) | Uso no comercial, con autoría |
| NOAA y Florida FWC | Dominio público |
| [Reef Life Survey](https://www.gbif.org/dataset/38f06820-08c5-42b2-94f6-47cc3e83a54a) | CC BY 4.0 |
| [Seasearch](https://www.gbif.org/dataset/52422715-c1db-40a0-ba16-b84a295d248a) | CC BY 4.0 |
| [Diveboard](https://www.gbif.org/dataset/66f6192f-6cc0-45fd-a2d1-e76f5ae3eab2) | CC BY-NC 4.0 |
| [iNaturalist](https://www.inaturalist.org) | Creative Commons; autoría en cada foto |
| [Natural Earth](https://www.naturalearthdata.com) | Dominio público |
| Sentinel-2 cloudless 2024, [EOX](https://cloudless.eox.at) | CC BY-NC-SA 4.0 |
| Ortofotos: PNOA (España), IGN France, USGS | CC BY 4.0 scne.es, Licence Ouverte 2.0, dominio público |
| Relieve: [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) | Abierta |
| Fotos de cada lugar: [Wikimedia Commons](https://commons.wikimedia.org) | La de cada foto |
| Buscador de lugares: [Photon](https://photon.komoot.io) | ODbL |
| NASA GIBS, [OpenFreeMap](https://openfreemap.org), [Open-Meteo](https://open-meteo.com) | Las de cada servicio |

La base `public/data/sites.json` es una obra derivada de OpenStreetMap y se publica bajo **ODbL 1.0**. Las fuentes con otra licencia van en archivos aparte: `diveboard.json` y `extra.json`.

Las imágenes de satélite de EOX, Diveboard y parte de las fotos **no permiten uso comercial**.
