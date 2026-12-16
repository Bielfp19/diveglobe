// De lo que se lee en una grabación o unas capturas del diario de otra app (Garmin Dive, PADI…) a inmersiones.
// No depende del diseño de ninguna app: cada tarjeta se reconoce por su fecha, y alrededor se buscan el nombre, el país,
// los metros, los minutos y el número. Todo es texto: lo que la otra app solo dibuja (iconos) no se puede leer.
import type { Dive } from '../types'
import { norm } from './geo'

/** Una palabra leída, con su caja en píxeles. */
export interface Word { text: string; x0: number; y0: number; x1: number; y1: number }
interface Row { text: string; y: number; h: number; w: Word[] }
/** Una tarjeta tal como sale de un fotograma: la fecha aún sin decidir si es día/mes o mes/día. */
export interface Raw { date: [number, number, number]; iso?: boolean; n?: number; name?: string; cut?: boolean; place?: string; depth?: number; minutes?: number }
/** Una inmersión encontrada, juntando lo leído en todos los fotogramas. */
export interface Found { key: string; day: string; n?: number; name: string; cut: boolean; place?: string; cc?: string; depth?: number; minutes?: number }

const MONTHS: Record<string, number> = { jan: 1, ene: 1, gen: 1, feb: 2, mar: 3, apr: 4, abr: 4, may: 5, mai: 5, jun: 6, jul: 7, aug: 8, ago: 8, ag: 8, sep: 9, set: 9, oct: 10, nov: 11, dec: 12, dic: 12, des: 12 }
const month = (w: string) => { const x = norm(w); return MONTHS[x.slice(0, 3)] ?? MONTHS[x.slice(0, 2)] }
const NUM = /\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b/, ISO = /\b(\d{4})-(\d{2})-(\d{2})\b/
const DMY = /\b(\d{1,2})\s*(?:de\s+)?([A-Za-zÀ-ÿ]{3,})\.?\s*(?:de\s+|del\s+|d[’'])?(\d{4})\b/, MDY = /\b([A-Za-z]{3,})\.?\s+(\d{1,2}),?\s+(\d{4})\b/
const year = (y: string) => y.length === 2 ? 2000 + +y : +y

/** La fecha de una línea, si la hay: [a, b, año] con a y b aún por ordenar (salvo si viene con el mes en letras). */
export function dateIn(text: string): { date: [number, number, number]; iso?: boolean; at: string } | undefined {
  let m = ISO.exec(text); if (m) return { date: [+m[3], +m[2], +m[1]], iso: true, at: m[0] }
  m = NUM.exec(text); if (m && +m[2] <= 31 && +m[1] <= 31) return { date: [+m[1], +m[2], year(m[3])], at: m[0] }
  m = DMY.exec(text); if (m && month(m[2])) return { date: [+m[1], month(m[2]), +m[3]], iso: true, at: m[0] }
  m = MDY.exec(text); if (m && month(m[1])) return { date: [+m[2], month(m[1]), +m[3]], iso: true, at: m[0] }
}
const DEPTH = /(\d{1,3}(?:[.,]\d{1,2})?)\s?(m|ft)(?![a-zà-ÿ])/i, MIN = /(\d{1,3})\s?(?:min|')(?![a-z])/i, HM = /\b(\d)\s?h\s?(\d{1,2})\b/i, NUMBER = /(?:#|n[.º°o]+\s?)\s?(\d{1,5})\b/i
const HEAD = /\b\d*\s*(dives|inmersiones|immersions|sessions|sesiones|sessions)\b/gi
const KIND = /\b(s?cuba|buceo|busseig|immersi[oó]|inmersi[oó]n|dive|freedive|apnea|apnea|snorkel|snorkeling|nitrox|aire|air)\b/gi
/** Las palabras en filas, de arriba abajo. */
function rowsOf(words: Word[]): Row[] {
  const rows: { w: Word[]; y: number; h: number }[] = [], hs = words.map(w => w.y1 - w.y0).sort((a, b) => a - b), mid = hs[hs.length >> 1] ?? 0
  // lo mucho más alto que el texto (un distintivo, un icono) juntaría varias filas en una: fuera
  for (const w of words.filter(w => w.y1 - w.y0 <= mid * 2.5).sort((a, b) => (a.y0 + a.y1) - (b.y0 + b.y1))) {
    const y = (w.y0 + w.y1) / 2, h = w.y1 - w.y0, r = rows.find(r => Math.abs(r.y - y) < Math.max(r.h, h) * .55)
    if (r) { r.w.push(w); r.y = (r.y * (r.w.length - 1) + y) / r.w.length; r.h = Math.max(r.h, h) } else rows.push({ w: [w], y, h })
  }
  return rows.sort((a, b) => a.y - b.y).map(r => ({ text: r.w.sort((a, b) => a.x0 - b.x0).map(w => w.text).join(' ').replace(/\s+/g, ' ').trim(), y: r.y, h: r.h, w: r.w }))
}
/** Lo que queda de una línea al quitarle fecha, metros, minutos, número y el tipo de inmersión: el nombre o el lugar. */
function rest(t: string) {
  const d = dateIn(t); if (d) t = t.replace(d.at, ' ')
  return t.replace(HM, ' ').replace(new RegExp(MIN.source, 'gi'), ' ').replace(new RegExp(DEPTH.source, 'gi'), ' ').replace(new RegExp(NUMBER.source, 'gi'), ' ').replace(KIND, ' ').replace(HEAD, ' ')
    .replace(/[|•·]/g, ' ').replace(/\s\d+,(?=\s*(…|\.{2,})?\s*$)/, ' ').replace(/\s+/g, ' ').replace(/^[\s,.;:-]+|[\s,;:-]+$/g, '').trim()
}
const minutesIn = (t: string) => { const h = HM.exec(t); if (h) return +h[1] * 60 + +h[2]; const m = MIN.exec(t); return m ? +m[1] : undefined }
const depthIn = (t: string) => {
  const m = DEPTH.exec(t.replace(new RegExp(MIN.source, 'gi'), ' ')); if (!m) return
  // «22,9 m» leído «229 m»: tres cifras sin coma son una coma perdida
  let v = parseFloat(m[1].replace(',', '.')); if (/^\d{3}$/.test(m[1]) && m[2].toLowerCase() === 'm') v /= 10
  return m[2].toLowerCase() === 'ft' ? Math.round(v * 3.048) / 10 : v
}

/** Las tarjetas de un fotograma: una por cada fecha, con el nombre justo encima y el lugar justo debajo. */
export function cardsOf(words: Word[]): Raw[] {
  const rows = rowsOf(words.filter(w => w.text.trim())), at = rows.flatMap((r, i) => dateIn(r.text) ? [i] : []), out: Raw[] = []
  at.forEach((i, k) => {
    const r = rows[i], prev = k ? rows[at[k - 1]] : undefined, next = rows[at[k + 1]]
    const top = prev ? (prev.y + r.y) / 2 : r.y - r.h * 3, bottom = next ? (r.y + next.y) / 2 : r.y + r.h * 3
    const mine = rows.filter(x => x.y > top && x.y < bottom), text = mine.map(x => x.text).join(' ')
    // el nombre y el lugar van en la columna de la fecha: lo que empieza más a la izquierda (el tipo, el número) es de otra
    // y acaba en el primer hueco grande (lo de la derecha son metros, minutos o iconos); y va justo encima o debajo de la fecha
    const d = dateIn(r.text)!, x = r.w.filter(w => /\d/.test(w.text) && d.at.includes(w.text.trim())).sort((a, b) => b.text.length - a.text.length)[0]?.x0
    const col = (y: Row) => { if (x === undefined) return y.text; const l = y.w.filter(w => w.x0 >= x - y.h * .4), out: Word[] = []
      for (const w of l) { if (out.length && w.x0 - out[out.length - 1].x1 > y.h * 1.6) break; out.push(w) }
      return out.map(w => w.text).join(' ') }
    const near = (y: Row) => Math.abs(y.y - r.y) < r.h * 2.6, named = (y: Row) => /\p{L}{3}/u.test(rest(col(y)))
    const above = mine.filter(y => y.y < r.y && near(y) && named(y)).at(-1), below = mine.find(y => y.y > r.y && near(y) && named(y))
    const raw = above ? rest(col(above)) : named(r) ? rest(col(r)) : '', cut = /(…|\.{2,}|\.\s\.)\s*$/.test(raw)
    const name = raw.replace(/(…|\.{2,}|\.\s\.)\s*$/, '').trim(), n = NUMBER.exec(text)
    out.push({ date: d.date, iso: d.iso, ...n && { n: +n[1] }, ...name && { name, cut }, ...below && { place: rest(col(below)) }, ...depthIn(text) !== undefined && { depth: depthIn(text) }, ...minutesIn(text) !== undefined && { minutes: minutesIn(text) } })
  })
  return out
}

const pad = (x: number) => String(x).padStart(2, '0')
const valid = (y: number, m: number, d: number) => m >= 1 && m <= 12 && d >= 1 && d <= 31 && y > 1950 && y <= new Date().getFullYear() + 1 && new Date(Date.UTC(y, m - 1, d)).getUTCDate() === d
/**
 * Junta lo leído en todos los fotogramas. La misma tarjeta sale en varios: se reconoce por la fecha y el número (o los metros
 * y los minutos) y se queda con lo más completo. Día/mes o mes/día se decide con todas las fechas a la vez; si no hay manera, `dayFirst`.
 */
// la misma tarjeta en dos lecturas: el número, si lo tienen las dos; si no, el nombre (con algún error de lectura);
// sin nombre en una de ellas, los metros o los minutos, sin que nada se contradiga
// las palabras de cualquier punto («reef», «bajo», «cala»…) no bastan para decir que dos nombres son el mismo
const GENERIC = new Set('reef reefs island islands isla islas illa illes point punta punto wall wreck rock rocks cave caves cueva cuevas garden gardens jardin canyon lagoon laguna bay bahia badia beach playa platja cala bajo baix secca house pinnacle pinnacles north south east west norte sur nord est oeste shark sharks blue white black big small'.split(' '))
const words = (x: string) => norm(x).split(/[^a-z0-9]+/).filter(w => w.length >= 4 && !GENERIC.has(w))
const similar = (a: string, b: string) => { const x = norm(a), y = norm(b); return x.startsWith(y) || y.startsWith(x) || words(a).some(w => words(b).includes(w)) }
function alike(f: { n?: number; name: string; depth?: number; minutes?: number }, r: Raw) {
  if (r.n !== undefined && f.n !== undefined) return r.n === f.n
  if (r.name && f.name) return similar(f.name, r.name)
  const dep = r.depth !== undefined && f.depth !== undefined, min = r.minutes !== undefined && f.minutes !== undefined
  if ((dep && r.depth !== f.depth) || (min && r.minutes !== f.minutes)) return false
  return dep || min
}
export function merge(frames: Raw[][], dayFirst = true, cc?: (place: string) => string | undefined): Found[] {
  const all = frames.flat(), loose = all.filter(r => !r.iso)
  const dmy = loose.some(r => r.date[0] > 12) ? true : loose.some(r => r.date[1] > 12) ? false : dayFirst
  const out: (Found & { dd: string })[] = []
  for (const r of all) {
    const [a, b, y] = r.date, [d, m] = r.iso || dmy ? [a, b] : [b, a]; if (!valid(y, m, d)) continue
    const day = `${y}-${pad(m)}-${pad(d)}`
    const same = out.find(f => f.dd === day && alike(f, r))
    if (!same) { out.push({ key: `${day}#${r.n ?? out.length}`, dd: day, day, n: r.n, name: r.name ?? '', cut: !!r.cut, place: r.place, depth: r.depth, minutes: r.minutes }); continue }
    // el nombre más largo y sin cortar; lo que falte, de esta lectura
    if (r.name && (!same.name || (same.cut && !r.cut) || (same.cut === !!r.cut && r.name.length > same.name.length))) { same.name = r.name; same.cut = !!r.cut }
    same.n ??= r.n; same.place = same.place && same.place.length >= (r.place?.length ?? 0) ? same.place : r.place; same.depth ??= r.depth; same.minutes ??= r.minutes
  }
  return out.map(({ dd: _, ...f }) => ({ ...f, ...f.place && cc?.(f.place) && { cc: cc(f.place) } })).sort((a, b) => b.day.localeCompare(a.day) || (b.n ?? 0) - (a.n ?? 0))
}

/** Si ya la tienes: el mismo día y con los mismos metros o minutos (o, sin ellos, el mismo nombre, aunque esté cortado). */
export function alreadyIn(f: Found, dives: Dive[], siteName: (d: Dive) => string = d => d.name) {
  const day = dives.filter(d => d.date.slice(0, 10) === f.day); if (!day.length) return undefined
  const n = norm(f.name), named = (d: Dive) => !!n && [d.name, siteName(d)].some(x => { const m = norm(x ?? ''); return !!m && (m.startsWith(n) || n.startsWith(m)) })
  return day.find(d => (f.depth !== undefined && d.maxDepth !== undefined && Math.abs(d.maxDepth - f.depth) <= .6) || (f.minutes !== undefined && d.duration !== undefined && Math.abs(d.duration - f.minutes) <= 2))
    ?? (f.depth === undefined && f.minutes === undefined ? day.find(named) : day.length === 1 && named(day[0]) ? day[0] : undefined)
}

/** La inmersión que se guardará: sin hora ni GPS (la otra app no los enseña en la lista), apuntada a mano. */
export const toDive = (f: Found): Dive => ({ id: crypto.randomUUID(), date: f.day, name: f.name, species: [], source: 'manual', ...f.depth !== undefined && { maxDepth: f.depth }, ...f.minutes !== undefined && { duration: f.minutes } })

let names: Map<string, string> | null = null
/** El código de un país por su nombre en catalán, castellano o inglés («Spain», «Egipto», «Colòmbia»). */
export function countryOf(text: string) {
  if (!names) {
    names = new Map(); const dn = (['ca', 'es', 'en'] as const).map(l => new Intl.DisplayNames([l], { type: 'region' }))
    for (let a = 65; a < 91; a++) for (let b = 65; b < 91; b++) { const c = String.fromCharCode(a, b); for (const d of dn) { try { const n = d.of(c); if (n && n !== c) names.set(norm(n), c) } catch { /* no es un país */ } } }
    for (const [k, v] of Object.entries({ usa: 'US', uk: 'GB', 'united states': 'US', 'estados unidos': 'US', 'emiratos arabes unidos': 'AE', 'republica dominicana': 'DO', 'filipines': 'PH', 'egipte': 'EG' })) names.set(k, v)
  }
  const n = norm(text); if (!n) return undefined
  // «Spain», o el país al final de «Estartit, Spain»
  return names.get(n) ?? names.get(n.split(' ').slice(-2).join(' ')) ?? names.get(n.split(' ').at(-1)!)
}
