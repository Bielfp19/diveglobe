import Papa from 'papaparse'
import type { Dive, Site } from '../types'
import { alike, km, norm } from './geo'

const RANK: Record<string, number> = { custom: 0, dive: 0, diveboard: 1, survey: 2, feature: 3 }
export interface Match { site?: Site; how: 'gps' | 'name' | 'none'; candidates: Site[] }

/** GPS: el punto fiable más cercano a menos de 1 km. Nombre: solo propone candidatos, la persona confirma. */
export function matchDive(d: Dive, sites: Site[]): Match {
  if (d.lat !== undefined && d.lon !== undefined) {
    // a 1 km se asigna sola; hasta 6 km (el GPS se coge al salir, desde la barca, o el punto está mal situado) se propone y se confirma
    const near = sites.filter(s => Math.abs(s.lat - d.lat!) < .06).map(s => ({ s, k: km(d.lat!, d.lon!, s.lat, s.lon) })).filter(x => x.k <= 6)
    const close = near.filter(x => x.k <= 1), same = close.filter(x => d.name && norm(x.s.name) === norm(d.name))
    close.sort((a, b) => a.k + RANK[a.s.tier] * .3 - b.k - RANK[b.s.tier] * .3); near.sort((a, b) => a.k + RANK[a.s.tier] * .3 - b.k - RANK[b.s.tier] * .3)
    return { site: (same[0] ?? close[0])?.s, how: 'gps', candidates: near.slice(0, 6).map(x => x.s) }
  }
  const n = norm(d.name); if (!n) return { how: 'none', candidates: [] }
  const exact = sites.filter(s => norm(s.name) === n || s.alt.some(a => norm(a) === n))
  let found = exact.length ? exact : n.length > 4 ? sites.filter(s => { const m = norm(s.name); return m.length > 4 && (m.includes(n) || n.includes(m)) }) : []
  // escrito de otra manera: «Marsa Barayka» es «Marsa Bareika»
  if (!found.length) found = sites.filter(s => alike(d.name, s.name) || s.alt.some(a => alike(d.name, a)))
  found.sort((a, b) => RANK[a.tier] - RANK[b.tier])
  return { how: found.length ? 'name' : 'none', candidates: found.slice(0, 12) }
}

export function isDuplicate(a: Dive, b: Dive) {
  if (a.date.slice(0, 10) !== b.date.slice(0, 10)) return false
  if (a.date.length > 10 && b.date.length > 10) return Math.abs(Date.parse(a.date) - Date.parse(b.date)) <= 3e5
  return norm(a.name) === norm(b.name) && Math.abs((a.maxDepth ?? 0) - (b.maxDepth ?? 0)) < 1
}
export function splitNew(existing: Dive[], incoming: Dive[]) {
  const added: Dive[] = []; let duplicates = 0
  for (const d of incoming) if ([...existing, ...added].some(e => isDuplicate(e, d))) duplicates++; else added.push(d)
  return { added, duplicates }
}

const ENT: Record<string, string> = { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }
const esc = (s: string) => s.replace(/[<>&"']/g, c => ENT[c]).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
export function toUDDF(dives: Dive[]) {
  const sites = dives.map((d, i) => `<site id="s${i}"><name>${esc(d.name)}</name>${d.lat !== undefined ? `<geography><latitude>${d.lat}</latitude><longitude>${d.lon}</longitude></geography>` : ''}</site>`).join('\n')
  const body = dives.map((d, i) => `<repetitiongroup id="g${i}"><dive id="d${i}"><informationbeforedive><link ref="s${i}"/><datetime>${d.date.length > 10 ? d.date + ':00' : d.date}</datetime></informationbeforedive><samples>${(d.profile ?? []).map(([t, m]) => `<waypoint><depth>${m}</depth><divetime>${t}</divetime></waypoint>`).join('')}</samples><informationafterdive>${d.maxDepth !== undefined ? `<greatestdepth>${d.maxDepth}</greatestdepth>` : ''}${d.duration !== undefined ? `<diveduration>${d.duration * 60}</diveduration>` : ''}${d.temp !== undefined ? `<lowesttemperature>${(d.temp + 273.15).toFixed(2)}</lowesttemperature>` : ''}${d.notes ? `<notes><para>${esc(d.notes)}</para></notes>` : ''}</informationafterdive></dive></repetitiongroup>`).join('\n')
  return `<?xml version="1.0" encoding="utf-8"?>\n<uddf xmlns="http://www.streit.cc/uddf/3.2/" version="3.2.1">\n<generator><name>DiveGlobe</name></generator>\n<divesite>\n${sites}\n</divesite>\n<profiledata>\n${body}\n</profiledata>\n</uddf>`
}
// el campo «amigos» sigue siendo un texto: los amigos marcados van delante, separados por comas, y luego lo escrito a mano
export function buddySplit(buddy: string | undefined, pals: string[]) {
  const low = new Map(pals.map(p => [p.toLowerCase(), p])), picked: string[] = [], rest: string[] = []
  for (const part of (buddy ?? '').split(/\s*,\s*/).filter(Boolean)) { const p = low.get(part.toLowerCase()); if (p && !picked.includes(p)) picked.push(p); else if (!p) rest.push(part) }
  return { picked, other: rest.join(', ') }
}
export const buddyJoin = (picked: string[], other: string) => [...picked, other.trim()].filter(Boolean).join(', ').slice(0, 200) || undefined
export const toCSV = (dives: Dive[]) => Papa.unparse(dives.map(d => ({ date: d.date.slice(0, 10), time: d.date.slice(11, 16), site: /^[=+\-@]/.test(d.name) ? `'${d.name}` : d.name, lat: d.lat ?? '', lon: d.lon ?? '', 'max depth [m]': d.maxDepth ?? '', 'duration [min]': d.duration ?? '', 'water temp [C]': d.temp ?? '', buddy: d.buddy ?? '', notes: d.notes ?? '', species: d.species.join('; ') })))

export function stats(dives: Dive[], cc: (d: Dive) => string | undefined) {
  const deep = dives.reduce<Dive | undefined>((m, d) => (d.maxDepth ?? 0) > (m?.maxDepth ?? 0) ? d : m, undefined)
  return { count: dives.length, minutes: dives.reduce((s, d) => s + (d.duration ?? 0), 0), deep, countries: new Set(dives.map(cc).filter(Boolean)).size, species: new Set(dives.flatMap(d => d.species)).size, sites: new Set(dives.map(d => d.siteId ?? norm(d.name)).filter(Boolean)).size }
}
