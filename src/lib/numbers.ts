import type { Dive, Site } from '../types'
import { norm } from './geo'
import { regionAlt } from './towns'

/** Las cifras de la pestaña «Cifras» del diario. Todo sale del propio diario, sin la nube. */
const siteOf = (d: Dive, byId: Map<string, Site>) => d.siteId ? byId.get(d.siteId) : undefined
const day = (d: Dive) => d.date.slice(0, 10)

export interface Stamped { cc: string; n: number; zones: number; first: string; deep?: number; type?: string | null }
/** Un sello por país, del que más inmersiones tiene al que menos. Las zonas son las regiones distintas. */
export function passport(dives: Dive[], byId: Map<string, Site>): Stamped[] {
  const m = new Map<string, { n: number; zones: Set<string>; first: string; deep: number; types: Map<string, number> }>()
  for (const d of dives) {
    const s = siteOf(d, byId); if (!s?.cc) continue
    const c = m.get(s.cc) ?? { n: 0, zones: new Set(), first: day(d), deep: 0, types: new Map() }; m.set(s.cc, c)
    c.n++; if (s.region) c.zones.add(s.region); if (day(d) < c.first) c.first = day(d); c.deep = Math.max(c.deep, d.maxDepth ?? 0); if (s.type) c.types.set(s.type, (c.types.get(s.type) ?? 0) + 1)
  }
  return [...m].map(([cc, c]) => ({ cc, n: c.n, zones: c.zones.size, first: c.first, deep: c.deep || undefined, type: [...c.types].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null }))
    .sort((a, b) => b.n - a.n || a.first.localeCompare(b.first))
}

const most = (dives: Dive[], k: 'maxDepth' | 'duration' | 'temp', low = false) =>
  dives.reduce<Dive | undefined>((m, d) => d[k] === undefined ? m : !m || (low ? d[k]! < m[k]! : d[k]! > m[k]!) ? d : m, undefined)
/** La más profunda, la más larga, el agua más fría y la más caliente, y el punto donde más se ha buceado (si se repite). */
export function records(dives: Dive[], byId: Map<string, Site>) {
  const n = new Map<string, { name: string; n: number; siteId?: string }>()
  for (const d of dives) { const s = siteOf(d, byId), k = s?.id ?? norm(d.name); if (!k) continue; const c = n.get(k) ?? { name: s?.name ?? d.name, n: 0, siteId: s?.id }; c.n++; n.set(k, c) }
  const fav = [...n.values()].sort((a, b) => b.n - a.n)[0]
  return { deep: most(dives, 'maxDepth'), long: most(dives, 'duration'), cold: most(dives, 'temp', true), warm: most(dives, 'temp'), fav: fav && fav.n > 1 ? fav : undefined }
}

/** [año, inmersiones] del primero al último, con los años sin bucear a cero: el hueco también es historia. */
export function perYear(dives: Dive[]): [number, number][] {
  if (!dives.length) return []
  const c = new Map<number, number>(); for (const d of dives) { const y = +d.date.slice(0, 4); c.set(y, (c.get(y) ?? 0) + 1) }
  const ys = [...c.keys()], out: [number, number][] = []
  for (let y = Math.min(...ys); y <= Math.max(...ys); y++) out.push([y, c.get(y) ?? 0])
  return out
}

/** Con quien más se ha buceado. Se escribe como se escribió la primera vez. */
export function buddyOf(dives: Dive[]) {
  const c = new Map<string, { name: string; n: number }>()
  for (const d of dives) for (const b of new Set((d.buddy ?? '').split(',').map(x => x.trim()).filter(Boolean))) { const k = norm(b), x = c.get(k) ?? { name: b, n: 0 }; x.n++; c.set(k, x) }
  return [...c.values()].sort((a, b) => b.n - a.n)[0]
}

/** El diario por meses, de lo más nuevo a lo más viejo. */
export function chronicle(dives: Dive[]) {
  const out: { month: string; dives: Dive[] }[] = []
  for (const d of [...dives].sort((a, b) => b.date.localeCompare(a.date))) { const m = d.date.slice(0, 7), last = out.at(-1); if (last?.month === m) last.dives.push(d); else out.push({ month: m, dives: [d] }) }
  return out
}

export interface Year { year: string; n: number; countries: number; months: { month: string; dives: Dive[] }[] }
/** Los meses del diario, juntados por años: cuántas inmersiones y en cuántos países. */
export function yearsOf(months: { month: string; dives: Dive[] }[], byId: Map<string, Site>): Year[] {
  const out: (Year & { cc: Set<string> })[] = []
  for (const m of months) {
    const y = m.month.slice(0, 4); let last = out.at(-1); if (last?.year !== y) out.push(last = { year: y, n: 0, countries: 0, months: [], cc: new Set() })
    last.months.push(m); last.n += m.dives.length; for (const d of m.dives) { const c = siteOf(d, byId)?.cc; if (c) last.cc.add(c) }
  }
  return out.map(({ cc, ...y }) => ({ ...y, countries: cc.size }))
}

/** Todo lo que describe una inmersión, normalizado para buscar: punto, población, región, país, compañeros y animales. */
export function diveWords(d: Dive, byId: Map<string, Site>, countryName: (cc: string) => string, animals: string[]) {
  const s = siteOf(d, byId)
  return norm([d.name, s?.name, s?.town, ...s?.region ? regionAlt(s.region) : [], s?.cc && countryName(s.cc), d.buddy, ...animals].filter(Boolean).join(' | '))
}
/** Si lo buscado es justo una región o un país del diario, las de ese lugar; si no, las que tienen todas las palabras (en cualquier orden y sin acentos). */
export function findDives(dives: Dive[], q: string, words: (d: Dive) => string, places?: (d: Dive) => (string | undefined)[]) {
  const n = norm(q), w = n.split(' ').filter(Boolean); if (!w.length) return dives
  if (places) { const at = dives.filter(d => places(d).some(p => p && norm(p) === n)); if (at.length) return at }
  return dives.filter(d => { const h = words(d); return w.every(x => h.includes(x)) })
}
/** La región y el país de una inmersión, como los propone el buscador. */
export const placeOf = (d: Dive, byId: Map<string, Site>, countryName: (cc: string) => string) => { const s = siteOf(d, byId); return [...s?.region ? regionAlt(s.region) : [], s?.cc ? countryName(s.cc) : undefined] }

export interface Place { kind: 'region' | 'country'; name: string; n: number }
/** Las regiones y países del diario con alguna palabra que empieza como lo escrito, de más a menos inmersiones. */
export function placesLike(dives: Dive[], byId: Map<string, Site>, countryName: (cc: string) => string, q: string, regionName = (r: string) => r, max = 6): Place[] {
  const n = norm(q); if (!n) return []
  // las regiones, por su nombre en inglés (el de los datos); se buscan en cualquier idioma y se enseñan en el de la web
  const m = new Map<string, Place & { alt: string[] }>(), add = (kind: Place['kind'], key: string | undefined, alt: () => string[], name: () => string) => { if (!key) return; const p = m.get(kind + key); if (p) p.n++; else m.set(kind + key, { kind, name: name(), n: 1, alt: alt().map(norm) }) }
  for (const d of dives) { const s = siteOf(d, byId), r = s?.region, c = s?.cc; add('region', r, () => regionAlt(r!), () => regionName(r!)); if (c) add('country', c, () => [countryName(c)], () => countryName(c)) }
  const like = (p: { alt: string[] }) => !p.alt.includes(n) && p.alt.some(x => x.startsWith(n) || x.includes(' ' + n))
  return [...m.values()].filter(like).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).slice(0, max).map(({ alt: _, ...p }) => p)
}

export interface Pack { key: string; siteId?: string; day?: string; species: string[] }
const DAY = /^\d{4}-\d\d-\d\d$/
/** Los sobres abiertos en este aparato (`mission:…` del localStorage), listos para guardarlos en la nube.
    La clave es la inmersión, o `punto@día` si se abrió en la ficha antes de bucear. */
export function missionList(dives: Dive[], stored: [string, string | null][]): Pack[] {
  const byId = new Map(dives.map(d => [d.id, d])), out: Pack[] = []
  for (const [k, v] of stored) {
    if (!k.startsWith('mission:') || !v) continue
    let species: unknown; try { species = JSON.parse(v) } catch { continue }
    if (!Array.isArray(species) || !species.length || species.some(x => typeof x !== 'string')) continue
    const key = k.slice(8), at = key.lastIndexOf('@'), d = byId.get(key)
    if (d) out.push({ key, ...d.siteId && { siteId: d.siteId }, day: day(d), species: species as string[] })
    else if (at > 0) { const siteId = key.slice(0, at), dd = key.slice(at + 1); if (DAY.test(dd)) out.push({ key, siteId, day: dd, species: species as string[] }) }
    else out.push({ key, species: species as string[] })
  }
  return out
}
