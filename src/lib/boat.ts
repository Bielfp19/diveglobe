import type { Site } from '../types'
import { km } from './geo'
import { cellOf } from './data'

export function bearing(aLat: number, aLon: number, bLat: number, bLon: number) {
  const r = Math.PI / 180, y = Math.sin((bLon - aLon) * r) * Math.cos(bLat * r), x = Math.cos(aLat * r) * Math.sin(bLat * r) - Math.sin(aLat * r) * Math.cos(bLat * r) * Math.cos((bLon - aLon) * r)
  return (Math.atan2(y, x) / r + 360) % 360
}
const POINTS = { ca: ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'], es: ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'], en: ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] }
export const compass = (deg: number, l: keyof typeof POINTS) => POINTS[l][Math.round(deg / 45) % 8]
export const around = (sites: Site[], lat: number, lon: number, max = 8, reach = 40) => sites.filter(s => s.tier !== 'feature' && Math.abs(s.lat - lat) < reach / 110).map(s => ({ s, d: km(lat, lon, s.lat, s.lon), b: bearing(lat, lon, s.lat, s.lon) })).filter(x => x.d <= reach).sort((a, b) => a.d - b.d).slice(0, max)

export interface Hour { t: string; wave?: number; waveFrom?: number; wind?: number; gust?: number; windFrom?: number }
export interface Sea { at: number; lat: number; lon: number; temp?: number; hours: Hour[] }
const KEY = 'sea', saved = (): Sea[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') } catch { return [] } }
/** Última previsión guardada a menos de 25 km: sirve sin cobertura, y la pantalla dice de cuándo es. */
export const lastSea = (lat: number, lon: number) => saved().filter(x => km(lat, lon, x.lat, x.lon) < 25).sort((a, b) => b.at - a.at)[0] as Sea | undefined
export async function forecast(lat: number, lon: number, signal?: AbortSignal): Promise<Sea> {
  const q = `latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}&timezone=auto&forecast_days=4`, get = (u: string) => fetch(u, { signal }).then(r => r.ok ? r.json() : Promise.reject(new Error(String(r.status))))
  const [air, sea] = await Promise.all([get(`https://api.open-meteo.com/v1/forecast?${q}&hourly=wind_speed_10m,wind_gusts_10m,wind_direction_10m&wind_speed_unit=kn`), get(`https://marine-api.open-meteo.com/v1/marine?${q}&hourly=wave_height,wave_direction,sea_surface_temperature`).catch(e => { if (signal?.aborted) throw e; return null })])
  const h = air.hourly, w = sea && Math.hypot(sea.latitude - lat, sea.longitude - lon) < .35 ? sea.hourly : null, at = new Map<string, number>((w?.time ?? []).map((t: string, i: number) => [t, i])), v = (a: any, i?: number) => i === undefined ? undefined : a?.[i] ?? undefined
  const now = Math.floor((Date.now() + air.utc_offset_seconds * 1e3) / 36e5), from = h.time.findIndex((t: string) => Date.parse(t + 'Z') / 36e5 >= now)
  const out: Sea = { at: Date.now(), lat, lon, temp: v(w?.sea_surface_temperature, at.get(h.time[from])), hours: h.time.slice(from, from + 61).map((t: string, k: number) => { const i = from + k, j = at.get(t); return { t, wind: v(h.wind_speed_10m, i), gust: v(h.wind_gusts_10m, i), windFrom: v(h.wind_direction_10m, i), wave: v(w?.wave_height, j), waveFrom: v(w?.wave_direction, j) } }) }
  try { localStorage.setItem(KEY, JSON.stringify([out, ...saved().filter(x => km(lat, lon, x.lat, x.lon) > 8)].slice(0, 6))) } catch { /* sin espacio */ }
  return out
}

const tile = (lat: number, lon: number, z: number) => { const n = 2 ** z, s = Math.sin(lat * Math.PI / 180); return [Math.floor((lon + 180) / 360 * n), Math.floor((.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n)] }
/** Teselas que cubren `r` km alrededor, entre los zooms dados. */
export function tilesAround(lat: number, lon: number, r: number, z0: number, z1: number) {
  const dy = r / 110.6, dx = dy / Math.max(.15, Math.cos(lat * Math.PI / 180)), out: [number, number, number][] = []
  for (let z = z0; z <= z1; z++) { const [x0, y0] = tile(lat + dy, lon - dx, z), [x1, y1] = tile(lat - dy, lon + dx, z), n = 2 ** z; for (let x = x0; x <= x1; x++) for (let y = Math.max(0, y0); y <= Math.min(n - 1, y1); y++) out.push([z, (x % n + n) % n, y]) }
  return out
}

/** La zona va a una caché propia, que no caduca: el service worker recurre a ella cuando falla la red. */
export interface Zone { id: string; name: string; lat: number; lon: number; at: number; mb: number }
export const ZONE_KM = 10
export const zones = (): Zone[] => { try { return JSON.parse(localStorage.getItem('zones') ?? '[]') } catch { return [] } }
const keep = (z: Zone[]) => localStorage.setItem('zones', JSON.stringify(z))
export async function saveZone(name: string, lat: number, lon: number, sites: Site[], step: (p: number) => void, signal: AbortSignal): Promise<Zone> {
  const meta = 'https://tiles.openfreemap.org/planet', spec = await fetch(meta, { signal }).then(r => r.json()), id = `zone-${lat.toFixed(2)}_${lon.toFixed(2)}`, cells = new Set(sites.filter(s => km(lat, lon, s.lat, s.lon) < ZONE_KM * 2).map(s => cellOf(s.lat, s.lon)))
  const fill = (u: string, [z, x, y]: [number, number, number]) => u.replace('{z}', `${z}`).replace('{x}', `${x}`).replace('{y}', `${y}`)
  const urls = [meta, ...tilesAround(lat, lon, ZONE_KM, 6, 14).flatMap(t => [fill('https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2024_3857/default/g/{z}/{y}/{x}.jpg', t), fill(spec.tiles[0], t)]), ...tilesAround(lat, lon, ZONE_KM, 9, 12).map(t => fill('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png', t)),
    ...['Regular', 'Italic'].flatMap(f => [0, 256].map(a => `https://tiles.openfreemap.org/fonts/Noto Sans ${f}/${a}-${a + 255}.pbf`.replace(/ /g, '%20'))), ...[...cells].map(c => new URL(`${import.meta.env.BASE_URL}data/fauna/${c}.json`, location.href).href)]
  const box = await caches.open(id); let done = 0, bytes = 0, lost = 0
  const work = async () => { for (let u = urls.pop(); u; u = urls.pop()) { signal.throwIfAborted(); try { const r = await fetch(u, { signal }); if (r.ok) { bytes += (await r.clone().blob()).size; await box.put(u, r) } else if (r.status !== 404 && r.status !== 204) lost++ } catch (e) { if (signal.aborted) throw e; lost++ } step(++done / total) } }, total = urls.length
  try { await Promise.all(Array.from({ length: 6 }, work)); if (lost > total * .05) throw new Error('incomplete') } catch (e) { await caches.delete(id); throw e }
  const z = { id, name, lat, lon, at: Date.now(), mb: Math.round(bytes / 1e5) / 10 }; keep([z, ...zones().filter(x => x.id !== id)]); void navigator.storage?.persist?.(); return z
}
export async function dropZone(id: string) { await caches.delete(id); keep(zones().filter(z => z.id !== id)) }
