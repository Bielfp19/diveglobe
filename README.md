# DiveGlobe

Los puntos de buceo del mundo en un globo 3D, con la fauna observada en cada uno y tu diario de inmersiones encima.

**Web: https://bielfp19.github.io/diveglobe/** (catalán, castellano e inglés; se puede instalar en el móvil)

*A 3D globe of the world's dive sites, with the wildlife recorded around each one and your own dive log on top.*

## Qué hace

- Globo con zoom continuo, del planeta a la cala, en vista de satélite o de carta.
- Al acercarte, relieve en 3D y ortofotos oficiales de España, Francia y Estados Unidos; y una vista a pantalla completa con tus fotos y las de Wikimedia Commons.
- Ficha de cada punto: tipo, profundidad y dificultad si se conocen, temperatura del agua y oleaje actuales, y especies observadas cerca, con foto.
- Búsqueda por punto, población, región, zona, país o animal, y filtro «¿dónde se ha visto…?». Cada punto dice de qué población es («Canyon · Dahab, Egipto»), para distinguir los que se llaman igual. Los animales se encuentran escritos en cualquier idioma, juntos o con alguna falta («whaleshark»), y salen en el idioma de la web; si no hay nombre en ese idioma, en inglés.
- Importa inmersiones de Garmin y Suunto (FIT o JSON), Mares Dive Organizer (XML), Subsurface, UDDF, CSV o ZIP, y las exporta en UDDF, CSV o copia completa.
- Fotos y vídeos, también de GoPro, desde el diario, un punto o una inmersión: un solo botón, del aparato o de un enlace. Separa los archivos por ratos (más de una hora sin grabar es otra inmersión) y a cada rato le propone su inmersión: la de esa hora, la de ese punto ese día o la única del día. Se puede elegir otra o crear una nueva, que se abre después para completarla. Lee la posición y la hora de cada archivo, también la del GPS de las GoPro que lo llevan dentro del vídeo. Con cuenta, también desde un enlace compartido de Google Fotos o de la nube de GoPro: se guarda el enlace, no el archivo, y si el reloj de la cámara iba con otra hora, se corrige solo.
- Estadísticas, perfil y animales vistos en cada inmersión y en cada punto; y «Reviure», un vuelo por tus viajes.
- **Cromos**: cada animal que apuntas es un cromo, de común a legendario. Cada punto tiene su sobre con nueve animales que buscar allí.
- **Tu arrecife**: los animales que has visto, vivos y dibujados, en un arrecife que se llena contigo.
- **Amigos**: los buscas por el nombre y les pides amistad (o les pasas tu enlace); cuando aceptan, veis dónde habéis coincidido, qué días y qué ha visto cada uno.
- **Revivir una inmersión**: el perfil hecho viaje de un minuto, con tus fotos saltando en su momento.
- **Modo barco**: letra enorme para el sol, puntos cercanos con rumbo y distancia, previsión de olas y viento, y la zona guardada para cuando no haya cobertura.
- **La película**: con las fotos y los vídeos de una inmersión, un viaje, un punto, un país, una zona o de todo, se monta sola una película con música, la cota y el perfil. Puede ir de un solo animal: solo salen los trozos donde aparece. Se guarda en MP4, en vertical o en horizontal, sin que nada salga del dispositivo.
- **Reconocer animales**: mira las fotos y los vídeos de una inmersión y propone qué especies salen; los vídeos, segundo a segundo, y apunta en qué segundo sale cada uno. Primero propone lo que se ha visto en ese punto y avisa si lo más probable no consta allí. Puedes rodear al animal con el dedo. Solo se apunta lo que elijas. Se baja una vez (unos 240 MB) y trabaja en el propio aparato, sin enviar las fotos.
- **Cuenta opcional** con Google: el diario en todos tus aparatos y los amigos en directo.
- **Combate** entre amigos con cuenta: en un punto, cada uno elige cinco cromos sin ver los del otro. Suma lo que vive allí (más cuanto menos se ve), las fotos propias y lo que se come al equipo contrario. Todo sale del botón «Combat» de la barra de arriba, con un globo cuando te toca: retar en tres pasos (amigo, punto propuesto y equipo, con «Tria per mi»), avisar por WhatsApp o mensaje con un enlace que abre el combate directamente (`?duel=<id>`) y, al abrir la web, un aviso cuando te retan o hay resultado.
- **Regalar DiveGlobe**: un paquete con carta, e inmersiones compartidas si quieres, que se abre desatando el lazo y sigue con una guía.
- Sin cuenta, todo se queda en el navegador. Con cuenta, se suben el diario y una copia ligera de cada foto, nunca los originales ni los vídeos del aparato.
- **Copias de los enlaces**: de lo que viene de un enlace de GoPro o de Google Fotos se guarda en la nube una copia de poca calidad (la foto a 1.600 px, el vídeo a 360p, unos 4 MB por minuto), hecha en el propio navegador. Si el enlace se rompe (se deja de pagar GoPro, se borra el álbum), el visor enseña esa copia con la marca «Còpia de poca qualitat». Cada cuenta tiene 150 MB (el plan gratuito de Supabase da 1 GB para todo el proyecto); los vídeos pueden usar 125 y el resto queda para las fotos. La cuenta enseña lo que se ha gastado y, cuando algo deja de caber, avisa una vez: qué se sigue guardando y qué habría que volver a subir si el enlace cae.

La parte de cuentas está en la rama de desarrollo hasta completar la [puesta en marcha](docs/puesta-en-marcha.md).

### Cómo funcionan los amigos

Con cuenta, se busca a la persona por el nombre (o por su correo exacto, si no quiere salir en el buscador) y se le pide amistad. Hasta que no acepta no hay amistad: ni diario, ni globo, ni combates. Quien dice «Ahora no» no avisa a nadie. También vale un enlace corto. Una vez amigos, cada cual ve el diario del otro al día: fecha, lugar, profundidad, duración y animales.

Sin cuenta, la invitación es un enlace que lleva el diario dentro, comprimido: fecha, lugar, profundidad, duración y animales. No lleva notas, compañero, fotos ni perfiles. Va detrás de la `#`, así que el navegador no lo manda a ningún servidor, pero quien tenga el enlace puede leerlo. Es una foto del momento: para poner al día a tu amigo, se lo vuelves a enviar. Si el diario es muy largo, sale como archivo.

### Cómo reconoce los animales

Usa [BioCLIP 2](https://huggingface.co/imageomics/bioclip-2), comprimido a 4 bits y ejecutado en el navegador con ONNX Runtime. Compara la foto con 22.931 especies marinas y da ventaja a las que iNaturalist ha registrado cerca del punto.

Medido con 300 fotos de iNaturalist de 2026 en las Medes, Ras Mohammed, Tulamben y Cozumel: acierta la especie a la primera en el 61 %, y la especie está entre las cinco primeras en el 76 %. Cuando dice «casi seguro», un 39 % de las veces, acierta el 95 %.

Con animales pequeños y descentrados, como en un fotograma de GoPro, baja mucho: en una simulación con 100 de esas fotos, acierta el 26 % a la primera, y el 47 % si se rodea al animal con el dedo. Por eso lo pide cuando duda, y siempre decide la persona.

Si la persona da una pista («mero»), la foto solo tiene que decidir cuál: la especie sale entre las seis propuestas en el 96 % de las fotos normales y en el 81 % de las de tipo GoPro, frente al 77 % y el 36 % sin pista. Se ha medido suponiendo que la pista es correcta.

### De dónde sale la rareza

Común, raro y ultrarraro salen de con qué frecuencia se observa cada especie allí donde vive, según iNaturalist. Los épicos y los legendarios están elegidos a mano en `scripts/data/rarity.py`.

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
- Los animales del arrecife son código: `src/lib/critters.ts`, con el color sacado de la foto de cada especie. `node tests/browser/critters.mjs` los reúne en una lámina.
- Letra: Anybody y Archivo (SIL Open Font License).

## Desarrollo

```sh
npm install
npm run dev
npm test
npm run build
```

Con `npx vite preview --port 4179` en marcha, `SHOT=carpeta node tests/browser/social.mjs` recorre cromos, amigos, revivir y barco (`MOBILE=1` para el móvil), y `offline.mjs` comprueba la zona guardada sin red.

### Cuentas en local

La base son los archivos de `supabase/migrations/`: tablas, permisos por fila y funciones. Para probar sin Supabase hay un servidor que carga ese mismo SQL en memoria y finge la entrada con Google:

```sh
node tests/backend/server.ts 54321
VITE_SUPABASE_URL=http://localhost:54321 VITE_SUPABASE_KEY=x npm run build
npx vite preview --port 4179
SHOT=carpeta node tests/browser/cloud.mjs   # alta, regalo, guía, amigos y borrado
SHOT=carpeta node tests/browser/reel.mjs    # la película, de las fotos al MP4
SHOT=carpeta node tests/browser/duel.mjs    # dos personas se hacen amigas, se retan con aviso y enlace, y ven el mismo resultado
G=<álbum de Google Fotos> P=<colección de GoPro> SHOT=carpeta node tests/browser/links.mjs   # enlaces de verdad
G=<álbum> P=<colección> SHOT=carpeta [WAIT=ms] node tests/browser/keep.mjs   # copias en la nube, espacio usado y visor con los enlaces rotos
SHOT=carpeta [MOBILE=1] node tests/browser/asks.mjs   # dos personas: buscar, pedir amistad, aceptar
URL=http://localhost:4179/diveglobe/ node tests/browser/pals.mjs   # marcar amigos en una inmersión (versión sin nube)
URL=http://localhost:4179/diveglobe/ node tests/browser/nav.mjs    # volver atrás (botón y gesto) y Guardar siempre a la vista
SHOT=carpeta node tests/browser/gate.mjs   # sin cuenta no se apunta nada nuevo; el enlace compartido va antes que los archivos del aparato
URL=http://localhost:4179/diveglobe/ API=http://localhost:54321 SHOT=carpeta node tests/browser/screen.mjs   # captura de otro diario, con un punto que no existe y su petición
```

### Peticiones de punto

Si una inmersión importada no encuentra su punto, se puede pedir. De momento queda como punto propio aproximado: cerca de las otras del mismo país en esos días, en la población que sale en el nombre o en el centro del país. Con cuenta, la petición va al servidor (`site_requests`). Cada día, `.github/workflows/peticiones.yml` ejecuta `scripts/data/check_requests.py`, que:

- mira si ya tenemos el punto;
- si no, lo busca en Wikidata y en OpenStreetMap (Nominatim, un segundo entre consultas);
- si dos personas o más piden el mismo, lo hace público;
- si no, lo deja solo para quien lo pidió.

El trabajo entra con una clave propia (secreto `JOB_KEY` en GitHub). En la base solo se guarda su sha256, en `public.job_keys`, y nunca ve quién pide: solo una huella. Sin el secreto, el trabajo pasa las pruebas y no hace nada. `python scripts/data/check_requests.py --dry` enseña lo que decidiría sin guardar nada.

Para jugar a mano con dos personas en un ordenador, `npm run dos` arranca ese servidor, compila la web contra él y abre dos ventanas de Edge con perfiles separados (`-- --ya` para no volver a compilar). Las cuentas son de mentira y se guardan en `data/cache/dos/`.

### Reconocimiento

El modelo no está en git. Sin él, la web se compila igual y no enseña esa función. Para generarlo:

```sh
pip install -r scripts/ia/requirements.txt
python scripts/ia/build.py                  # deja el modelo en public/ia
npm run build && npx vite preview --port 4179
SHOT=carpeta node tests/browser/who.mjs     # CPU=1 para probarlo sin tarjeta gráfica
```

Al publicar, Actions lo baja de la release `ia-1`: `gh release create ia-1 public/ia/*`. Si cambia el modelo, hay que cambiar también `VERSION` en el script y el nombre de la release.

### Datos

Para rehacer los datos hace falta Python 3.12, sin dependencias:

```sh
python scripts/data/test_build_sites.py
python scripts/data/fetch_gbif.py     # Diveboard y Seasearch, desde GBIF
python scripts/data/fetch_rls_aodn.py # puntos y censos de Reef Life Survey de todo el mundo (AODN); escribe data/raw/rls-sites.json
python scripts/data/fetch_seasearch_fauna.py  # lo anotado en cada punto de Seasearch (--part 1/3 y 2/3 en paralelo llenan la caché)
python scripts/data/fetch_seasearch_fauna.py --more  # los puntos con 60 registros o más que faltaban, posición y fauna
python scripts/data/fetch_seasearch_fauna.py --join  # los une a los dos ficheros de arriba (descarta zonas y listas cortas)
python scripts/data/fetch_simac.py    # estaciones de arrecife de INVEMAR (SIMAC) en Colombia, desde GBIF; escribe data/raw/simac-sites.json
# países: data/raw/ne10/ne_10m_admin_0_countries.geojson, de Natural Earth 10m (github.com/nvkelso/natural-earth-vector)
python scripts/data/build_sites.py    # une las fuentes de data/raw; también los nombres que suenan igual a menos de 3 km; los identificadores que desaparecen se redirigen
python scripts/data/fetch_wiki.py     # categorías de buceo de Wikipedia, posición de Wikidata
python scripts/data/fetch_wikivoyage.py
python scripts/data/build_extra.py    # fuentes con licencia propia
python scripts/data/extract_diveboard.py
python scripts/data/fetch_zones.py    # zonas, desde Wikidata
python scripts/data/build_towns.py    # población de cada punto, de GeoNames (bajar antes cities1000 y admin1CodesASCII a data/cache/geonames)
python scripts/data/fetch_region_names.py  # nombres en catalán y castellano de las regiones, de Wikidata (luego build_towns ya los vuelve a poner)
python scripts/data/build_site_meta.py  # país y región de cada punto para los puntos; cargar en la nube con
                                        #   npx supabase db query --linked -f data/cache/site_meta.sql
python scripts/data/fetch_fauna.py    # más de una hora; se puede reanudar
python scripts/data/fetch_names_wikidata.py  # nombres en catalán, castellano e inglés que faltan, de Wikidata
python scripts/data/resolve_census.py # especies de los censos que iNaturalist no tenía en caché (sinónimos incluidos)
python scripts/data/build_census.py   # qué censos van a cada punto
python scripts/data/fishbase.py       # nombres y datos del dorso de los cromos (bajar antes los parquet, ver el script)
python scripts/data/build_fauna.py
python scripts/data/fetch_photos.py --all  # foto abierta para las especies que no la tienen; repetir build_fauna.py después
```

## Fuentes y licencias

| Datos | Licencia |
|---|---|
| [OpenStreetMap](https://www.openstreetmap.org/copyright), también a través de [Thermocline](https://github.com/616fun/thermocline-site-data) | ODbL 1.0 |
| [dive-sites-open](https://github.com/AndreiC79/dive-sites-open) | ODbL 1.0 |
| [OpenDiving Commons](https://github.com/opendiving/opendiving-commons) | ODbL 1.0 / CC0 |
| [Wikidata](https://www.wikidata.org), también nombres de animales | CC0 |
| [GeoNames](https://www.geonames.org), poblaciones | CC BY 4.0 |
| [Wikivoyage](https://en.wikivoyage.org) | CC BY-SA 4.0 |
| [Columbia Británica](https://www2.gov.bc.ca/gov/content/data/open-data) | Open Government Licence – BC |
| Gobierno de Bermudas | Datos públicos, sin garantía |
| Área de Conservación Marina Coco (Costa Rica) | Uso no comercial, con autoría |
| NOAA y Florida FWC | Dominio público |
| [Reef Life Survey](https://reeflifesurvey.com), puntos y censos, a través del [AODN](https://portal.aodn.org.au) (IMOS National Reef Monitoring Network) | CC BY 4.0 |
| [Seasearch](https://www.seasearch.org.uk), puntos y lo anotado en cada uno, a través de [GBIF](https://www.gbif.org/dataset/52422715-c1db-40a0-ba16-b84a295d248a) | CC BY 4.0 |
| [INVEMAR](https://www.invemar.org.co), estaciones de arrecife del SIMAC y del ICTac en Colombia, a través de [GBIF](https://www.gbif.org/dataset/84ed08a5-7d5b-4c0c-9de6-5185dd318e1f) | CC BY 4.0 |
| [Natural Earth](https://www.naturalearthdata.com), fronteras 10m para saber el país de cada punto | Dominio público |
| [FishBase](https://www.fishbase.se) y [SeaLifeBase](https://www.sealifebase.se): nombres, dorso de los cromos, agua dulce | CC BY-NC 4.0 |
| [Wikipedia](https://www.wikipedia.org): descripción en el dorso de los cromos | CC BY-SA 4.0 |
| [BOE](https://www.boe.es): puntos de buceo fijados en las órdenes de las reservas marinas | Texto legal, sin derechos de autor |
| [Diveboard](https://www.gbif.org/dataset/66f6192f-6cc0-45fd-a2d1-e76f5ae3eab2) | CC BY-NC 4.0 |
| [iNaturalist](https://www.inaturalist.org) | Creative Commons; autoría en cada foto |
| [Natural Earth](https://www.naturalearthdata.com) | Dominio público |
| Sentinel-2 cloudless 2024, [EOX](https://cloudless.eox.at) | CC BY-NC-SA 4.0 |
| Ortofotos: PNOA (España), IGN France, USGS | CC BY 4.0 scne.es, Licence Ouverte 2.0, dominio público |
| Relieve: [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) | Abierta |
| Fotos de cada lugar: [Wikimedia Commons](https://commons.wikimedia.org) | La de cada foto |
| Buscador de lugares: [Photon](https://photon.komoot.io) | ODbL |
| Reconocimiento: [BioCLIP 2](https://huggingface.co/imageomics/bioclip-2), [versión ONNX](https://huggingface.co/LocalNaturalist/bioclip2-onnx-fp32-with-inat-embeddings) y [ONNX Runtime](https://onnxruntime.ai) | MIT |
| Leer grabaciones de pantalla: [Tesseract](https://github.com/tesseract-ocr/tesseract) y [tesseract.js](https://github.com/naptha/tesseract.js), con el idioma `spa` de [tessdata](https://github.com/tesseract-ocr/tessdata_best); todo en el propio aparato | Apache-2.0 |
| NASA GIBS, [OpenFreeMap](https://openfreemap.org), [Open-Meteo](https://open-meteo.com) | Las de cada servicio |

La base `public/data/sites.json` es una obra derivada de OpenStreetMap y se publica bajo **ODbL 1.0**. Las fuentes con otra licencia van en archivos aparte: `diveboard.json` y `extra.json`.

Las imágenes de satélite de EOX, Diveboard, FishBase/SeaLifeBase y parte de las fotos **no permiten uso comercial**.
