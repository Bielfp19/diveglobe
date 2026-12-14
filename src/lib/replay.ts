import type { Dive, Media } from '../types'
export type Track = [second: number, depth: number][]

/** El perfil del ordenador o, si no hay, uno dibujado con la profundidad y la duración: bajada, fondo que va subiendo y parada a 5 m. */
export function trackOf(d: Dive): { pts: Track; real: boolean } | null {
  if (d.profile && d.profile.length > 3 && d.profile.at(-1)![0] > 0) {
    const p = d.profile.map(([s, m]): [number, number] => [s, Math.max(0, m)]); if (p[0][1] > .5) p.unshift([0, 0]); if (p.at(-1)![1] > .5) p.push([p.at(-1)![0] + Math.ceil(p.at(-1)![1] / 9 * 60), 0]); return { pts: p, real: true }
  }
  if (!d.maxDepth) return null
  const end = (d.duration ?? 45) * 60, m = d.maxDepth, down = Math.min(end * .2, m / 15 * 60), stop = Math.min(5, m * .5), up = end - 60 - Math.min(180, end * .08)
  return { pts: [[0, 0], [down, m], [end * .35, m * .95], [end * .55, m * .7], [end * .72, m * .5], [Math.max(end * .8, up - 60), Math.max(stop, m * .3)], [up, stop], [end - 60, stop], [end, 0]].sort((a, b) => a[0] - b[0]) as Track, real: false }
}
export function depthAt(p: Track, s: number) {
  if (s <= p[0][0]) return p[0][1]; let lo = 0, hi = p.length - 1; if (s >= p[hi][0]) return p[hi][1]
  while (hi - lo > 1) { const k = lo + hi >> 1; if (p[k][0] <= s) lo = k; else hi = k }
  const [a, x] = p[lo], [b, y] = p[hi]; return b === a ? y : x + (y - x) * (s - a) / (b - a)
}

export interface Moment { m: Media; at: number; exact: boolean }
/** Coloca cada foto en su segundo. Si el reloj de la cámara va a otra hora (viajes), busca el desfase de medias horas más pequeño que las mete todas
 *  en la inmersión. Las que no encajan, o si la inmersión no tiene hora, se reparten en orden y se marcan como aproximadas. `nudge`: minutos que corrige la persona. */
export function moments(media: Media[], d: Dive, end: number, nudge = 0): { list: Moment[]; shift: number } {
  const all = [...media].sort((a, b) => (a.taken ?? '~').localeCompare(b.taken ?? '~')), ms = (x: string) => Date.parse(x.slice(0, 19) + (x.length === 16 ? ':00' : '') + 'Z'), inside = (s: number) => s >= -120 && s <= end + 240
  const start = d.date.length > 10 ? ms(d.date) : NaN, sec = all.map(m => m.taken && m.taken.length > 10 ? (ms(m.taken) - start) / 1e3 : NaN), timed = sec.filter(Number.isFinite)
  let shift = 0
  if (timed.length && !timed.some(inside)) for (let k = 1; k <= 28 && !shift; k++) for (const s of [k, -k]) if (timed.every(x => inside(x + s * 1800))) { shift = s * 30; break }
  const placed = sec.map(x => x + (shift + nudge) * 60), loose = placed.map((x, i) => inside(x) ? -1 : i).filter(i => i >= 0)
  return { shift, list: all.map((m, i) => { const k = loose.indexOf(i); return k < 0 ? { m, at: Math.min(end, Math.max(0, placed[i])), exact: true } : { m, at: end * (.15 + .7 * (k + .5) / loose.length), exact: false } }).sort((a, b) => a.at - b.at) }
}

/* El agua pierde color con la cota: los mismos tonos que los paneles. */
const WATER: [number, number[]][] = [[0, [143, 227, 217]], [6, [53, 195, 201]], [14, [7, 115, 153]], [24, [6, 79, 124]], [36, [5, 55, 95]], [55, [3, 29, 56]], [90, [2, 14, 28]]]
export const hue = (m: number) => { let i = 1; while (i < WATER.length - 1 && WATER[i][0] < m) i++; const [a, x] = WATER[i - 1], [b, y] = WATER[i], k = Math.max(0, Math.min(1, (m - a) / (b - a))); return `rgb(${x.map((v, j) => Math.round(v + (y[j] - v) * k)).join()})` }
