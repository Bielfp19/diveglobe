import type { Dive, Media, Site } from '../types'
import type { Zone } from './data'
import { km } from './geo'
import { located } from './trips'

/** Qué entra en una película: unas inmersiones, los archivos sueltos de unos puntos (o todos) y, si se quiere, un solo animal. */
export interface Cut { dives: string[]; loose?: string[] | true; sp?: string; title?: string }

/** Lo que se monta. Los archivos sin inmersión se agrupan por punto y día en inmersiones sin perfil, para que la peli los cuente igual. */
export function gather(c: Cut, dives: Dive[], media: Media[], byId: Map<string, Site>): { dives: Dive[]; media: Media[] } {
  const ids = new Set(c.dives), known = new Set(dives.map(d => d.id)), extra = new Map<string, Dive>(), out: Media[] = []
  for (const m of media) {
    if (c.sp && !m.seen?.includes(c.sp)) continue
    if (m.diveId && known.has(m.diveId)) { if (ids.has(m.diveId)) out.push(m); continue }
    if (!m.taken || !c.loose || (c.loose !== true && !(m.siteId && c.loose.includes(m.siteId)))) continue
    const site = m.siteId ? byId.get(m.siteId) : undefined, key = `~${site?.id ?? ''}~${m.taken.slice(0, 10)}`
    let d = extra.get(key); if (!d) extra.set(key, d = { id: key, date: m.taken.slice(0, 16), name: site?.name ?? '', siteId: site?.id, lat: site?.lat, lon: site?.lon, species: [], source: 'manual' })
    for (const x of m.seen ?? []) if (!d.species.includes(x)) d.species.push(x)
    out.push({ ...m, diveId: key })
  }
  const used = new Set(out.map(m => m.diveId))
  return { dives: [...dives.filter(d => ids.has(d.id) && (!c.sp || used.has(d.id))), ...extra.values()], media: out }
}

/** La peli de un animal, desde su cromo: todas las fotos y vídeos donde sale, de cualquier sitio. */
export const animalCut = (dives: { id: string }[], sci: string): Cut => ({ dives: dives.map(d => d.id), loose: true, sp: sci })
/** Los segundos de un vídeo donde se apuntó un animal (o cualquiera). */
export const hotOf = (m: Media, sp?: string) => (m.marks ?? []).filter(([, x]) => !sp || x === sp).map(([t]) => t)

export interface Area { key: string; dives: Dive[]; sites: string[]; lat: number; lon: number; spread: number }
/** Zonas: los puntos donde has buceado, juntos si están a menos de `reach` km de otro, aunque sean de viajes distintos. */
export function areas(dives: Dive[], byId: Map<string, Site>, reach = 120): Area[] {
  const pts = located(dives, byId), up = pts.map((_, i) => i), root = (i: number): number => up[i] === i ? i : (up[i] = root(up[i]))
  for (let i = 0; i < pts.length; i++) for (let j = 0; j < i; j++) if (root(i) !== root(j) && km(pts[i].lat, pts[i].lon, pts[j].lat, pts[j].lon) < reach) up[root(i)] = root(j)
  const groups = new Map<number, typeof pts>(); pts.forEach((p, i) => { const k = root(i); groups.set(k, [...groups.get(k) ?? [], p]) })
  return [...groups.values()].map(g => {
    const lat = g.reduce((s, p) => s + p.lat, 0) / g.length, lon = g.reduce((s, p) => s + p.lon, 0) / g.length
    return { key: g[0].d.id, dives: g.map(p => p.d), sites: [...new Set(g.flatMap(p => p.site ? [p.site.id] : []))], lat, lon, spread: Math.max(...g.map(p => km(lat, lon, p.lat, p.lon))) }
  })
}
/** El nombre de una zona: el lugar conocido más amplio que la abarca (un lugar que se mira con zoom 6 tiene unos 300 km de radio). */
export function areaZone(a: Area, zones: Zone[]): Zone | undefined {
  return zones.filter(z => km(a.lat, a.lon, z.lat, z.lon) < a.spread + 20000 / 2 ** z.z).sort((x, y) => x.z - y.z || km(a.lat, a.lon, x.lat, x.lon) - km(a.lat, a.lon, y.lat, y.lon))[0]
}
