import type { Dive, Site } from '../types'
import { km, validCoord } from './geo'
export interface Spot { key: string; lat: number; lon: number; site?: Site; dives: Dive[] }
export interface Trip { id: string; cc: string; from: string; to: string; spots: Spot[]; dives: Dive[]; lat: number; lon: number }

export function located(dives: Dive[], byId: Map<string, Site>) {
  return dives.flatMap(d => { const site = d.siteId ? byId.get(d.siteId) : undefined, lat = d.lat ?? site?.lat, lon = d.lon ?? site?.lon; return validCoord(lat, lon) ? [{ d, site, lat: lat!, lon: lon! }] : [] }).sort((a, b) => a.d.date.localeCompare(b.d.date))
}
export function spotsOf(dives: Dive[], byId: Map<string, Site>): Spot[] {
  const m = new Map<string, Spot>()
  for (const { d, site, lat, lon } of located(dives, byId)) { const key = site?.id ?? `${lat.toFixed(3)},${lon.toFixed(3)}`, s = m.get(key); if (s) s.dives.push(d); else m.set(key, { key, lat, lon, site, dives: [d] }) }
  return [...m.values()]
}
/** Un viaje: inmersiones seguidas, con menos de 12 días entre ellas y a menos de 600 km. */
export function tripsOf(dives: Dive[], byId: Map<string, Site>): Trip[] {
  const out: Trip[] = []
  for (const p of located(dives, byId)) {
    const t = out.at(-1), gap = t ? (Date.parse(p.d.date.slice(0, 10)) - Date.parse(t.to)) / 864e5 : Infinity
    if (t && gap <= 12 && km(t.lat, t.lon, p.lat, p.lon) < 600) { t.dives.push(p.d); t.to = p.d.date.slice(0, 10) }
    else out.push({ id: p.d.id, cc: p.site?.cc ?? '', from: p.d.date.slice(0, 10), to: p.d.date.slice(0, 10), spots: [], dives: [p.d], lat: p.lat, lon: p.lon })
  }
  for (const t of out) { t.spots = spotsOf(t.dives, byId); t.lat = t.spots.reduce((s, x) => s + x.lat, 0) / t.spots.length; t.cc ||= t.spots.find(s => s.site?.cc)?.site?.cc ?? '' }
  return out.reverse()
}
/** Lo que has vivido en un punto. `seen` cuenta en cuántas inmersiones viste cada animal. */
export function siteStats(dives: Dive[]) {
  const nums = (k: 'maxDepth' | 'temp' | 'duration') => dives.map(d => d[k]).filter((x): x is number => x !== undefined)
  const depths = nums('maxDepth'), temps = nums('temp'), mins = nums('duration'), seen = new Map<string, number>()
  for (const d of dives) for (const s of new Set(d.species)) seen.set(s, (seen.get(s) ?? 0) + 1)
  return { count: dives.length, minutes: mins.reduce((a, b) => a + b, 0), deepest: depths.length ? Math.max(...depths) : undefined, avgDepth: depths.length ? depths.reduce((a, b) => a + b, 0) / depths.length : undefined, avgMin: mins.length ? mins.reduce((a, b) => a + b, 0) / mins.length : undefined, temps: temps.length ? [Math.min(...temps), Math.max(...temps)] as const : undefined, seen: [...seen].sort((a, b) => b[1] - a[1]) }
}
