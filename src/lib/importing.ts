// Antes de guardar lo importado (archivos o grabaciones de pantalla): cada inmersión con sus puntos posibles,
// y las que ya estaban en el diario, señaladas y sin marcar.
import type { Dive, Site } from '../types'
import { isDuplicate, matchDive } from './logbook'
import { heart, km, norm } from './geo'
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
  /** El país que dice la otra app, si lo dice. */
  cc?: string
  /** Pedido porque no estaba: dónde se ha supuesto que está. */
  asked?: { how: 'trip' | 'town' | 'country'; r: number }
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
  const out = incoming.map((d, i) => {
    const cc = o.cc?.(i), here = (l: Site[]) => cc ? l.filter(s => s.cc === cc) : l
    // la del diario solo es esta si está en el mismo país (una en Sesimbra no es una en Dahab del mismo día)
    const where = (e: Dive) => e.siteId ? now.byId.get(e.siteId)?.cc : undefined, fits = (e?: Dive) => e && (!cc || !where(e) || where(e) === cc) ? e : undefined
    const dup = fits(o.dup ? o.dup(d, i) : [...now.dives, ...seen].find(e => isDuplicate(e, d))); seen.push(d)
    const base = { d, dup, on: !dup, ...cc && { cc } }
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
    const trip = here(tripSites(d.date, [...now.dives, ...incoming]).flatMap(id => now.byId.get(id) ?? [])).slice(0, 6)
    return { ...base, c: trip, pick: trip.length === 1 ? trip[0].id : '', why: trip.length ? 'trip' as const : 'none' as const }
  })
  // sin nada: los puntos que se proponen a las de estos mismos días en esta importación («Mashraba» entre inmersiones de Dahab)
  return out.map((x, i) => {
    if (x.c.length) return x
    const cc = o.cc?.(i), near = out.filter((y, j) => j !== i && y.c.length && y.why !== 'trip' && Math.abs(Date.parse(y.d.date.slice(0, 10)) - Date.parse(x.d.date.slice(0, 10))) <= 2 * 864e5 && (!cc || o.cc?.(j) === cc))
    const c = [...new Set(near.flatMap(y => y.pick && y.pick !== '-' ? [y.c.find(s => s.id === y.pick) ?? y.c[0]] : y.c.slice(0, 1)))].slice(0, 6)
    return c.length ? { ...x, c, why: 'trip' as const } : x
  })
}

/** Dónde está, más o menos, una inmersión que no encuentra su punto: las de esos días en el mismo país (de esta importación y del diario),
 *  si no la población que lleva el nombre, y si no el país. */
export function guessZone(list: Draft[], i: number, now: Now): { lat: number; lon: number; how: 'trip' | 'town' | 'country'; r: number } | null {
  const x = list[i], day = Date.parse(x.d.date.slice(0, 10)), cc = x.cc, ok = (s?: Site) => !!s && (!cc || s.cc === cc)
  const around = [
    ...list.flatMap((y, j) => { if (j === i || Math.abs(Date.parse(y.d.date.slice(0, 10)) - day) > 2 * 864e5) return []; const s = y.pick && y.pick !== '-' ? now.byId.get(y.pick) : y.why === 'name' || y.why === 'gps' ? y.c[0] : undefined; return ok(s) ? [s!] : [] }),
    ...now.dives.flatMap(e => { const s = e.siteId ? now.byId.get(e.siteId) : undefined; return ok(s) && Math.abs(Date.parse(e.date.slice(0, 10)) - day) <= 3 * 864e5 ? [s!] : [] })]
  const mid = (l: { lat: number; lon: number }[], how: 'trip' | 'town' | 'country') => { const lat = l.reduce((a, s) => a + s.lat, 0) / l.length, lon = l.reduce((a, s) => a + s.lon, 0) / l.length; return { lat, lon, how, r: Math.max(3, ...l.map(s => km(lat, lon, s.lat, s.lon))) } }
  if (around.length) { const h = heart(around), close = around.filter(s => km(h.lat, h.lon, s.lat, s.lon) < 60); return mid(close, 'trip') }
  const words = norm(x.d.name).split(' ').filter(w => w.length > 3), town = now.sites.filter(s => ok(s) && s.town && words.includes(norm(s.town)))
  if (town.length) return mid(town, 'town')
  const land = cc ? now.sites.filter(s => s.cc === cc && s.tier !== 'feature') : []
  return land.length ? { ...mid([heart(land)], 'country'), r: 150 } : null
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
  return list.filter(x => x.on && x.pick).map(({ d: { deviceTime: _, ...d }, pick }) => { const s = pick !== '-' ? byId.get(pick) : undefined; return s ? { ...d, siteId: s.id, lat: s.lat, lon: s.lon, name: d.name || s.name } : d })
}
/** Cuántas marcadas faltan por situar. */
export const missing = (list: Draft[]) => list.filter(x => x.on && !x.pick).length
