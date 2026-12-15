import type { Dive, Media, Site } from '../types'
import type { Look } from './reel'

/* Poner nombre a un animal. Aquí solo hay cuentas: quien mira la foto es `eye.worker.ts`. */
export const SIDE = 224, DIM = 768
/** A partir de aquí se propone sin dudar. Medido: cuando llega, acierta 95 de cada 100. */
export const SURE = .8
/** `here`: consta en el punto (sin datos del punto, no se sabe y no viene). */
export interface Guess { id: number; p: number; here?: boolean }
/** Los más probables, y la nota de cada especie del catálogo para poder afinar si la persona da una pista. */
export interface Verdict { top: Guess[]; score: Map<number, number> }
export interface Book { ids: Int32Array; v: Int8Array; len: Float32Array }
/** El catálogo: cuántas especies, sus números de iNaturalist y lo que el modelo espera ver de cada una. */
export function openBook(b: ArrayBuffer): Book {
  const n = new DataView(b).getInt32(0, true), ids = new Int32Array(b, 4, n), v = new Int8Array(b, 4 + n * 4, n * DIM), len = new Float32Array(n)
  for (let i = 0; i < n; i++) { let s = 0; for (let j = i * DIM, e = j + DIM; j < e; j++) s += v[j] * v[j]; len[i] = Math.sqrt(s) || 1 }
  return { ids, v, len }
}
/** Los más parecidos. Lo más probable va primero aunque no conste en el punto (y se dice); detrás, siempre antes lo que sí consta.
 *  Medido con 300 fotos: la primera acierta igual que ordenando solo por parecido. */
export function rank(x: Float32Array, { ids, v, len }: Book, near: ReadonlyMap<number, number>, k = 12): Verdict {
  let l = 0; for (const a of x) l += a * a; l = Math.sqrt(l) || 1; const n = ids.length, s = new Float32Array(n)
  for (let i = 0; i < n; i++) { let d = 0; for (let j = 0, o = i * DIM; j < DIM; j++) d += x[j] * v[o + j]; const c = near.get(ids[i]); s[i] = 100 * d / (l * len[i]) + (c === undefined ? 0 : 2 + .25 * Math.log(c + 1)) }
  const top = Array.from(s.keys()).sort((a, b) => s[b] - s[a]).slice(0, 50), max = s[top[0]], sum = top.reduce((a, i) => a + Math.exp(s[i] - max), 0)
  const g = top.map((i): Guess => ({ id: ids[i], p: Math.exp(s[i] - max) / sum, ...(near.size ? { here: near.has(ids[i]) } : {}) })), rest = g.slice(1)
  return { top: (near.size ? [g[0], ...rest.filter(x => x.here), ...rest.filter(x => !x.here)] : g).slice(0, k), score: new Map(Array.from(ids, (id, i) => [id, s[i]])) }
}

/** Lo rodeado con el dedo, en píxeles de la imagen. */
export interface Ring { x: number; y: number; r: number }
/** El cuadrado que se mira, siempre dentro de la imagen. */
export function square(w: number, h: number, g: Ring): [x: number, y: number, side: number] {
  const a = Math.max(Math.min(24, w, h), Math.min(g.r * 2.2, w, h)), fit = (c: number, m: number) => Math.max(0, Math.min(m - a, c - a / 2)); return [fit(g.x, w), fit(g.y, h), a]
}
/** De un trazo a mano alzada, o de un toque, a un círculo. */
export function ringOf(p: [number, number][], w: number, h: number): Ring {
  const xs = p.map(a => a[0]), ys = p.map(a => a[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), r = Math.max(x1 - x0, y1 - y0) / 2, m = Math.min(w, h)
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, r: r < m * .04 ? m * .18 : Math.min(r, m / 2) }
}
/** Los momentos de un vídeo que vale la pena mirar: nítidos y separados entre sí. */
export function moments(looks: Look[], max = 4): number[] {
  const best = [...looks].sort((a, b) => b.sharp - a.sharp), out: Look[] = [], gap = looks.length > 1 ? (looks.at(-1)!.t - looks[0].t) / (max + 1) : 0
  for (const l of best) if (out.length < max && out.every(o => Math.abs(o.t - l.t) >= gap)) out.push(l)
  return out.map(l => l.t).sort((a, b) => a - b)
}

/** Dónde se apunta lo visto en una foto: su inmersión; si no tiene, la de ese día en ese punto; si no tiene fecha, la última que se hizo allí. */
export const homeOf = (m: Media, dives: Dive[]): Dive | undefined => dives.find(d => d.id === m.diveId) ?? (m.siteId ? dives.filter(d => d.siteId === m.siteId && (!m.taken || d.date.slice(0, 10) === m.taken.slice(0, 10))).sort((a, b) => a.date.localeCompare(b.date)).at(-1) : undefined)
/** Solo se pregunta por una foto si luego se podrá apuntar en algún sitio. */
export const canName = (m: Media, dives: Dive[]) => !!homeOf(m, dives) || !!(m.siteId && m.taken)
/** Pasa lo reconocido al diario: qué inmersiones y qué fotos cambian. Lo que se quita de una foto solo sale de la inmersión si no está en otra. */
export function note(looked: { m: Media; seen: string[] }[], dives: Dive[], media: Media[], siteOf: (id: string) => Site | undefined, key: (n: string) => string): { dives: Dive[]; media: Media[] } {
  const all = new Map(dives.map(d => [d.id, d])), now = new Map(media.map(m => [m.id, m])), hit = new Set<string>(), out: Media[] = [], gone: [string, string][] = []
  for (const { m, seen } of looked) {
    let d = homeOf(m, [...all.values()]); const site = m.siteId ? siteOf(m.siteId) : undefined
    if (!d && seen.length && site && m.taken) { d = { id: crypto.randomUUID(), date: m.taken.slice(0, 16), name: site.name, siteId: site.id, lat: site.lat, lon: site.lon, species: [], source: 'manual' }; all.set(d.id, d); hit.add(d.id) }
    const x: Media = { ...m, seen, ...(d ? { diveId: d.id } : {}) }; out.push(x); now.set(x.id, x); if (!d) continue
    const have = new Set(d.species.map(key)), add = seen.filter(n => !have.has(key(n))); if (add.length) { all.set(d.id, { ...d, species: [...d.species, ...add] }); hit.add(d.id) }
    const keep = new Set(seen.map(key)); for (const n of m.seen ?? []) if (!keep.has(key(n))) gone.push([d.id, key(n)])
  }
  for (const [id, k] of gone) { const d = all.get(id)!; if ([...now.values()].some(m => m.diveId === id && m.seen?.some(n => key(n) === k))) continue; all.set(id, { ...d, species: d.species.filter(n => key(n) !== k) }); hit.add(id) }
  return { dives: [...hit].map(id => all.get(id)!), media: out }
}

/** Una aparición: el mismo animal en instantes seguidos de un vídeo. */
export interface Sighting { id: number; from: number; to: number; at: number[]; p: number; here?: boolean }
/** Junta lo que ve el ojo en cada instante: un animal que sale en varios seguidos es una sola aparición. Solo cuenta lo que tiene cierta seguridad. */
export function sightings(seen: { t: number; top?: Guess }[], min = .25, join = 20): Sighting[] {
  const out: Sighting[] = []
  for (const [i, x] of seen.entries()) {
    const g = x.top; if (!g || g.p < min) continue
    const last = out.findLast(o => o.id === g.id)
    if (last && x.t - last.to <= join) { last.to = x.t; last.at.push(i); last.p = Math.max(last.p, g.p) } else out.push({ id: g.id, from: x.t, to: x.t, at: [i], p: g.p, here: g.here })
  }
  return out
}
/** «1:05». */
export const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`
