import { useEffect, useMemo, useRef } from 'react'
import { AttributionControl, Map as MLMap, Marker, setWorkerUrl, type GeoJSONSource } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { country, MINE, signedOut, useStore, visible } from '../store'
import { CHART_LAYERS, SAT_LAYERS, label, mapStyle } from '../lib/mapStyle'
import { greatCircle, km } from '../lib/geo'
import { spotsOf, type Spot } from '../lib/trips'
import { thumbUrl } from '../lib/media'
import type { Site } from '../types'

setWorkerUrl(workerUrl)
/** El mundo por descubrir va en tonos fríos; lo tuyo es lo único cálido. */
const COLOR: any = ['match', ['get', 't'], 'dive', '#a5fff4', 'diveboard', '#6cc4ff', 'survey', '#63dba8', 'custom', '#ffc933', '#86a5b8']
const radius = (a: number, b: number, c: number): any => ['interpolate', ['exponential', 1.4], ['zoom'], 0, ['match', ['get', 't'], 'feature', a * .5, a], 6, ['match', ['get', 't'], 'feature', b * .65, b], 13, c]
const fc = (features: any[]) => ({ type: 'FeatureCollection' as const, features })
const feat = (s: Site) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [s.lon, s.lat] }, properties: { id: s.id, t: s.tier, n: s.name, r: s.tier === 'dive' || s.tier === 'custom' ? 0 : s.tier === 'feature' ? 2 : 1 } })
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const home = () => Math.log2(Math.min(innerWidth * .9, innerHeight * .86) / 141)
/** Tu sitio en el mundo: el punto donde más has bajado. */
export function homeOf(dives: { siteId?: string; lat?: number; lon?: number }[], byId: Map<string, Site>): [number, number] | null {
  const n = new Map<string, number>(); for (const d of dives) if (d.siteId && byId.has(d.siteId)) n.set(d.siteId, (n.get(d.siteId) ?? 0) + 1)
  const top = [...n].sort((a, b) => b[1] - a[1])[0]; if (top) { const x = byId.get(top[0])!; return [x.lat, x.lon] }
  const g = dives.find(d => d.lat !== undefined && d.lon !== undefined); return g ? [g.lat!, g.lon!] : null
}

/** Agrupa lugares propios que se tocarían en pantalla a este zoom. */
function bunch(spots: Spot[], zoom: number, pitch: number, sel?: string): Spot[][] {
  const gap = 56 / (512 * 2 ** zoom / 360), flat = Math.cos(pitch * Math.PI / 180), out: { x: number; y: number; s: Spot[] }[] = []
  for (const s of [...spots].sort((a, b) => +(b.key === sel) - +(a.key === sel) || b.dives.length - a.dives.length)) {
    const y = s.lat / Math.cos(s.lat * Math.PI / 180), g = out.find(o => (zoom < 10 || o.s[0].key !== sel) && Math.hypot(o.x - s.lon, (o.y - y) * flat) < gap)
    if (g) g.s.push(s); else out.push({ x: s.lon, y, s: [s] })
  }
  return out.map(o => o.s)
}

/** En la bola: «12 imm.»; las líneas entre inmersiones se apagan al acercarse a un punto. */
const WORD = { ca: 'imm.', es: 'inm.', en: 'dives' } as const, DIVES = { ca: 'immersions', es: 'inmersiones', en: 'dives' } as const
export function Globe() {
  const box = useRef<HTMLDivElement>(null), wrap = useRef<HTMLDivElement>(null), map = useRef<MLMap | null>(null), ready = useRef(false), spin = useRef(true), medals = useRef<Marker[]>([])
  const { sites, custom, filters, dives, byId, site, fly, base, lang, route, panel, media, play, friends, friendId, here, status } = useStore(), aimed = useRef(false)
  const out = signedOut(useStore(s => s.net)), own = out ? [] : dives
  const dived = useMemo(() => new Set(own.map(d => d.siteId).filter(Boolean) as string[]), [own])
  const shown = useMemo(() => visible([...custom, ...sites], filters, dived), [sites, custom, filters, dived])
  const spots = useMemo(() => spotsOf(own, byId), [own, byId])
  const focus = !out && (MINE.includes(panel) || panel === 'dive' || play !== null)
  const mineAt = useMemo(() => new Set(spots.map(s => s.key)), [spots])
  const theirs = useMemo(() => out ? [] : friends.filter(f => f.shown || (panel === 'friend' && f.id === friendId)).flatMap(f => spotsOf(f.dives, byId).map(p => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lon, p.lat] }, properties: { m: mineAt.has(p.key) ? 1 : 0, f: f.id, id: p.site?.id ?? '', c: f.color, l: f.name.trim().slice(0, 1).toUpperCase(), on: panel !== 'friend' || f.id === friendId ? 1 : .25 } }))), [out, friends, byId, panel, friendId, mineAt])

  const drawMedals = useRef(() => {}); drawMedals.current = () => {
    const m = map.current; if (!m || !ready.current) return
    medals.current.forEach(x => x.remove()); medals.current = []
    const z = m.getZoom()
    for (const g of bunch(spots, Math.round(z * 2) / 2, m.getPitch(), site?.id)) {
      const all = g.flatMap(s => s.dives), one = g.length === 1 ? g[0] : null, keys = new Set(g.map(s => s.key)), ids = new Set(all.map(d => d.id))
      const pic = media.find(x => x.thumb && ((x.siteId && keys.has(x.siteId)) || (x.diveId && ids.has(x.diveId)))), deep = Math.max(0, ...all.map(d => d.maxDepth ?? 0))
      const name = one ? one.site?.name ?? one.dives[0].name : z >= 8 ? `${g[0].site?.name ?? g[0].dives[0].name} +${g.length - 1}` : [...new Set(g.map(s => s.site?.cc).filter(Boolean))].map(c => country(c!, lang)).slice(0, 2).join(', ')
      const b = document.createElement('button'); b.className = `medal ${z < 4 ? 'far' : ''} ${site && keys.has(site.id) ? 'on' : ''}`; b.setAttribute('aria-label', `${name}: ${all.length} ${DIVES[lang]}`)
      const face = document.createElement('span'); face.className = 'face'
      const many = all.length > 1, unit = (x: string) => { const u = document.createElement('small'); u.textContent = x; face.append(u) }
      if (pic?.thumb) { const i = document.createElement('img'); i.src = thumbUrl(pic.thumb); i.alt = ''; face.append(i) } else if (many) { face.classList.add('n'); face.textContent = String(all.length); unit(WORD[lang]) } else if (deep) { face.textContent = String(Math.round(deep)); unit('m') }
      b.append(face); if (many && pic?.thumb) { const n = document.createElement('i'); n.textContent = String(all.length); b.append(n) }
      if (z >= 4 && name) { const t = document.createElement('b'); t.textContent = name; b.append(t) }
      b.onclick = e => {
        e.stopPropagation(); spin.current = false; const st = useStore.getState(); if (st.picking) return
        if (one) return one.site ? st.select(one.site, z < 10) : st.openDive(one.dives[0].id)
        const lons = g.map(s => s.lon), lats = g.map(s => s.lat)
        m.fitBounds([Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)], { padding: { top: 130, bottom: 110, left: st.panel && innerWidth >= 720 ? 520 : 70, right: 80 }, maxZoom: 13, duration: still() ? 0 : 1800 })
      }
      const c = one ?? { lon: g.reduce((a, s) => a + s.lon, 0) / g.length, lat: g.reduce((a, s) => a + s.lat, 0) / g.length }
      medals.current.push(new Marker({ element: b, anchor: 'center', opacityWhenCovered: '0' }).setLngLat([c.lon, c.lat]).addTo(m))
    }
    untangle()
  }
  /** Esconde los nombres que pisarían otro medallón; vuelven al pasar por encima. */
  const untangle = () => {
    const m = map.current; if (!m) return
    const all = medals.current.map(x => ({ p: m.project(x.getLngLat()), t: x.getElement().querySelector<HTMLElement>(':scope > b'), on: x.getElement().classList.contains('on') })).sort((a, b) => +b.on - +a.on), used: { x: number; y: number; w: number; h: number }[] = []
    for (const a of all) used.push({ x: a.p.x, y: a.p.y, w: 27, h: 27 })
    all.forEach((a, i) => {
      if (!a.t) return; const r = { x: a.p.x, y: a.p.y + 37, w: a.t.offsetWidth / 2, h: 9 }
      const hit = used.some((u, k) => k !== i && Math.abs(u.x - r.x) < u.w + r.w && Math.abs(u.y - r.y) < u.h + r.h); a.t.classList.toggle('hid', hit); if (!hit) used.push(r)
    })
  }

  const draw = useRef(() => {}); draw.current = () => {
    const m = map.current; if (!m || !ready.current) return
    ;(m.getSource('sites') as GeoJSONSource).setData(fc(shown.map(feat)) as any)
    const seg = route || play !== null ? spots.length < 2 ? [] : [...spots].sort((a, b) => a.dives[0].date.localeCompare(b.dives[0].date)).slice(1).flatMap((p, i, all) => { const q = i ? all[i - 1] : [...spots].sort((a, b) => a.dives[0].date.localeCompare(b.dives[0].date))[0]; return km(p.lat, p.lon, q.lat, q.lon) < 3 ? [] : [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: greatCircle([q.lon, q.lat], [p.lon, p.lat]) } }] }) : []
    ;(m.getSource('route') as GeoJSONSource).setData(fc(seg) as any)
    ;(m.getSource('sel') as GeoJSONSource).setData(fc(site ? [feat(site)] : []) as any)
    ;(m.getSource('theirs') as GeoJSONSource).setData(fc(theirs) as any)
    ;(m.getSource('here') as GeoJSONSource).setData(fc(here ? [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [here.lon, here.lat] } }] : []) as any)
    const chart = base === 'chart', k = focus ? .22 : 1
    for (const l of CHART_LAYERS) m.setLayoutProperty(l, 'visibility', chart ? 'visible' : 'none')
    for (const l of SAT_LAYERS) m.setLayoutProperty(l, 'visibility', chart ? 'none' : 'visible')
    for (const l of ['l-sea', 'l-town', 'l-country']) { m.setLayoutProperty(l, 'text-field', label(lang)); m.setPaintProperty(l, 'text-color', chart ? (l === 'l-sea' ? '#2d6480' : '#2b3336') : l === 'l-sea' ? '#a9dfec' : '#eaf4f6'); m.setPaintProperty(l, 'text-halo-color', chart ? 'rgba(250,246,228,.8)' : 'rgba(4,18,29,.7)') }
    m.setPaintProperty('border', 'line-color', chart ? '#b8256e' : '#dfeaec')
    m.setPaintProperty('site-name', 'text-color', chart ? '#1d2b31' : '#fff'); m.setPaintProperty('site-name', 'text-halo-color', chart ? 'rgba(250,246,228,.9)' : 'rgba(4,18,29,.9)')
    m.setPaintProperty('site-dot', 'circle-stroke-color', chart ? '#12303d' : 'rgba(4,18,29,.8)')
    m.setPaintProperty('site-dot', 'circle-opacity', ['interpolate', ['linear'], ['zoom'], 0, ['match', ['get', 't'], 'feature', .3 * k, .75 * k], 5, ['match', ['get', 't'], 'feature', .6 * k, k], 9, focus ? .5 : 1])
    m.setPaintProperty('plankton', 'heatmap-opacity', ['interpolate', ['linear'], ['zoom'], 0, chart ? .5 * k : .85 * k, 3, .6 * k, 4.6, 0])
    wrap.current?.classList.toggle('flat', chart)
    drawMedals.current()
  }

  useEffect(() => {
    const m = new MLMap({ container: box.current!, style: mapStyle(useStore.getState().lang), center: [40, 12], zoom: home(), minZoom: .3, maxZoom: 18.5, maxPitch: 70, attributionControl: false, fadeDuration: 150 })
    map.current = m; if (import.meta.env.DEV || location.port === '4179') (window as any).__map = m
    m.addControl(new AttributionControl({ compact: true, customAttribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }), 'bottom-left')
    m.once('idle', () => box.current?.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'))
    let byHand = -1e9; const stop = () => { spin.current = false; byHand = performance.now() }
    for (const e of ['mousedown', 'touchstart', 'touchmove', 'wheel'] as const) m.getCanvas().addEventListener(e, stop, { passive: true })
    m.on('style.load', () => {
      for (const s of ['sites', 'sel', 'theirs', 'here']) m.addSource(s, { type: 'geojson', data: fc([]) as any, ...(s === 'sites' ? { attribution: 'DiveGlobe (ODbL)' } : {}) })
      m.addSource('route', { type: 'geojson', lineMetrics: true, data: fc([]) as any })
      m.addLayer({ id: 'plankton', type: 'heatmap', source: 'sites', maxzoom: 4.6, paint: { 'heatmap-weight': ['match', ['get', 't'], 'feature', .12, .6], 'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 0, 5, 4, 18], 'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 0, .35, 4, .8], 'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'], 0, 'rgba(60,170,205,0)', .12, 'rgba(70,185,215,.22)', .45, 'rgba(84,208,222,.4)', 1, 'rgba(120,236,232,.58)'] } })
      m.addLayer({ id: 'site-dot', type: 'circle', source: 'sites', layout: { 'circle-sort-key': ['-', 2, ['get', 'r']] }, paint: { 'circle-color': COLOR, 'circle-radius': radius(.8, 3.2, 8), 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 4, 0, 8, 1.4], 'circle-stroke-color': 'rgba(4,18,29,.8)' } })
      m.addLayer({ id: 'route-glow', type: 'line', source: 'route', layout: { 'line-cap': 'round' }, paint: { 'line-color': '#ffab2e', 'line-opacity': ['interpolate', ['linear'], ['zoom'], 0, .5, 5, .3, 8, 0], 'line-width': 7, 'line-blur': 7 } })
      m.addLayer({ id: 'route', type: 'line', source: 'route', layout: { 'line-cap': 'round' }, paint: { 'line-width': 1.8, 'line-opacity': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, .75, 8, 0], 'line-gradient': ['interpolate', ['linear'], ['line-progress'], 0, 'rgba(255,190,70,.25)', 1, '#ffe2a0'] } })
      m.addLayer({ id: 'site-name', type: 'symbol', source: 'sites', minzoom: 8.5, layout: { 'text-field': ['get', 'n'], 'text-font': ['Noto Sans Regular'], 'text-size': 12.5, 'text-offset': [0, 1.2], 'text-anchor': 'top', 'text-max-width': 9, 'text-optional': true, 'symbol-sort-key': ['get', 'r'] }, paint: { 'text-color': '#fff', 'text-halo-color': 'rgba(4,18,29,.9)', 'text-halo-width': 1.4 } })
      m.addLayer({ id: 'sel', type: 'circle', source: 'sel', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 0, 9, 12, 18], 'circle-color': 'transparent', 'circle-stroke-color': '#fff', 'circle-stroke-width': 2.5 } })
      // amigos: un redondel de su color con la inicial. Donde también has estado tú va al lado de tu medallón; de lejos, siempre, porque tus medallones agrupan.
      const ramp = (a: number[], b: number[]): any => ['interpolate', ['linear'], ['zoom'], 3.5, ['literal', a], 5.5, ['literal', b]]
      for (const [k, off] of [['', ramp([23, 18], [0, 0])], ['2', ramp([23, 18], [33, 25])]] as const) {
        const filter: any = ['==', ['get', 'm'], k ? 1 : 0]
        m.addLayer({ id: 'pal-dot' + k, type: 'circle', source: 'theirs', filter, paint: { 'circle-color': ['get', 'c'], 'circle-opacity': ['get', 'on'], 'circle-stroke-opacity': ['get', 'on'], 'circle-radius': ['interpolate', ['linear'], ['zoom'], 0, 6, 4, 10, 10, 14], 'circle-stroke-color': '#0b1a20', 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 0, 2, 6, 3], 'circle-translate': off } })
        m.addLayer({ id: 'pal-name' + k, type: 'symbol', source: 'theirs', filter, minzoom: 3, layout: { 'text-field': ['get', 'l'], 'text-font': ['Noto Sans Bold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 3, 11, 10, 17], 'text-allow-overlap': true, 'text-ignore-placement': true }, paint: { 'text-color': '#0b1a20', 'text-translate': off, 'text-opacity': ['get', 'on'] } })
      }
      m.addLayer({ id: 'here', type: 'circle', source: 'here', paint: { 'circle-radius': 9, 'circle-color': '#ff5126', 'circle-stroke-color': '#fff', 'circle-stroke-width': 4 } })
      ready.current = true; draw.current()
    })
    const d = (p: { x: number; y: number }, x: any) => { const q = m.project(x.geometry.coordinates); return Math.hypot(q.x - p.x, q.y - p.y) }
    const pick = (p: { x: number; y: number }) => { const r = 10; return m.queryRenderedFeatures([[p.x - r, p.y - r], [p.x + r, p.y + r]], { layers: ['site-dot', 'site-name'] }).sort((a, b) => d(p, a) - d(p, b)) }
    m.on('click', e => {
      const st = useStore.getState(); if (st.picking) return
      const pal = m.queryRenderedFeatures([[e.point.x - 4, e.point.y - 4], [e.point.x + 4, e.point.y + 4]], { layers: ['pal-dot', 'pal-dot2'] })[0]
      if (pal) { const p = pal.properties, x = st.byId.get(p.id); if (x && !(st.panel === 'site' && st.site?.id === x.id)) return st.select(x, m.getZoom() < 10); return st.set({ friendId: p.f, panel: 'friend', site: null }) }
      const f = pick(e.point); if (!f.length) return
      if (new Set(f.map(x => x.properties.id)).size > 2 && m.getZoom() < 9) return st.go(e.lngLat.lat, e.lngLat.lng, Math.min(m.getZoom() + 3, 10.5))
      const s = st.byId.get(f[0].properties.id); if (s) st.select(s, m.getZoom() < 10)
    })
    m.on('mousemove', e => { m.getCanvas().style.cursor = ready.current && (pick(e.point).length || m.queryRenderedFeatures(e.point, { layers: ['pal-dot', 'pal-dot2'] }).length) ? 'pointer' : '' })
    // el giro automático mueve el mapa en cada fotograma: ahí no se toca el estado ni se rehacen los medallones
    let self = false; const settle = () => { const c = m.getCenter(); useStore.getState().set({ center: [c.lat, c.lng] }) }; m.on('moveend', () => { if (!self) settle() })
    let last0 = ''; const redraw = () => { const k = `${Math.round(m.getZoom() * 2)}|${Math.round(m.getPitch() / 15)}`; if (k !== last0) { last0 = k; drawMedals.current() } }
    m.on('zoom', redraw); m.on('moveend', () => { if (self) return; last0 = ''; redraw() })
    m.on('zoomend', () => {
      const z = m.getZoom(), on = z > 10.5 && useStore.getState().base !== 'chart'
      if (!!m.getTerrain() !== on) m.setTerrain(on ? { source: 'dem', exaggeration: 1.4 } : null)
      if (z < 7 && m.getPitch() > 0 && !m.isMoving()) m.easeTo({ pitch: 0, bearing: 0, duration: 600 })
      // acercarse a ras de agua abre la vista de inmersión del punto más cercano
      const st = useStore.getState(); if (performance.now() - byHand > 1500 || z < 16.6 || st.picking || st.dip) return
      const c = m.getCenter(), near = visible([...st.custom, ...st.sites], st.filters, new Set()).filter(s => Math.abs(s.lat - c.lat) < .006).map(s => ({ s, k: km(c.lat, c.lng, s.lat, s.lon) })).filter(x => x.k < .4).sort((a, b) => a.k - b.k)[0]
      if (near) { st.select(near.s, false); st.set({ dip: { site: near.s, start: 0 } }); m.easeTo({ zoom: 15.5, duration: 0 }) }
    })
    // halo y volumen de la esfera: silueta calculada con la cámara de MapLibre (fov 36,87°)
    m.on('render', () => {
      const w = wrap.current; if (!w) return
      const z = m.getZoom(), o = Math.max(0, Math.min(1, (5.2 - z) / 1.7)); w.style.setProperty('--o', String(o)); if (!o) return
      const c = m.getCenter(), R = 512 * 2 ** z / (2 * Math.PI) / Math.cos(c.lat * Math.PI / 180), D = 1.5 * m.getCanvas().clientHeight, p = m.project(c)
      w.style.setProperty('--d', `${2 * D * Math.tan(Math.asin(R / (R + D)))}px`); w.style.setProperty('--x', `${p.x}px`); w.style.setProperty('--y', `${p.y}px`)
    })
    let raf = 0, last = 0; const tick = (t: number) => { if (spin.current && ready.current && last && !still() && !document.querySelector('dialog[open]')) { const c = m.getCenter(); self = true; m.jumpTo({ center: [c.lng - Math.min(60, t - last) * .0024, c.lat] }); self = false } last = t; if (spin.current) raf = requestAnimationFrame(tick); else if (ready.current) settle() }; raf = requestAnimationFrame(tick)
    const zoom = (e: Event) => { stop(); const k = (e as CustomEvent).detail; if (k === 0) m.flyTo({ center: m.getCenter(), zoom: home(), pitch: 0, bearing: 0, padding: { left: 0, right: 0, top: 0, bottom: 0 } }); else m.easeTo({ zoom: m.getZoom() + k }) }
    addEventListener('globe-zoom', zoom)
    return () => { cancelAnimationFrame(raf); removeEventListener('globe-zoom', zoom); medals.current = []; m.remove(); map.current = null; ready.current = false }
  }, [])
  useEffect(() => draw.current(), [shown, spots, site, base, lang, route, media, focus, play, theirs, here])
  // al llegar, el globo mira hacia ti: donde más has buceado o, si ya diste permiso a la ubicación, donde estás. Sin pedir nada.
  useEffect(() => {
    const m = map.current; if (status !== 'ready' || !m || aimed.current) return; aimed.current = true
    const free = () => { const s = useStore.getState(); return spin.current && !s.site && !s.panel && !s.errand && !s.guide && !s.fly }
    const at = homeOf(useStore.getState().dives, useStore.getState().byId); if (at) { if (free()) m.jumpTo({ center: [at[1], Math.max(-50, Math.min(50, at[0]))] }); return }
    navigator.permissions?.query({ name: 'geolocation' }).then(p => { if (p.state === 'granted') navigator.geolocation.getCurrentPosition(g => { if (free()) m.jumpTo({ center: [g.coords.longitude, Math.max(-50, Math.min(50, g.coords.latitude))] }) }, () => {}, { maximumAge: 36e5, timeout: 8000 }) }).catch(() => {})
  }, [status])
  useEffect(() => {
    const m = map.current; if (!m || !fly) return; spin.current = false
    const wide = innerWidth >= 720, padding = panel && play === null ? wide ? { left: 480, right: 0, top: 0, bottom: 0 } : { left: 0, right: 0, top: 0, bottom: innerHeight * .5 } : { left: 0, right: 0, top: 0, bottom: play !== null ? 120 : 0 }
    m.flyTo({ center: [fly.lon, fly.lat], zoom: Math.max(fly.zoom, 0), pitch: fly.pitch ?? 0, bearing: 0, padding, speed: 1.1, curve: 1.5, maxDuration: 5000, animate: !still() })
  }, [fly])
  return <div ref={wrap} className="planet"><div className="halo" aria-hidden="true" /><div ref={box} className="globe" role="application" aria-label="DiveGlobe" /><div className="shade" aria-hidden="true" /></div>
}
