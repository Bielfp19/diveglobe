import type { StyleSpecification, LayerSpecification } from 'maplibre-gl'
import type { Lang } from '../i18n'
export const label = (l: Lang): any => ['coalesce', ['get', `name:${l}`], ['get', 'name:latin'], ['get', 'name']]
export const CHART_LAYERS = ['c-land', 'c-green', 'c-water', 'c-sand', 'c-road', 'c-building']
export const SAT_LAYERS = ['bluemarble', 's2']
const halo = { 'text-color': '#eaf4f6', 'text-halo-color': 'rgba(4,18,29,.85)', 'text-halo-width': 1.3 }
export function mapStyle(l: Lang): StyleSpecification {
  const t = label(l)
  const layers: LayerSpecification[] = [
    { id: 'bg', type: 'background', paint: { 'background-color': '#072235' } },
    { id: 'bluemarble', type: 'raster', source: 'bluemarble', maxzoom: 10, paint: { 'raster-saturation': .12, 'raster-contrast': .08, 'raster-opacity': ['interpolate', ['linear'], ['zoom'], 7.5, 1, 9, 0] } },
    { id: 's2', type: 'raster', source: 's2', minzoom: 6, paint: { 'raster-opacity': ['interpolate', ['linear'], ['zoom'], 6.5, 0, 8.5, 1] } },
    { id: 'c-land', type: 'background', layout: { visibility: 'none' }, paint: { 'background-color': '#eadfae' } },
    { id: 'c-green', type: 'fill', source: 'omt', 'source-layer': 'landcover', filter: ['in', ['get', 'class'], ['literal', ['wood', 'grass']]], layout: { visibility: 'none' }, paint: { 'fill-color': '#d3d59c', 'fill-opacity': .6 } },
    { id: 'c-water', type: 'fill', source: 'omt', 'source-layer': 'water', layout: { visibility: 'none' }, paint: { 'fill-color': '#a9d3e2', 'fill-outline-color': '#39687c' } },
    { id: 'c-sand', type: 'fill', source: 'omt', 'source-layer': 'landcover', filter: ['==', ['get', 'class'], 'sand'], layout: { visibility: 'none' }, paint: { 'fill-color': '#f3ebca' } },
    { id: 'c-road', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 8, layout: { visibility: 'none' }, paint: { 'line-color': '#b39d62', 'line-width': ['interpolate', ['linear'], ['zoom'], 8, .4, 15, 2.5] } },
    { id: 'c-building', type: 'fill', source: 'omt', 'source-layer': 'building', minzoom: 13, layout: { visibility: 'none' }, paint: { 'fill-color': '#c9b67c' } },
    { id: 'border', type: 'line', source: 'omt', 'source-layer': 'boundary', filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]], paint: { 'line-color': '#dfeaec', 'line-opacity': .35, 'line-width': .8 } },
    { id: 'l-sea', type: 'symbol', source: 'omt', 'source-layer': 'water_name', filter: ['in', ['get', 'class'], ['literal', ['ocean', 'sea', 'bay']]], layout: { 'text-field': t, 'text-font': ['Noto Sans Italic'], 'text-size': ['interpolate', ['linear'], ['zoom'], 1, 11, 8, 15], 'text-letter-spacing': .12, 'text-max-width': 7 }, paint: { 'text-color': '#b9dbe6', 'text-halo-color': 'rgba(4,18,29,.5)', 'text-halo-width': 1 } },
    { id: 'l-town', type: 'symbol', source: 'omt', 'source-layer': 'place', minzoom: 6, filter: ['in', ['get', 'class'], ['literal', ['city', 'town', 'village', 'island']]], layout: { 'text-field': t, 'text-font': ['Noto Sans Regular'], 'text-size': ['match', ['get', 'class'], 'city', 14, 'town', 12, 11], 'symbol-sort-key': ['get', 'rank'] }, paint: halo },
    { id: 'l-country', type: 'symbol', source: 'omt', 'source-layer': 'place', maxzoom: 7, filter: ['==', ['get', 'class'], 'country'], layout: { 'text-field': t, 'text-font': ['Noto Sans Bold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 1, 9, 5, 15], 'text-max-width': 7, 'symbol-sort-key': ['get', 'rank'] }, paint: { ...halo, 'text-opacity': .85 } },
  ]
  return {
    version: 8, projection: { type: 'globe' }, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf', transition: { duration: 200, delay: 0 },
    sky: { 'sky-color': '#0b4a6b', 'horizon-color': '#5fb4d0', 'fog-color': '#0a2a3d', 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, .8, 7, 0] },
    sources: {
      bluemarble: { type: 'raster', tileSize: 256, maxzoom: 8, tiles: ['https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_ShadedRelief_Bathymetry/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg'], attribution: 'NASA GIBS' },
      s2: { type: 'raster', tileSize: 256, maxzoom: 14, tiles: ['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2024_3857/default/g/{z}/{y}/{x}.jpg'], attribution: '<a href="https://cloudless.eox.at">Sentinel-2 cloudless by EOX</a> (Copernicus 2024)' },
      omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
    }, layers,
  }
}
/** Bandera roja con franja blanca: «buceador sumergido». */
export function diverFlag(px = 48) {
  const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d')!, w = px * .7, h = px * .5, x = px * .15, y = px * .12
  g.strokeStyle = '#fff'; g.lineWidth = px * .07; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x, px * .93); g.stroke()
  g.fillStyle = '#e0342b'; g.fillRect(x, y, w, h); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.strokeStyle = '#fff'; g.lineWidth = px * .13; g.beginPath(); g.moveTo(x - 4, y - 3); g.lineTo(x + w + 4, y + h + 3); g.stroke(); g.restore()
  return g.getImageData(0, 0, px, px)
}
