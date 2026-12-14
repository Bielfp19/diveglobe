import { useEffect, useMemo, useRef } from 'react'
import { AttributionControl, Map as MLMap, setWorkerUrl, type GeoJSONSource } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { useStore, visible } from '../store'
import { CHART_LAYERS, SAT_LAYERS, diverFlag, label, mapStyle } from '../lib/mapStyle'
import { greatCircle, validCoord } from '../lib/geo'
import type { Site } from '../types'

setWorkerUrl(workerUrl)
const COLOR: any = ['match', ['get', 't'], 'dive', '#ffc933', 'diveboard', '#ff8b4a', 'survey', '#62d9c7', 'custom', '#ff6fb5', '#9db9c9']
const size = (a: number, b: number, c: number): any => ['interpolate', ['exponential', 1.4], ['zoom'], 0, ['match', ['get', 't'], 'feature', a * .6, a], 6, ['match', ['get', 't'], 'feature', b * .65, b], 13, c]
const fc = (features: any[]) => ({ type: 'FeatureCollection' as const, features })
const feat = (s: Site) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [s.lon, s.lat] }, properties: { id: s.id, t: s.tier, n: s.name, r: s.tier === 'dive' || s.tier === 'custom' ? 0 : s.tier === 'feature' ? 2 : 1 } })
const home = () => Math.log2(Math.min(innerWidth * .9, innerHeight * .86) / 141)
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function Globe() {
  const box = useRef<HTMLDivElement>(null), map = useRef<MLMap | null>(null), ready = useRef(false), spin = useRef(true)
  const { sites, custom, filters, dives, byId, site, fly, base, lang, route, panel } = useStore()
  const dived = useMemo(() => new Set(dives.map(d => d.siteId).filter(Boolean) as string[]), [dives])
  const shown = useMemo(() => visible([...custom, ...sites], filters, dived), [sites, custom, filters, dived])
  const pos = useMemo(() => dives.flatMap(d => { const s = d.siteId ? byId.get(d.siteId) : undefined, lat = d.lat ?? s?.lat, lon = d.lon ?? s?.lon; return validCoord(lat, lon) ? [{ d, lat: lat!, lon: lon! }] : [] }).sort((a, b) => a.d.date.localeCompare(b.d.date)), [dives, byId])

  const draw = useRef(() => {}); draw.current = () => {
    const m = map.current; if (!m || !ready.current) return
    ;(m.getSource('sites') as GeoJSONSource).setData(fc(shown.map(feat)) as any)
    const at = new Map<string, any>(); for (const p of pos) { const k = p.d.siteId ?? `${p.lat.toFixed(3)},${p.lon.toFixed(3)}`, o = at.get(k); if (o) o.properties.c++; else at.set(k, { type: 'Feature', geometry: { type: 'Point', coordinates: [p.lon, p.lat] }, properties: { c: 1, dive: p.d.id, site: p.d.siteId ?? '' } }) }
    ;(m.getSource('dives') as GeoJSONSource).setData(fc([...at.values()]) as any)
    const seg = route ? pos.slice(1).flatMap((p, i) => { const q = pos[i]; return Math.hypot(p.lat - q.lat, p.lon - q.lon) < .02 ? [] : [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: greatCircle([q.lon, q.lat], [p.lon, p.lat]) } }] }) : []
    ;(m.getSource('route') as GeoJSONSource).setData(fc(seg) as any)
    ;(m.getSource('sel') as GeoJSONSource).setData(fc(site ? [feat(site)] : []) as any)
    for (const l of CHART_LAYERS) m.setLayoutProperty(l, 'visibility', base === 'chart' ? 'visible' : 'none')
    for (const l of SAT_LAYERS) m.setLayoutProperty(l, 'visibility', base === 'chart' ? 'none' : 'visible')
    const dark = base === 'chart'
    for (const l of ['l-sea', 'l-town', 'l-country']) { m.setLayoutProperty(l, 'text-field', label(lang)); m.setPaintProperty(l, 'text-color', dark ? (l === 'l-sea' ? '#2d6480' : '#2b3336') : l === 'l-sea' ? '#b9dbe6' : '#eaf4f6'); m.setPaintProperty(l, 'text-halo-color', dark ? 'rgba(250,246,228,.8)' : 'rgba(4,18,29,.8)') }
    m.setPaintProperty('border', 'line-color', dark ? '#b8256e' : '#dfeaec')
    m.setPaintProperty('site-name', 'text-color', dark ? '#1d2b31' : '#fff'); m.setPaintProperty('site-name', 'text-halo-color', dark ? 'rgba(250,246,228,.9)' : 'rgba(4,18,29,.9)')
    m.setPaintProperty('site-dot', 'circle-stroke-color', dark ? '#1d2b31' : 'rgba(4,18,29,.75)')
  }

  useEffect(() => {
    const m = new MLMap({ container: box.current!, style: mapStyle(useStore.getState().lang), center: [18, 22], zoom: home(), minZoom: .3, maxZoom: 17, attributionControl: false, dragRotate: false, pitchWithRotate: false, fadeDuration: 150 })
    map.current = m; if (import.meta.env.DEV) (window as any).__map = m
    m.addControl(new AttributionControl({ compact: true, customAttribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }), 'bottom-left')
    if (innerWidth < 900) m.once('idle', () => box.current?.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'))
    m.touchZoomRotate.disableRotation()
    const stop = () => { spin.current = false }
    for (const e of ['mousedown', 'touchstart', 'wheel'] as const) m.getCanvas().addEventListener(e, stop, { passive: true })
    m.on('style.load', () => {
      m.addImage('flag', diverFlag(), { pixelRatio: 2 })
      for (const s of ['sites', 'route', 'dives', 'sel']) m.addSource(s, { type: 'geojson', data: fc([]) as any, ...(s === 'sites' ? { attribution: 'DiveGlobe (ODbL)' } : {}) })
      m.addLayer({ id: 'site-glow', type: 'circle', source: 'sites', maxzoom: 9, filter: ['!=', ['get', 't'], 'feature'], paint: { 'circle-color': COLOR, 'circle-radius': size(3.4, 9, 12), 'circle-blur': 1, 'circle-opacity': ['interpolate', ['linear'], ['zoom'], 0, .28, 8, .4, 9, 0] } })
      m.addLayer({ id: 'site-dot', type: 'circle', source: 'sites', layout: { 'circle-sort-key': ['-', 2, ['get', 'r']] }, paint: { 'circle-color': COLOR, 'circle-radius': size(1.15, 3.4, 8), 'circle-opacity': ['interpolate', ['linear'], ['zoom'], 0, ['match', ['get', 't'], 'feature', .45, .95], 8, 1], 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 4, 0, 8, 1.2], 'circle-stroke-color': 'rgba(4,18,29,.75)' } })
      m.addLayer({ id: 'route', type: 'line', source: 'route', layout: { 'line-cap': 'round' }, paint: { 'line-color': '#fff', 'line-opacity': .65, 'line-width': 1.4, 'line-dasharray': [1, 2.5] } })
      m.addLayer({ id: 'site-name', type: 'symbol', source: 'sites', minzoom: 8.5, layout: { 'text-field': ['get', 'n'], 'text-font': ['Noto Sans Regular'], 'text-size': 12, 'text-offset': [0, 1.5], 'text-anchor': 'top', 'text-max-width': 9, 'text-optional': true, 'symbol-sort-key': ['get', 'r'] }, paint: { 'text-color': '#fff', 'text-halo-color': 'rgba(4,18,29,.9)', 'text-halo-width': 1.4 } })
      m.addLayer({ id: 'sel', type: 'circle', source: 'sel', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 0, 8, 12, 17], 'circle-color': 'transparent', 'circle-stroke-color': '#fff', 'circle-stroke-width': 2.5 } })
      m.addLayer({ id: 'dives', type: 'symbol', source: 'dives', layout: { 'icon-image': 'flag', 'icon-anchor': 'bottom-left', 'icon-offset': [-4, 2], 'icon-allow-overlap': true, 'icon-size': ['interpolate', ['linear'], ['zoom'], 0, .7, 8, 1.15], 'text-field': ['case', ['>', ['get', 'c'], 1], ['to-string', ['get', 'c']], ''], 'text-font': ['Noto Sans Bold'], 'text-size': 11, 'text-offset': [1.9, -1.4], 'text-optional': true }, paint: { 'text-color': '#fff', 'text-halo-color': '#04121d', 'text-halo-width': 1.4 } })
      ready.current = true; draw.current()
    })
    const pick = (p: { x: number; y: number }) => { const r = 9, f = m.queryRenderedFeatures([[p.x - r, p.y - r], [p.x + r, p.y + r]], { layers: ['dives', 'site-dot', 'site-name'] }); const d = (x: any) => { const q = m.project(x.geometry.coordinates); return Math.hypot(q.x - p.x, q.y - p.y) }; return f.sort((a, b) => (a.layer.id === 'dives' ? -50 : 0) - (b.layer.id === 'dives' ? -50 : 0) || d(a) - d(b)) }
    m.on('click', e => {
      const st = useStore.getState(); if (st.picking) return
      const f = pick(e.point); if (!f.length) return
      const near = new Set(f.map(x => x.properties.id ?? x.properties.dive))
      if (near.size > 2 && m.getZoom() < 9) return st.go(e.lngLat.lat, e.lngLat.lng, Math.min(m.getZoom() + 3, 10.5))
      const p = f[0].properties, s = st.byId.get(p.id ?? p.site); if (s) st.select(s, m.getZoom() < 8); else if (p.dive) st.open('log')
    })
    m.on('mousemove', e => { m.getCanvas().style.cursor = ready.current && pick(e.point).length ? 'pointer' : '' })
    m.on('moveend', () => { const c = m.getCenter(); useStore.getState().set({ center: [c.lat, c.lng] }) })
    let raf = 0, last = 0; const tick = (t: number) => { if (spin.current && ready.current && last && !still()) { const c = m.getCenter(); m.jumpTo({ center: [c.lng - (t - last) * .0028, c.lat] }) } last = t; if (spin.current) raf = requestAnimationFrame(tick) }; raf = requestAnimationFrame(tick)
    const zoom = (e: Event) => { stop(); const k = (e as CustomEvent).detail; if (k === 0) m.flyTo({ center: m.getCenter(), zoom: home() }); else m.easeTo({ zoom: m.getZoom() + k }) }
    addEventListener('globe-zoom', zoom)
    return () => { cancelAnimationFrame(raf); removeEventListener('globe-zoom', zoom); m.remove(); map.current = null; ready.current = false }
  }, [])
  useEffect(() => draw.current(), [shown, pos, site, base, lang, route])
  useEffect(() => {
    const m = map.current; if (!m || !fly) return; spin.current = false
    const wide = innerWidth >= 720, padding = panel ? wide ? { left: 420, right: 0, top: 0, bottom: 0 } : { left: 0, right: 0, top: 0, bottom: innerHeight * .5 } : { left: 0, right: 0, top: 0, bottom: 0 }
    m.flyTo({ center: [fly.lon, fly.lat], zoom: Math.max(fly.zoom, 0), padding, speed: 1.1, curve: 1.5, maxDuration: 5000, animate: !still() })
  }, [fly])
  return <div ref={box} className="globe" role="application" aria-label="DiveGlobe" />
}
