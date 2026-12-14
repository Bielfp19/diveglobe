import type { Dive, Site } from '../types'
import { km, norm } from './geo'
import type { Meta } from './mediaMeta'

export type How = 'gps' | 'time' | 'day' | 'near' | 'none'
export interface Placed { siteId?: string; diveId?: string; how: How }
const RANK: Record<string, number> = { custom: 0, dive: 0, diveboard: .15, survey: .4, feature: .6 }
const ms = (t: string) => Date.parse(t.slice(0, 19) + (t.length > 10 ? 'Z' : 'T00:00:00Z'))
const placeOf = (d: Dive) => d.siteId ?? norm(d.name)

/** Puntos más cercanos a una posición, con preferencia por los ya buceados y los confirmados. */
export function nearest(lat: number, lon: number, sites: Site[], dived: Set<string>, max = 1.5) {
  const box = max / 100, out: { s: Site; k: number; v: number }[] = []
  for (const s of sites) { if (Math.abs(s.lat - lat) > box) continue; const k = km(lat, lon, s.lat, s.lon); if (k <= max) out.push({ s, k, v: k + RANK[s.tier] - (dived.has(s.id) ? .4 : 0) }) }
  return out.sort((a, b) => a.v - b.v)
}
/** Inmersión durante la que se grabó (20 min de margen) o la única de ese día. */
export function diveAt(taken: string, dives: Dive[]): { dive?: Dive; how: How } {
  const t = ms(taken), timed = dives.filter(d => d.date.length > 10 && t >= ms(d.date) - 12e5 && t <= ms(d.date) + ((d.duration ?? 60) + 20) * 6e4)
  if (timed.length) return { dive: timed.sort((a, b) => Math.abs(ms(a.date) - t) - Math.abs(ms(b.date) - t))[0], how: 'time' }
  const day = dives.filter(d => d.date.slice(0, 10) === taken.slice(0, 10))
  if (day.length && new Set(day.map(placeOf)).size === 1) return { dive: day.length === 1 ? day[0] : undefined, how: 'day' }
  return { how: 'none' }
}
/** Orden: GPS, hora de una inmersión, único lugar del día y, por último, otro archivo del mismo rato. */
export function placeAll(metas: Meta[], dives: Dive[], sites: Site[]): Placed[] {
  const dived = new Set(dives.flatMap(d => d.siteId ?? []))
  const out = metas.map((m): Placed => {
    const at = m.taken ? diveAt(m.taken, dives) : { how: 'none' as How }
    if (m.lat !== undefined) {
      const s = nearest(m.lat, m.lon!, sites, dived)[0]?.s
      if (s) return { siteId: s.id, how: 'gps', diveId: at.dive?.siteId === s.id ? at.dive.id : undefined }
    }
    if (at.how === 'day' && !at.dive) { const s = dives.find(d => d.date.slice(0, 10) === m.taken!.slice(0, 10))?.siteId; return s ? { siteId: s, how: 'day' } : { how: 'none' } }
    return at.dive ? { siteId: at.dive.siteId, diveId: at.dive.id, how: at.dive.siteId ? at.how : 'none' } : { how: 'none' }
  })
  return out.map((p, i) => {
    const t = metas[i].taken; if (p.how !== 'none' || !t || metas[i].lat !== undefined) return p
    const near = out.map((q, j) => ({ q, d: metas[j].taken ? Math.abs(ms(metas[j].taken!) - ms(t)) : Infinity })).filter(x => x.q.how === 'gps' && x.d <= 72e5).sort((a, b) => a.d - b.d)[0]
    return near ? { siteId: near.q.siteId, how: 'near', diveId: p.diveId } : p
  })
}
