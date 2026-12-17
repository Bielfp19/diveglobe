// Explorar por zonas: islas, cabos y mares con nombre (zones.json), cada una con sus mejores puntos dentro.
import type { Site } from '../types'
import type { Zone } from './data'
import { km } from './geo'

/** Radio de una zona según el zoom con que se enseña (Medes, zoom 13: 2 km; un mar, zoom 6: 300 km). */
export const zoneKm = (z: Zone) => Math.min(400, 20000 / 2 ** z.z)
/** Lo conocido de un punto: con artículo, con muchos días en Diveboard o con censos. */
export const fame = (x: Site) => (x.wiki ? 3 : 0) + Math.log2(1 + (x.days ?? 0)) + (x.surveys ? 1 : 0)

export interface Spot { z: Zone; sites: Site[]; cc: string; score: number }

/** Los puntos de una zona (sin arrecifes de mapa), del más conocido al menos. */
export function zoneSites(z: Zone, sites: Site[]): Site[] {
  const r = zoneKm(z), dLat = r / 111
  return sites.filter(s => s.tier !== 'feature' && Math.abs(s.lat - z.lat) <= dLat && km(z.lat, z.lon, s.lat, s.lon) <= r).sort((a, b) => fame(b) - fame(a) || a.name.localeCompare(b.name))
}
/** El país de la mayoría de sus puntos. */
export function zoneCc(l: Site[]) {
  const n = new Map<string, number>(); for (const s of l) if (s.cc) n.set(s.cc, (n.get(s.cc) ?? 0) + 1)
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ''
}
/** Todas las zonas que tienen al menos `min` puntos, con la fama de sus cinco mejores. */
export function spots(zones: Zone[], sites: Site[], min = 3): Spot[] {
  return zones.flatMap(z => { const l = zoneSites(z, sites); return l.length < min ? [] : [{ z, sites: l, cc: zoneCc(l), score: l.slice(0, 5).reduce((a, s) => a + fame(s), 0) }] })
}
/** Por descubrir: `n` zonas de países donde aún no has bajado, más a menudo las más conocidas, sin dos del mismo país. */
export function discover(all: Spot[], been: Set<string>, n: number, rnd = Math.random): Spot[] {
  const pool = all.filter(x => x.cc && !been.has(x.cc)).sort((a, b) => b.score - a.score), out: Spot[] = [], cc = new Set<string>()
  while (out.length < n && pool.length) { const x = pool.splice(Math.floor(rnd() ** 2 * pool.length), 1)[0]; if (!cc.has(x.cc)) { cc.add(x.cc); out.push(x) } }
  return out
}
/** Llévame a una zona: cualquiera, pesando por lo conocida que es, y nunca la que ya se mira. */
export function anyZone(all: Spot[], not?: string, rnd = Math.random): Spot | undefined {
  const l = all.filter(x => x.z.q !== not), sum = l.reduce((a, x) => a + 1 + x.score, 0); let k = rnd() * sum
  for (const x of l) { k -= 1 + x.score; if (k < 0) return x }
  return l.at(-1)
}
