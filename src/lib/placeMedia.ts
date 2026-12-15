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

const iso = (n: number) => new Date(n).toISOString().slice(0, 19)
/** Corre una hora de cámara `h` horas. */
export const shifted = (t: string, h: number) => h && t.length > 10 ? iso(ms(t) + h * 36e5) : t
/** El reloj de la cámara suele ir con otra hora (la de casa, o UTC). Prueba horas enteras y se queda con la que mete más archivos
 *  dentro de inmersiones apuntadas, solo si gana con claridad. */
export function clockShift(metas: Meta[], dives: Dive[]): number {
  const timed = dives.filter(d => d.date.length > 10), when = metas.flatMap(m => m.taken && m.taken.length > 10 ? [m.taken] : []); if (!timed.length || !when.length) return 0
  const hits = (h: number) => when.filter(t => diveAt(shifted(t, h), timed).how === 'time').length, base = hits(0); let best = 0, top = base
  for (let h = -12; h <= 14; h++) { const n = hits(h); if (n > top || (n === top && n > base && Math.abs(h) < Math.abs(best))) { best = h; top = n } }
  return top >= Math.max(2, base + 1) || (when.length === 1 && top === 1 && base === 0) ? best : 0
}
/** Por qué se propone una inmersión: dentro de su hora, la de ese punto ese día, la única del día, la más cercana en hora;
 *  o ninguna (se propone crearla). */
export type Why = 'time' | 'site' | 'day' | 'close' | 'new'
/** La inmersión que mejor casa con un rato de archivos (`from`–`to`, hora de cámara ya corregida) y un punto probable. */
export function suggest(from: string | undefined, to: string | undefined, siteId: string | undefined, dives: Dive[]): { dive?: Dive; why: Why } {
  if (!from) return { why: 'new' }
  const day = dives.filter(d => d.date.slice(0, 10) === from.slice(0, 10)), mid = (ms(from) + ms(to ?? from)) / 2
  const gap = (d: Dive) => d.date.length > 10 ? Math.abs(ms(d.date) + (d.duration ?? 50) * 3e4 - mid) : 9e15, near = (l: Dive[]) => [...l].sort((a, b) => gap(a) - gap(b))[0]
  const inside = day.filter(d => d.date.length > 10 && [from, to ?? from].some(t => ms(t) >= ms(d.date) - 12e5 && ms(t) <= ms(d.date) + ((d.duration ?? 60) + 20) * 6e4))
  if (inside.length) return { dive: near(inside), why: 'time' }
  const here = siteId ? day.filter(d => d.siteId === siteId) : []
  if (here.length) return { dive: near(here), why: 'site' }
  if (day.length === 1) return { dive: day[0], why: 'day' }
  if (day.length > 1 && day.some(d => d.date.length > 10)) return { dive: near(day), why: 'close' }
  return { why: 'new' }
}

/** Ratos de un mismo día: un hueco de más de una hora es otra inmersión (el intervalo en superficie). Devuelve un número por archivo (0 si no tiene hora). */
export function sessions(taken: (string | undefined)[], gap = 36e5): number[] {
  const out = taken.map(() => 0), by = new Map<string, number[]>()
  taken.forEach((t, i) => { if (t && t.length > 10) { const k = t.slice(0, 10), a = by.get(k); if (a) a.push(i); else by.set(k, [i]) } })
  for (const l of by.values()) { l.sort((a, b) => ms(taken[a]!) - ms(taken[b]!)); let n = 1; l.forEach((i, j) => { if (j && ms(taken[i]!) - ms(taken[l[j - 1]]!) > gap) n++; out[i] = n }) }
  return out
}
/** Sin GPS: los puntos donde se buceó en el mismo viaje (cuatro días antes o después), del más cercano en el tiempo. */
export function tripSites(day: string | undefined, dives: Dive[]): string[] {
  if (!day) return []; const d = ms(day.slice(0, 10)), near = dives.filter(x => x.siteId && Math.abs(ms(x.date.slice(0, 10)) - d) <= 4 * 864e5).sort((a, b) => Math.abs(ms(a.date.slice(0, 10)) - d) - Math.abs(ms(b.date.slice(0, 10)) - d))
  return [...new Set(near.map(x => x.siteId!))]
}
