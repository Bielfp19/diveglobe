// Antes de guardar lo importado (archivos o grabaciones de pantalla): cada inmersión con sus puntos posibles,
// y las que ya estaban en el diario, señaladas y sin marcar.
import type { Dive, Site } from '../types'
import { isDuplicate, matchDive } from './logbook'
import { km, norm } from './geo'
import { tripSites } from './placeMedia'

export interface Draft {
  d: Dive
  /** Puntos posibles, el mejor primero. */
  c: Site[]
  /** El elegido: id de un punto, '' si falta elegir, '-' si se deja sin punto a propósito. */
  pick: string
  /** De dónde salen los puntos posibles. */
  why: 'set' | 'gps' | 'near' | 'name' | 'trip' | 'none'
  /** La inmersión del diario que ya es esta. */
  dup?: Dive
  on: boolean
}
interface Now { dives: Dive[]; sites: Site[]; byId: Map<string, Site>; search: (q: string, max?: number) => Site[] }
interface Opts { cc?: (i: number) => string | undefined; dup?: (d: Dive, i: number) => Dive | undefined }

/** Los puntos más cercanos a una posición, hasta `max` km. */
export function nearest(lat: number, lon: number, sites: Site[], n = 6, max = 40) {
  const dLat = max / 111
  return sites.filter(s => Math.abs(s.lat - lat) < dLat && s.tier !== 'feature').map(s => ({ s, k: km(lat, lon, s.lat, s.lon) })).filter(x => x.k <= max).sort((a, b) => a.k - b.k).slice(0, n).map(x => x.s)
}

export function drafts(incoming: Dive[], now: Now, o: Opts = {}): Draft[] {
  const seen: Dive[] = []
  return incoming.map((d, i) => {
    const dup = o.dup ? o.dup(d, i) : [...now.dives, ...seen].find(e => isDuplicate(e, d)); seen.push(d)
    const base = { d, dup, on: !dup }, cc = o.cc?.(i), here = (l: Site[]) => cc ? l.filter(s => s.cc === cc) : l
    const set = d.siteId ? now.byId.get(d.siteId) : undefined
    if (set) return { ...base, c: [set], pick: set.id, why: 'set' as const }
    const m = matchDive(d, now.sites)
    if (m.how === 'gps') {
      if (m.site) return { ...base, c: [m.site, ...m.candidates.filter(s => s !== m.site)], pick: m.site.id, why: 'gps' as const }
      // con GPS: a menos de 6 km se propone el más cercano; más lejos, los cercanos, para elegir
      if (m.candidates.length) return { ...base, c: m.candidates, pick: m.candidates[0].id, why: 'gps' as const }
      return { ...base, c: nearest(d.lat!, d.lon!, now.sites), pick: '', why: 'near' as const }
    }
    let c = here(m.candidates)
    if (!c.length && d.name) c = here(now.search(d.name, 12))
    // un solo candidato, o uno que se llama exactamente igual: ya elegido (se puede cambiar)
    const same = c.find(s => norm(s.name) === norm(d.name))
    if (c.length) return { ...base, c: same ? [same, ...c.filter(s => s !== same)] : c, pick: c.length === 1 ? c[0].id : same?.id ?? '', why: 'name' as const }
    // sin GPS ni nombre (un reloj sin señal): los puntos de esos mismos días
    const trip = tripSites(d.date, [...now.dives, ...incoming]).flatMap(id => now.byId.get(id) ?? []).slice(0, 6)
    return { ...base, c: trip, pick: trip.length === 1 ? trip[0].id : '', why: trip.length ? 'trip' as const : 'none' as const }
  })
}

/** Al elegir un punto, las demás del mismo día que aún no tienen se quedan con el mismo. */
export function choose(list: Draft[], i: number, site: Site | '-' | ''): Draft[] {
  const id = typeof site === 'string' ? site : site.id, day = list[i].d.date.slice(0, 10)
  return list.map((x, j) => {
    const add = (l: Site[]) => typeof site === 'string' || l.includes(site) ? l : [site, ...l]
    if (j === i) return { ...x, pick: id, c: add(x.c) }
    if (typeof site !== 'string' && x.on && !x.pick && x.d.date.slice(0, 10) === day) return { ...x, pick: id, c: add(x.c) }
    return x
  })
}

/** Lo que se guarda: las marcadas, cada una con su punto (y su nombre, si no traía). */
export function finished(list: Draft[], byId: Map<string, Site>): Dive[] {
  return list.filter(x => x.on && x.pick).map(({ d, pick }) => { const s = pick !== '-' ? byId.get(pick) : undefined; return s ? { ...d, siteId: s.id, lat: s.lat, lon: s.lon, name: d.name || s.name } : d })
}
/** Cuántas marcadas faltan por situar. */
export const missing = (list: Draft[]) => list.filter(x => x.on && !x.pick).length
