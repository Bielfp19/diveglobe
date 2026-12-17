import { useEffect, useRef } from 'react'
import { AttributionControl, LngLatBounds, Map as MLMap } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { useStore } from '../store'
import { mapStyle } from '../lib/mapStyle'
import { greatCircle } from '../lib/geo'

/** Un trozo de globo con los puntos de un regalo, unidos por la ruta en el orden en que se bucearon. Quieto: es para mirar. */
export function GiftMap({ points, label }: { points: [number, number][]; label: string }) {
  const box = useRef<HTMLDivElement>(null), lang = useStore(s => s.lang), key = points.map(p => p.join()).join(';')
  useEffect(() => {
    if (!box.current || !points.length) return
    const m = new MLMap({ container: box.current, style: mapStyle(lang), center: points[0], zoom: 4, interactive: false, attributionControl: false, fadeDuration: 0 })
    m.addControl(new AttributionControl({ compact: true, customAttribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }), 'bottom-left')
    const line = points.slice(1).flatMap((p, i) => greatCircle(points[i], p))
    m.on('load', () => {
      m.addSource('route', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: line.length ? line : points } } })
      m.addSource('dots', { type: 'geojson', data: { type: 'FeatureCollection', features: points.map(c => ({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: c } })) } })
      m.addLayer({ id: 'route-c', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#0b1a20', 'line-width': 7 } })
      m.addLayer({ id: 'route', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffd426', 'line-width': 3.5 } })
      m.addLayer({ id: 'dots', type: 'circle', source: 'dots', paint: { 'circle-radius': 8, 'circle-color': '#ff5126', 'circle-stroke-color': '#0b1a20', 'circle-stroke-width': 3.5 } })
    })
    const b = points.reduce((x, p) => x.extend(p), new LngLatBounds(points[0], points[0]))
    m.fitBounds(b, { padding: 56, maxZoom: 8.5, duration: 0 })
    return () => m.remove()
  }, [key, lang])
  return <div ref={box} className="giftmap" role="img" aria-label={label} />
}
