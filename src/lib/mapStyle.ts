import type { StyleSpecification, LayerSpecification } from 'maplibre-gl'
import type { Lang } from '../i18n'
export const label = (l: Lang): any => ['coalesce', ['get', `name:${l}`], ['get', 'name:latin'], ['get', 'name']]
export const CHART_LAYERS = ['c-land', 'c-green', 'c-water', 'c-sand', 'c-road', 'c-building']
export const SAT_LAYERS = ['bluemarble', 'land', 'coast', 's2', 'ortho-fr', 'ortho-us', 'ortho-es', 'sea-tint']
const halo = { 'text-color': '#eaf4f6', 'text-halo-color': 'rgba(4,18,29,.85)', 'text-halo-width': 1.3 }
export function mapStyle(l: Lang): StyleSpecification {
  const t = label(l)
  const layers: LayerSpecification[] = [
    { id: 'bg', type: 'background', paint: { 'background-color': '#072235' } },
    { id: 'bluemarble', type: 'raster', source: 'bluemarble', maxzoom: 10, paint: { 'raster-saturation': ['interpolate', ['linear'], ['zoom'], 3, .3, 7, .1], 'raster-contrast': .12, 'raster-brightness-min': ['interpolate', ['linear'], ['zoom'], 3, .07, 6, 0], 'raster-hue-rotate': -10, 'raster-opacity': ['interpolate', ['linear'], ['zoom'], 7.5, 1, 9, 0] } },
    // de lejos la tierra queda en penumbra: el protagonista es el mar
    { id: 'land', type: 'fill', source: 'land', maxzoom: 7, paint: { 'fill-color': '#0b2331', 'fill-antialias': false, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 0, .8, 3, .72, 5, .35, 6.8, 0] } },
    { id: 'coast', type: 'line', source: 'land', maxzoom: 7, paint: { 'line-color': '#7fd0df', 'line-width': .7, 'line-opacity': ['interpolate', ['linear'], ['zoom'], 0, .3, 4, .4, 6.8, 0] } },
    { id: 's2', type: 'raster', source: 's2', minzoom: 6, paint: { 'raster-opacity': ['interpolate', ['linear'], ['zoom'], 6.5, 0, 8.5, 1], 'raster-saturation': .12, 'raster-brightness-min': .04 } },
    ...(['fr', 'us', 'es'] as const).map((c): LayerSpecification => ({ id: `ortho-${c}`, type: 'raster', source: `ortho-${c}`, minzoom: c === 'fr' ? 14 : 13, paint: { 'raster-opacity': ['interpolate', ['linear'], ['zoom'], c === 'fr' ? 14 : 13, 0, c === 'fr' ? 14.6 : 14, 1] } })),
    // une el color del mar entre imágenes de distinto origen
    { id: 'sea-tint', type: 'fill', source: 'omt', 'source-layer': 'water', minzoom: 7, paint: { 'fill-color': '#0c5273', 'fill-antialias': false, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 7, 0, 9, .5, 13.5, .55, 17, .16] } },
    { id: 'c-land', type: 'background', layout: { visibility: 'none' }, paint: { 'background-color': '#eadfae' } },
    { id: 'c-green', type: 'fill', source: 'omt', 'source-layer': 'landcover', filter: ['in', ['get', 'class'], ['literal', ['wood', 'grass']]], layout: { visibility: 'none' }, paint: { 'fill-color': '#d3d59c', 'fill-opacity': .6 } },
    { id: 'c-water', type: 'fill', source: 'omt', 'source-layer': 'water', layout: { visibility: 'none' }, paint: { 'fill-color': '#a9d3e2', 'fill-outline-color': '#39687c' } },
    { id: 'c-sand', type: 'fill', source: 'omt', 'source-layer': 'landcover', filter: ['==', ['get', 'class'], 'sand'], layout: { visibility: 'none' }, paint: { 'fill-color': '#f3ebca' } },
    { id: 'c-road', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 8, layout: { visibility: 'none' }, paint: { 'line-color': '#b39d62', 'line-width': ['interpolate', ['linear'], ['zoom'], 8, .4, 15, 2.5] } },
    { id: 'c-building', type: 'fill', source: 'omt', 'source-layer': 'building', minzoom: 13, layout: { visibility: 'none' }, paint: { 'fill-color': '#c9b67c' } },
    { id: 'border', type: 'line', source: 'omt', 'source-layer': 'boundary', filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]], paint: { 'line-color': '#dfeaec', 'line-opacity': ['interpolate', ['linear'], ['zoom'], 2, 0, 5, .35], 'line-width': .8 } },
    { id: 'l-sea', type: 'symbol', source: 'omt', 'source-layer': 'water_name', filter: ['in', ['get', 'class'], ['literal', ['ocean', 'sea', 'bay']]], layout: { 'text-field': t, 'text-font': ['Noto Sans Italic'], 'text-size': ['interpolate', ['linear'], ['zoom'], 1, 11, 8, 15], 'text-letter-spacing': .12, 'text-max-width': 7 }, paint: { 'text-color': '#b9dbe6', 'text-halo-color': 'rgba(4,18,29,.5)', 'text-halo-width': 1 } },
    { id: 'l-town', type: 'symbol', source: 'omt', 'source-layer': 'place', minzoom: 6, filter: ['in', ['get', 'class'], ['literal', ['city', 'town', 'village', 'island']]], layout: { 'text-field': t, 'text-font': ['Noto Sans Regular'], 'text-size': ['match', ['get', 'class'], 'city', 14, 'town', 12, 11], 'symbol-sort-key': ['get', 'rank'] }, paint: halo },
    { id: 'l-country', type: 'symbol', source: 'omt', 'source-layer': 'place', maxzoom: 7, filter: ['==', ['get', 'class'], 'country'], layout: { 'text-field': t, 'text-font': ['Noto Sans Bold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 1, 9, 5, 15], 'text-max-width': 7, 'symbol-sort-key': ['get', 'rank'] }, paint: { ...halo, 'text-opacity': ['interpolate', ['linear'], ['zoom'], 2, .45, 4, .9] } },
  ]
  return {
    version: 8, projection: { type: 'globe' }, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf', transition: { duration: 200, delay: 0 },
    sky: { 'sky-color': '#0b4a6b', 'horizon-color': '#5fb4d0', 'fog-color': '#0a2a3d', 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, .8, 7, 0] },
    sources: {
      bluemarble: { type: 'raster', tileSize: 256, maxzoom: 8, tiles: ['https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_ShadedRelief_Bathymetry/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg'], attribution: 'NASA GIBS' },
      s2: { type: 'raster', tileSize: 256, maxzoom: 14, tiles: ['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2024_3857/default/g/{z}/{y}/{x}.jpg'], attribution: '<a href="https://cloudless.eox.at">Sentinel-2 cloudless by EOX</a> (Copernicus 2024)' },
      land: { type: 'geojson', data: `${import.meta.env.BASE_URL}data/land.json` },
      // ortofotos oficiales de libre uso; solo se piden al acercarse mucho
      'ortho-es': { type: 'raster', tileSize: 256, minzoom: 13, maxzoom: 19, bounds: [-18.3, 27.5, 4.5, 43.9], tiles: ['https://www.ign.es/wmts/pnoa-ma?service=WMTS&request=GetTile&version=1.0.0&layer=OI.OrthoimageCoverage&style=default&format=image/png&tilematrixset=GoogleMapsCompatible&tilematrix={z}&tilerow={y}&tilecol={x}'], attribution: 'PNOA CC BY 4.0 <a href="https://www.scne.es">scne.es</a>' },
      'ortho-fr': { type: 'raster', tileSize: 256, minzoom: 14, maxzoom: 19, bounds: [-5.3, 41.3, 9.7, 51.2], tiles: ['https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}'], attribution: '<a href="https://geoservices.ign.fr">IGN France</a>' },
      'ortho-us': { type: 'raster', tileSize: 256, minzoom: 13, maxzoom: 16, bounds: [-160.5, 17.5, -64.5, 49.2], tiles: ['https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}'], attribution: 'USGS' },
      dem: { type: 'raster-dem', encoding: 'terrarium', tileSize: 256, maxzoom: 12, tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'], attribution: 'Mapzen terrain' },
      omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
    }, layers,
  }
}
