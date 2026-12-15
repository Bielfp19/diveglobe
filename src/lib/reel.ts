import type { Dive, Media } from '../types'
import { dice, hash } from './cards'
import { boatAt, diver, INK, kind, kindOf, paint, palette, type Pal } from './critters'
import type { Species } from './data'
import { depthAt, hue, moments, trackOf, type Track } from './replay'

/* La peli: qué trozos entran, en qué orden y cómo se pinta cada instante. El montaje no toca el DOM y la pintura es una función del tiempo,
   así que la vista previa y el archivo exportado son la misma película. */
export const BEAT = .6
/** Una mirada a un instante: nitidez, luz (0 a 1), cambio respecto al anterior y una huella de 8×8 para reconocer repetidas. */
export interface Look { t: number; sharp: number; light: number; move: number; sig: number[] }
export interface Source { m: Media; len: number; looks: Look[]; w: number; h: number; moving: boolean }
export interface Being { name: string; k: string; pal: Pal }
interface Part { t0: number; dur: number }
export interface Shot extends Part { kind: 'shot'; m: Media; from: number; moving: boolean; dive: number; sec: number; depth?: number; minute?: number; side: 1 | -1; wipe: boolean }
export type Scene = (Part & { kind: 'cover' | 'end' }) | (Part & { kind: 'title'; dive: number }) | (Part & { kind: 'seen'; list: Being[]; depth: number }) | Shot
export interface Leg { name: string; place: string; date: string; track: Track | null; end: number; facts: string[] }
export interface Reel { title: string; place: string; date: string; facts: string[]; legs: Leg[]; scenes: Scene[]; len: number; seed: number; words: { min: string; seen: string } }

const gap = (a: number[], b: number[]) => a.length && a.length === b.length ? a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length : 1
/** Cuánto vale un instante: nítido, ni negro ni quemado, y con algo de movimiento pero sin sacudidas. */
export const worth = (l: Look) => Math.min(1, l.sharp) * (l.light < .06 ? .1 : l.light < .14 ? .6 : l.light > .9 ? .4 : 1) * (l.move > .3 ? .45 : l.move > .16 ? .8 : 1)

/** Los mejores trozos de un vídeo, sin solaparse ni parecerse. `hot` son los segundos donde se apuntó un animal: valen más,
 *  y con `only` solo cuentan ellos (la peli de un animal enseña el animal, no el arrecife de al lado). */
export function windows(s: Source, dur: number, max: number, hot: number[] = [], only = false): { from: number; score: number }[] {
  if (!s.moving || s.len <= dur + .4) return [{ from: 0, score: s.looks.length ? Math.max(...s.looks.map(worth)) : .5 }]
  const last = s.len - dur - .1, out: { from: number; score: number; sig: number[] }[] = [], at = (t: number) => Math.max(0, Math.min(last, t - dur / 2))
  const near = (t: number) => s.looks.reduce<Look | null>((b, l) => !b || Math.abs(l.t - t) < Math.abs(b.t - t) ? l : b, null)
  if (only && hot.length) {
    const all = hot.map(t => ({ from: at(t), score: .4 + .6 * (near(t) ? worth(near(t)!) : .5) })).sort((a, b) => b.score - a.score), got: typeof all = []
    for (const w of all) if (got.length < max && got.every(o => Math.abs(o.from - w.from) > dur * .8)) got.push(w)
    return got
  }
  // el principio y el final suelen ser el dedo en el botón
  const edge = Math.min(1.5, s.len * .08), all = s.looks.map(l => ({ from: at(l.t), score: worth(l) * (l.t < edge || l.t > s.len - edge ? .5 : 1) * (hot.some(h => Math.abs(h - l.t) < dur * .6) ? 1.8 : 1), sig: l.sig })).sort((a, b) => b.score - a.score)
  for (const w of all) { if (out.length >= max) break; if (out.every(o => Math.abs(o.from - w.from) > dur + .5 && gap(o.sig, w.sig) > .035)) out.push(w) }
  return (out.length ? out : [{ from: last / 2, score: .3, sig: [] }]).map(({ from, score }) => ({ from, score }))
}

/** Un vídeo mirado segundo a segundo: lo corta en escenas (cuando cambia la imagen, y al menos cada 6 s, porque un pez que cruza el azul
 *  apenas cambia la huella) y de cada una se queda el instante que más vale. Si salen demasiados, los mejores sin amontonarse. */
export function scenes(looks: Look[], max: number): number[] {
  const parts: Look[][] = []; let cur: Look[] = []
  for (const l of looks) { if (cur.length && (gap(l.sig, cur[0].sig) > .05 || l.t - cur[0].t >= 6)) { parts.push(cur); cur = [] } cur.push(l) }
  if (cur.length) parts.push(cur)
  const best = parts.map(p => p.reduce((a, b) => worth(b) > worth(a) ? b : a)).filter(l => worth(l) > .15)
  if (best.length <= max) return best.map(l => l.t)
  const span = (looks.at(-1)!.t - looks[0].t) / (max * 2), out: Look[] = []
  for (const l of [...best].sort((a, b) => worth(b) - worth(a))) if (out.length < max && out.every(o => Math.abs(o.t - l.t) >= span)) out.push(l)
  return out.map(l => l.t).sort((a, b) => a - b)
}

export interface Story { title: string; place: string; date: string; facts: string[]; legs: (Leg & { dive: Dive })[]; seen: Being[]; words: Reel['words']; sp?: string }
const MAX = 14
/** El montaje. `cut` cambia la selección y el orden de los encuadres para quien quiera otra versión. */
export function plan(src: Source[], st: Story, cut = 0): Reel {
  const seed = hash(st.legs.map(l => l.dive.id).join() + cut), roll = dice(seed), videos = src.filter(s => s.moving).length
  const each = Math.max(1, Math.min(6, Math.ceil(MAX / Math.max(1, src.length)))), pool = st.legs.flatMap((leg, i) => {
    const mine = src.filter(s => s.m.diveId === leg.dive.id), at = leg.end ? moments(mine.map(s => s.m), leg.dive, leg.end, leg.dive.shift ?? 0).list : []
    return mine.flatMap(s => { const p = at.find(x => x.m.id === s.m.id), hot = (s.m.marks ?? []).filter(([, x]) => !st.sp || x === st.sp).map(([t]) => t); return windows(s, 3.6, s.moving ? Math.min(each, Math.max(1, Math.floor(s.len / 8))) : 1, hot, !!st.sp).map(w => ({ s, i, from: w.from, score: w.score * (cut ? .75 + roll() * .5 : 1) * (s.moving ? 1.15 : 1), sec: (p?.at ?? 0) + w.from, exact: !!p?.exact, sig: s.looks.reduce<Look | null>((b, l) => !b || Math.abs(l.t - w.from - 1.8) < Math.abs(b.t - w.from - 1.8) ? l : b, null)?.sig ?? [] })) })
  })
  // de una ráfaga, la mejor; y que todas las inmersiones salgan al menos una vez
  const best = [...pool].sort((a, b) => b.score - a.score), keep: typeof pool = []
  for (const x of best) if (!keep.some(k => k.i === x.i && !k.s.moving && !x.s.moving && Math.abs(k.sec - x.sec) < 45 && gap(k.sig, x.sig) < .05)) keep.push(x)
  const must = st.legs.length > MAX ? [] : st.legs.flatMap((_, i) => keep.filter(x => x.i === i).slice(0, 1)), max = Math.max(MAX, must.length), chosen = [...new Set([...must, ...keep])].slice(0, max).sort((a, b) => a.i - b.i || a.sec - b.sec)
  const scenes: Scene[] = []; let t = 0, leg = -1, named = '', was: number | undefined; const add = (s: any, beats: number) => { scenes.push({ ...s, t0: t, dur: beats * BEAT }); t += beats * BEAT }
  add({ kind: 'cover' }, 5); const half = Math.ceil(chosen.length * .6)
  chosen.forEach((x, n) => {
    // con muchas inmersiones (la peli de un país), un rótulo por punto y no por inmersión
    const l = st.legs[x.i]; if (st.legs.length > 1 && x.i !== leg && (st.legs.length <= 6 || l.name !== named)) { add({ kind: 'title', dive: x.i }, 3); named = l.name }
    const depth = l.track ? depthAt(l.track, x.sec) : undefined, wipe = n === 0 || x.i !== leg || (depth !== undefined && was !== undefined && Math.abs(depth - was) > 4); leg = x.i; was = depth
    add({ kind: 'shot', m: x.s.m, from: x.from, moving: x.s.moving, dive: x.i, sec: x.sec, depth, minute: x.exact && l.end ? Math.floor(x.sec / 60) : undefined, side: roll() < .5 ? 1 : -1, wipe }, x.s.moving ? (videos < 3 && x.s.len > 6 ? 7 : 6) : chosen.length > 9 ? 3 : 4)
    if (n + 1 === half && st.seen.length) add({ kind: 'seen', list: st.seen.slice(0, 5), depth: was ?? 12 }, 6)
  })
  add({ kind: 'end' }, 6)
  return { title: st.title, place: st.place, date: st.date, facts: st.facts, legs: st.legs.map(({ dive, ...l }) => l), scenes, len: t, seed, words: st.words }
}
export const legOf = (d: Dive, name: string, place: string, date: string, facts: string[]) => { const k = trackOf(d); return { dive: d, name, place, date, facts, track: k?.pts ?? null, end: k ? k.pts.at(-1)![0] : 0 } }
export const being = (sp: Species, name: string): Being => { const k = kindOf(sp); return { name, k, pal: palette(sp, k) } }
export const sceneAt = (r: Reel, t: number) => { let i = r.scenes.length - 1; while (i > 0 && r.scenes[i].t0 > t) i--; return i }

// ───────────── pintura ─────────────
type C = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
export interface Frame { src: CanvasImageSource; w: number; h: number }
const FOAM = '#f1fbf8', TANK = '#ffd426', ease = (k: number) => { k = Math.max(0, Math.min(1, k)); return 1 - (1 - k) ** 3 }, inout = (k: number) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k) }
const font = (c: C, px: number, wide: CanvasFontStretch = 'expanded') => { c.font = `900 ${px}px "Anybody Variable", "Arial Black", sans-serif`; c.fontKerning = 'none'; try { c.fontStretch = wide } catch { /* Safari */ } }
const body = (c: C, px: number) => { c.font = `700 ${px}px "Archivo Variable", sans-serif`; try { c.fontStretch = 'normal' } catch { /* Safari */ } }

/** Parte un nombre en una, dos o tres líneas y busca el cuerpo más grande que cabe. */
function fit(c: C, text: string, w: number, h: number, max: number) {
  const words = text.split(/\s+/), tries: string[][] = [[text]]
  for (let a = 1; a < words.length; a++) { tries.push([words.slice(0, a).join(' '), words.slice(a).join(' ')]); for (let b = a + 1; b < words.length; b++) tries.push([words.slice(0, a).join(' '), words.slice(a, b).join(' '), words.slice(b).join(' ')]) }
  let best = { px: 0, lines: [text] }; for (const lines of tries.slice(0, 40)) { font(c, 100); const px = Math.min(max, w / Math.max(...lines.map(l => c.measureText(l).width)) * 100, h / lines.length / .98); if (px > best.px * 1.04) best = { px, lines } }
  return best
}
/** Corta un nombre por palabras para que quepa a lo ancho. */
const wrap = (c: C, text: string, w: number) => text.split(' ').reduce<string[]>((l, x) => { const a = l.length ? `${l.at(-1)} ${x}` : x; if (l.length && c.measureText(a).width <= w) l[l.length - 1] = a; else l.push(x); return l }, [])
const wave = (c: C, W: number, H: number, y: number, t: number, u: number, amp = 16) => { c.beginPath(); c.moveTo(-10, H + 10); for (let x = -10; x <= W + 24 * u; x += 24 * u) c.lineTo(x, y + Math.sin(x / (72 * u) + t * 1.7) * amp * u); c.lineTo(W + 10, H + 10); c.closePath() }
const bubbles = (c: C, W: number, top: number, bottom: number, t: number, u: number, n: number, col = 'rgba(241,251,248,.75)') => { c.strokeStyle = col; c.lineWidth = 3.5 * u; for (let i = 0; i < n; i++) { const r = (5 + i * 7 % 13) * u, sp = (110 + i * 37 % 90) * u, span = bottom - top + 80 * u, y = bottom + 40 * u - ((t * sp + i * 211 * u) % span); if (y < top + r) continue; c.beginPath(); c.arc((i * 0.6180339 % 1) * W + Math.sin(t * 2 + i) * 12 * u, y, r, 0, 7); c.stroke() } }

/** La foto o el vídeo llena el marco y se desliza despacio por donde sobra. */
function picture(c: C, f: Frame, W: number, H: number, k: number, side: number, moving: boolean) {
  const z = moving ? 1.02 : 1.05 + .09 * k, s = Math.max(W / f.w, H / f.h) * z, w = f.w * s, h = f.h * s, slide = (k - .5) * side * (moving ? .16 : .62), px = (w - W) * (.5 + slide), py = (h - H) * (.46 + (w - W > 4 ? 0 : slide * .6)); c.drawImage(f.src, -px, -py, w, h)
}

/** La franja de agua: el color es la cota, y el buceador va por su perfil. */
function band(c: C, r: Reel, sh: Shot, W: number, H: number, top: number, t: number, u: number, depth: number | undefined, sec: number) {
  const leg = r.legs[sh.dive], tall = H > W, pad = (tall ? 64 : 70) * u
  wave(c, W, H, top, t, u, 14); c.fillStyle = hue(depth ?? 8); c.fill(); c.lineWidth = 9 * u; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke()
  const light = (depth ?? 8) < 11, ink = light ? INK : FOAM; c.fillStyle = ink; c.textBaseline = 'alphabetic'; c.textAlign = 'left'
  if (depth === undefined) { const f = fit(c, leg.name, W - pad * 2, 150 * u, 110 * u); font(c, f.px); f.lines.forEach((l, i) => c.fillText(l, pad, top + (72 * u) + f.px * (.8 + i * .98))); return }
  const big = (tall ? 190 : 150) * u, base = top + (tall ? 212 : 178) * u, n = Math.round(depth).toString(); font(c, big); c.fillText(n, pad - 6 * u, base); const nw = c.measureText(n).width; font(c, big * .42); c.fillText('m', pad + nw + 8 * u, base)
  if (sh.minute !== undefined) { c.textAlign = 'right'; font(c, (tall ? 58 : 50) * u); c.fillText(`${r.words.min} ${Math.floor(sec / 60)}`, tall ? W - pad : W * .39, base) }
  if (!leg.track) return
  const x0 = tall ? pad : W * .42, x1 = W - pad, y0 = top + (tall ? 262 : 62) * u, y1 = tall ? H - 76 * u : H - 52 * u, deep = Math.max(...leg.track.map(p => p[1])), X = (s: number) => x0 + s / leg.end * (x1 - x0), Y = (m: number) => y0 + m / deep * (y1 - y0), line = (to: number) => { c.beginPath(); for (let i = 0; i <= 90; i++) { const s = to * i / 90; c.lineTo(X(s), Y(depthAt(leg.track!, s))) } }
  c.lineCap = 'round'; c.lineWidth = 7 * u; c.globalAlpha = .45; c.strokeStyle = ink; line(leg.end); c.stroke(); c.globalAlpha = 1; c.strokeStyle = TANK; c.lineWidth = 9 * u; if (light) { c.lineWidth = 17 * u; c.strokeStyle = INK; line(sec); c.stroke(); c.lineWidth = 8 * u; c.strokeStyle = TANK } line(sec); c.stroke()
  const a = Math.max(0, sec - leg.end * .02), tilt = Math.max(-.8, Math.min(.8, Math.atan2(Y(depthAt(leg.track, sec + leg.end * .02)) - Y(depthAt(leg.track, a)), X(leg.end * .04) - x0))); c.save(); c.translate(X(sec), Y(depthAt(leg.track, sec))); c.rotate(tilt); c.scale(u * 1.05, u * 1.05); diver(c as CanvasRenderingContext2D, t); c.restore()
}

/** Cielo amarillo, barca y el nombre medio hundido. Luego sube el agua y empieza la bajada. */
function cover(c: C, r: Reel, W: number, H: number, t: number, dur: number, u: number) {
  c.fillStyle = TANK; c.fillRect(0, 0, W, H); const go = inout((t - dur + .75) / .75), sea = H * .58 - go * H * .75, pad = 60 * u, tall = H > W, f = fit(c, r.title, tall ? W - pad * 2 : W * .62, H * (tall ? .3 : .36), 330 * u)
  const rise = ease(t / .7); wave(c, W, H, sea - 36 * u, t * .7 + 2, u, 20); c.fillStyle = '#8fe3d9'; c.fill()
  c.save(); c.translate(W * (tall ? .5 : .82), sea - 30 * u + Math.sin(t * 2) * 8 * u); c.rotate(Math.sin(t * 1.7) * .04); c.scale(u * 2.5, u * 2.5); boatAt(c as CanvasRenderingContext2D); c.restore()
  wave(c, W, H, sea, t, u, 22); c.fillStyle = '#35c3c9'; c.fill(); wave(c, W, H, sea + 70 * u, t * 1.2 + 1, u, 22); c.fillStyle = '#077399'; c.fill()
  const top = H * (tall ? .17 : .12) + (1 - rise) * 40 * u; c.globalAlpha = rise * (1 - go); c.fillStyle = INK; c.textAlign = tall ? 'center' : 'left'; c.textBaseline = 'alphabetic'; const x = tall ? W / 2 : pad; font(c, f.px); f.lines.forEach((l, i) => c.fillText(l, x, top + f.px * (.78 + i * .95)))
  c.fillStyle = FOAM; font(c, 62 * u); const y = sea + H * (tall ? .2 : .24); c.textAlign = 'center'; if (r.place) c.fillText(r.place, W / 2, y); body(c, 42 * u); c.fillText(r.date, W / 2, y + (r.place ? 70 : 0) * u); c.globalAlpha = 1
  bubbles(c, W, sea + 100 * u, H, t, u, 12)
}
function title(c: C, leg: Leg, W: number, H: number, t: number, u: number) {
  c.fillStyle = '#35c3c9'; c.fillRect(0, 0, W, H); wave(c, W, H, H * .66, t, u, 22); c.fillStyle = '#077399'; c.fill(); bubbles(c, W, H * .7, H, t, u, 9)
  const pad = 70 * u, f = fit(c, leg.name, W - pad * 2, H * .34, 260 * u), k = ease(t / .4); c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; font(c, f.px); const top = H * .56 - f.lines.length * f.px * .95 + (1 - k) * 50 * u; c.globalAlpha = k; f.lines.forEach((l, i) => c.fillText(l, W / 2, top + f.px * (.78 + i * .95))); c.fillStyle = FOAM; body(c, 46 * u); c.fillText([leg.place, leg.date].filter(Boolean).join(', '), W / 2, H * .78); c.globalAlpha = 1
}
/** Los animales que viste, nadando. Dibujados por nosotros: sin fotos ajenas en una película que se va a compartir. */
function seen(c: C, r: Reel, s: Extract<Scene, { kind: 'seen' }>, W: number, H: number, t: number, u: number) {
  const g = c.createLinearGradient(0, 0, 0, H), d = Math.max(4, s.depth); g.addColorStop(0, hue(Math.max(2, d - 9))); g.addColorStop(1, hue(d + 12)); c.fillStyle = g; c.fillRect(0, 0, W, H); bubbles(c, W, 0, H, t, u, 14, 'rgba(241,251,248,.4)')
  const tall = H > W, n = s.list.length, head = H * (tall ? .13 : .16), light = d < 14; c.fillStyle = light ? INK : FOAM; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; const f = fit(c, r.words.seen, W * .88, 130 * u, 110 * u); font(c, f.px); f.lines.forEach((l, i) => c.fillText(l, W / 2, head + i * f.px)); const top = head + 60 * u, room = H - top - (tall ? 190 : 40) * u
  s.list.forEach((b, i) => {
    const k = ease((t - i * BEAT * .5) / .7), dir = i % 2 ? -1 : 1, col = tall ? .5 + dir * -.16 : (i + .5) / n, row = tall ? (i + .5) / n : .45, size = (tall ? Math.min(480 * u, room / n * .8) : Math.min(480 * u, W / n * .92)), x = W * col + (1 - k) * -dir * W * .9, y = top + room * row + Math.sin(t * 1.6 + i * 2) * 8 * u, q = kind(b.k), high = b.k === 'mola' || b.k === 'horse', z = size / 100 * (high ? .72 : Math.max(.75, Math.min(1.1, q.size / 110)))
    c.save(); c.translate(x, y); c.scale(z * dir, z); paint(c as CanvasRenderingContext2D, b.k, b.pal, t * 1.2 + i * 5); c.restore()
    body(c, (tall || n < 4 ? 44 : 36) * u); c.lineWidth = 11 * u; c.lineJoin = 'round'; c.strokeStyle = INK; c.fillStyle = '#fff'; const lines = wrap(c, b.name, tall ? W * .6 : W / n - 30 * u), w = Math.max(...lines.map(l => c.measureText(l).width)) / 2 + 24 * u, lx = Math.max(w, Math.min(W - w, x)), ly = y + size * .5 + (high ? 64 : 18) * u; c.globalAlpha = k; lines.forEach((l, j) => { const yy = ly + j * 46 * u; c.strokeText(l, lx, yy); c.fillText(l, lx, yy) }); c.globalAlpha = 1
  })
}
function end(c: C, r: Reel, W: number, H: number, t: number, dur: number, u: number) {
  c.fillStyle = '#077399'; c.fillRect(0, 0, W, H); bubbles(c, W, 0, H, t, u, 14); const up = inout(t / .8), sea = H * (-.1 + up * .78); c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip(); c.fillStyle = TANK; c.fillRect(0, 0, W, sea); wave(c, W, H, sea - 30 * u, t * .8 + 2, u, 20); c.fillStyle = '#8fe3d9'; c.fill(); wave(c, W, H, sea, t, u, 22); c.fillStyle = '#35c3c9'; c.fill(); wave(c, W, H, sea + 64 * u, t * 1.2, u, 22); c.fillStyle = '#077399'; c.fill(); c.restore()
  const tall = H > W, list = r.facts.slice(0, 4), px = Math.min(150 * u, H * .46 / Math.max(1, list.length)); c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'alphabetic'
  list.forEach((x, i) => { const k = ease((t - .7 - i * BEAT * .5) / .35); if (k <= 0) return; const f = fit(c, x, W * .86, px, px); font(c, f.px); c.globalAlpha = k; c.fillText(x.replace('°C', '°\u2009C'), W / 2, H * (tall ? .16 : .14) + px * (.8 + i * 1.08) + (1 - k) * 40 * u) }); c.globalAlpha = ease((t - 1.6) / .5)
  c.fillStyle = FOAM; font(c, 92 * u); c.fillText('DiveGlobe', W / 2, H * (tall ? .86 : .92)); c.globalAlpha = 1; const dark = ease((t - dur + .35) / .35); if (dark > 0) { c.fillStyle = `rgba(4,18,29,${dark})`; c.fillRect(0, 0, W, H) }
}

/** Pinta el instante `t`. `frame` da la imagen de cada toma; si aún no está, queda el color del agua. */
export function paintReel(c: C, W: number, H: number, r: Reel, t: number, frame: (s: Shot, local: number) => Frame | undefined) {
  const i = sceneAt(r, t), s = r.scenes[i], local = Math.max(0, t - s.t0), u = Math.min(W, H) / 1080, tall = H > W, top = H * (tall ? .69 : .74); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1
  const shot = (sh: Shot, at: number) => {
    const before = r.scenes.slice(0, r.scenes.indexOf(sh)).findLast((x): x is Shot => x.kind === 'shot' && x.dive === sh.dive), k = inout(at / .9), depth = sh.depth === undefined ? undefined : (before?.depth ?? 0) + (sh.depth - (before?.depth ?? 0)) * k, sec = (before?.sec ?? 0) + (sh.sec - (before?.sec ?? 0)) * k + Math.max(0, at - .9)
    c.fillStyle = hue(depth ?? 8); c.fillRect(0, 0, W, H); const f = frame(sh, at); if (f?.w) { c.save(); c.beginPath(); c.rect(0, 0, W, top + 24 * u); c.clip(); const hit = 1 + .05 * (1 - ease(at / .3)); c.translate(W / 2, top / 2); c.scale(hit, hit); c.translate(-W / 2, -top / 2); picture(c, f, W, top + 24 * u, Math.min(1, at / sh.dur), sh.side, sh.moving); c.restore() }
    band(c, r, sh, W, H, top, t, u, depth, sec)
  }
  const draw = (x: Scene, at: number) => x.kind === 'cover' ? cover(c, r, W, H, at, x.dur, u) : x.kind === 'title' ? title(c, r.legs[x.dive], W, H, at, u) : x.kind === 'seen' ? seen(c, r, x, W, H, at, u) : x.kind === 'shot' ? shot(x, at) : end(c, r, W, H, at, x.dur, u)
  // el agua sube y trae la escena siguiente; entre tomas a la misma cota, corte a compás
  const wipe = i > 0 && local < .5 && (s.kind !== 'shot' || s.wipe); if (!wipe) return draw(s, local)
  const p = r.scenes[i - 1]; draw(p, p.dur - .001); c.save(); const y = H * (1.04 - 1.1 * inout(local / .5)); wave(c, W, H, y, t * 3, u, 26); c.clip(); draw(s, local); c.restore(); wave(c, W, H * 3, y, t * 3, u, 26); c.lineWidth = 12 * u; c.strokeStyle = i === 1 ? '#35c3c9' : FOAM; c.stroke()
}
