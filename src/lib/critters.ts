import type { Species } from './data'
import { hash } from './cards'

/* Los habitantes del arrecife, dibujados con la misma mano que el equipo: contorno de neopreno y colores planos.
   Cada uno mira a la derecha, mide unas 100 unidades y está centrado en el origen; los que viven posados se apoyan en y = 0. */
type C = CanvasRenderingContext2D
export type Pal = [string, string]
export const INK = '#0b1a20'
type Draw = (c: C, p: Pal, t: number) => void
const TAU = Math.PI * 2, W = 5

const path = (c: C, d: string, fill?: string, w = W) => { const p = new Path2D(d); if (fill) { c.fillStyle = fill; c.fill(p) } if (w) { c.lineWidth = w; c.strokeStyle = INK; c.stroke(p) } return p }
/** Trazo de color con contorno. */
const line = (c: C, d: string, col: string, w: number) => { const p = new Path2D(d); c.strokeStyle = INK; c.lineWidth = w + 7; c.stroke(p); c.strokeStyle = col; c.lineWidth = w; c.stroke(p) }
const bare = (c: C, d: string, col: string, w: number) => { c.strokeStyle = col; c.lineWidth = w; c.stroke(new Path2D(d)) }
const dot = (c: C, x: number, y: number, r: number, fill: string, w = 0) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = fill; c.fill(); if (w) { c.lineWidth = w; c.strokeStyle = INK; c.stroke() } }
const oval = (c: C, x: number, y: number, rx: number, ry: number, fill: string, w = 0, a = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, TAU); c.fillStyle = fill; c.fill(); if (w) { c.lineWidth = w; c.strokeStyle = INK; c.stroke() } }
const eye = (c: C, x: number, y: number, r = 6) => { dot(c, x, y, r, '#fff', 3.5); dot(c, x + r * .2, y, r * .45, INK) }
const at = (c: C, x: number, y: number, a: number, f: () => void, sx = 1, sy = 1) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(sx, sy); f(); c.restore() }
/** Rellena una silueta, pinta dentro y la contornea. */
const skin = (c: C, d: string, fill: string, f: () => void) => { const p = new Path2D(d); c.fillStyle = fill; c.fill(p); c.save(); c.clip(p); f(); c.restore(); c.lineWidth = W; c.strokeStyle = INK; c.stroke(p) }
const dots = (c: C, l: number[][], r: number, col: string) => l.forEach(([x, y]) => dot(c, x, y, r, col))

type Mark = 'bands' | 'lines' | 'spots' | 'half' | 'none'
const marks = (c: C, m: Mark, col: string, L: number, H: number) => {
  c.fillStyle = c.strokeStyle = col
  if (m === 'bands') for (const x of [-.22, .04, .27]) c.fillRect(x * L - L * .045, -H, L * .09, 2 * H)
  if (m === 'lines') { c.lineWidth = Math.max(3.5, H * .09); for (const y of [-.2, 0, .2]) { c.beginPath(); c.moveTo(-L, y * H); c.lineTo(L, y * H); c.stroke() } }
  if (m === 'spots') for (let i = 0; i < 12; i++) dot(c, (i % 4 - 1.8) * L * .19 + (i % 3) * 3, (Math.floor(i / 4) - 1) * H * .25 + (i % 2) * 4, Math.min(5, H * .07), col)
  if (m === 'half') c.fillRect(-L, H * .04, 2 * L, H)
}
interface F { H: number; tail: 'fork' | 'fan' | 'moon'; mark: Mark; fin?: number; blunt?: boolean; spikes?: boolean; L?: number }
const fish = ({ H, tail, mark, fin = .3, blunt, spikes, L = 92 }: F): Draw => (c, [a, b], t) => {
  const n = L * .5, k = -L * .3, h = H / 2, wag = Math.cos(t * 7)
  const T = tail === 'fork' ? `M0 -5L-${L * .24} -${h * .85 + 7}L-${L * .14} 0L-${L * .24} ${h * .85 + 7}L0 5Z`
    : tail === 'moon' ? `M0 -3C-8 -8 -12 -${h + 14} -${L * .2} -${h + 18}C-14 -8 -14 8 -${L * .2} ${h + 18}C-12 ${h + 14} -8 8 0 3Z`
      : `M0 -6C-${L * .1} -${h * .75} -${L * .22} -${h * .7} -${L * .23} -${h * .6}Q-${L * .17} 0 -${L * .23} ${h * .6}C-${L * .22} ${h * .7} -${L * .1} ${h * .75} 0 6Z`
  at(c, k + 3, 0, 0, () => path(c, T, b), .72 + .28 * wag)
  path(c, `M${-L * .24} ${-h * .55}C${-L * .22} ${-h - H * fin} ${L * .12} ${-h - H * fin} ${L * .2} ${-h * .7}Z`, b)
  path(c, `M${-L * .24} ${h * .55}C${-L * .2} ${h + H * fin * .8} ${-L * .02} ${h + H * fin * .8} ${L * .04} ${h * .8}Z`, b)
  if (spikes) for (let i = 0; i < 16; i++) { const q = i / 16 * TAU; bare(c, `M${Math.cos(q) * n * .8} ${Math.sin(q) * h * .95}L${Math.cos(q) * n * 1.02} ${Math.sin(q) * h * 1.25}`, INK, 3.5) }
  const nose = blunt ? n * .98 : n * .7, s = Math.max(5, h * .2)
  skin(c, `M${n} 2C${nose} ${-h * 1.05} ${-L * .05} ${-h * 1.35} ${k} ${-s}L${k} ${s}C${-L * .05} ${h * 1.35} ${nose} ${h * 1.05} ${n} 2Z`, a, () => marks(c, mark, b, L, H))
  at(c, L * .06, h * .18, .5 + Math.sin(t * 6) * .35, () => path(c, 'M4 -5C-8 -9 -18 -6 -20 0C-18 7 -8 8 4 5Z', b, 3.5))
  eye(c, n * .62, -h * .22, Math.min(7, 3.5 + H * .06)); path(c, `M${n - 2} ${h * .12 + 2}l-7 2`, undefined, 3)
}
const eel = (bands: boolean): Draw => (c, [a, b], t) => {
  const y = (x: number) => Math.sin(x * .055 - t * 3) * (11 - x * .05), p: string[] = []; for (let x = -62; x <= 48; x += 5) p.push(`${p.length ? 'L' : 'M'}${x} ${y(x).toFixed(1)}`)
  line(c, p.join(''), a, 14)
  if (bands) for (let x = -52; x < 34; x += 15) bare(c, `M${x} ${y(x) - 6}L${x} ${y(x) + 6}`, b, 6); else for (let x = -50, i = 0; x < 34; x += 11, i++) dot(c, x, y(x) + (i % 2 ? 3 : -3), 2.6, b)
  at(c, 50, y(48), 0, () => { path(c, 'M-6 -10C10 -14 18 -8 19 -2L8 1L18 5C12 11 2 11 -6 9', a, 4); dot(c, -5, 0, 7.5, a); eye(c, 5, -6, 4.5) })
}
const shark = (k: 'plain' | 'hammer' | 'whale' | 'zebra'): Draw => (c, [a, b], t) => {
  const s = Math.cos(t * 3.2), big = k === 'whale', H = big ? 20 : 15.5
  at(c, -44, 0, 0, () => path(c, 'M4 -5C-6 -10 -14 -26 -24 -33C-18 -14 -16 -4 -12 1C-16 6 -18 12 -19 18C-10 13 0 7 4 5Z', a), .7 + .3 * s)
  path(c, 'M-4 -14C-2 -24 -8 -32 -14 -36C-18 -26 -20 -18 -22 -11Z', a); path(c, 'M-34 -7l-7 -9l-2 10Z', a, 4); path(c, 'M-30 8l-8 8l-3 -9Z', a, 4)
  if (k === 'hammer') path(c, 'M46 -17C55 -18 58 -14 58 -8V9C58 15 54 18 46 17C49 9 49 -8 46 -17Z', a)
  skin(c, big ? 'M54 -4C50 -19 20 -21 0 -18C-22 -15 -40 -6 -46 -4V4C-36 10 -18 17 6 18C32 19 52 12 54 -4Z' : 'M56 0C44 -13 20 -17 2 -16C-20 -14 -38 -6 -46 -4V4C-36 8 -16 13 4 14C26 15 44 9 56 0Z', a, () => {
    c.fillStyle = k === 'zebra' ? a : '#f1fbf8'; c.fill(new Path2D(`M60 4Q10 ${big ? 10 : 6} -50 2V30H60Z`))
    if (big || k === 'zebra') for (let i = 0; i < 26; i++) dot(c, -38 + (i * 37 % 84), -H + 4 + (i * 13 % (H * .95)), 2.5, big ? '#f1fbf8' : b)
  })
  at(c, 14, 9, .35 + Math.sin(t * 1.6) * .08, () => path(c, 'M8 -3C2 6 -10 24 -20 27C-18 16 -12 4 -9 -3Z', a)); bare(c, 'M24 -6v9M29 -6v8M19 -6v9', INK, 2.5)
  if (k === 'hammer') eye(c, 54, -14, 3.5); else eye(c, big ? 43 : 41, -5, 4)
}
const ray = (k: 'manta' | 'eagle' | 'sting' | 'torpedo'): Draw => (c, [a, b], t) => {
  const f = Math.sin(t * (k === 'manta' ? 1.7 : 2.6)), w = 46 + f * 6, y = -f * 9
  if (k === 'torpedo') { line(c, 'M-18 0H-52', a, 10); path(c, 'M-52 -12L-66 -10L-62 0L-66 10L-52 12Z', a, 4) } else line(c, `M-18 0C-40 ${f * 6} -60 ${-f * 8} -84 ${f * 7}`, a, 3)
  if (k === 'manta') { path(c, 'M30 -10C38 -14 48 -14 52 -8C46 -6 40 -5 36 -3Z', a, 4); path(c, 'M30 10C38 14 48 14 52 8C46 6 40 5 36 3Z', a, 4) }
  skin(c, k === 'manta' ? `M34 -9C20 -14 8 -${w * .75} -18 ${-w - 10 + y * .5}C-14 -24 -20 -12 -24 0C-20 12 -14 24 -18 ${w + 10 - y * .5}C8 ${w * .75} 20 14 34 9Z`
    : k === 'eagle' ? `M42 -7C26 -12 12 -${w * .6} -16 ${-w - 6}C-14 -22 -18 -12 -24 0C-18 12 -14 22 -16 ${w + 6}C12 ${w * .6} 26 12 42 7C46 4 46 -4 42 -7Z`
      : `M36 0C30 -16 8 -${w * .78} -10 ${-w * .72}C-26 -${w * .5} -26 -14 -24 0C-26 14 -26 ${w * .5} -10 ${w * .72}C8 ${w * .78} 30 16 36 0Z`, a, () => {
    if (k === 'manta') { oval(c, 6, -17, 15, 8, b, 0, .7); oval(c, 6, 17, 15, 8, b, 0, -.7) } else for (let i = 0; i < 18; i++) dot(c, -20 + i * 29 % 46, -30 + i * 23 % 60, k === 'eagle' ? 2.8 : 3.6, b)
  })
  for (const s of [-1, 1]) dot(c, k === 'manta' ? 24 : 20, s * (k === 'manta' ? 11 : 8), 3.6, INK)
}
const turtle: Draw = (c, [a, b], t) => {
  const f = Math.sin(t * 2.2); path(c, 'M-34 4L-48 9L-36 12Z', a, 4)
  at(c, -22, 12, .7 + f * .25, () => path(c, 'M6 -4C-4 -2 -20 4 -24 10C-14 14 0 10 8 4Z', a)); at(c, 20, 8, .9 - f * .55, () => path(c, 'M6 -6C0 8 -14 34 -28 38C-28 22 -16 2 -8 -6Z', a))
  path(c, 'M30 -2C36 -14 54 -14 57 -4C57 5 46 9 32 8Z', a); eye(c, 47, -5, 4)
  skin(c, 'M36 6C28 -22 2 -30 -18 -20C-32 -12 -38 2 -38 8C-20 16 20 17 36 6Z', b, () => { c.globalAlpha = .55; bare(c, 'M-34 4L-18 -6L2 -8L22 -4L34 4M-18 -6L-22 -22M2 -8L2 -30M22 -4L26 -18M-18 -6L-14 16M2 -8V18M22 -4L20 16', INK, 3.5) })
}
const dolphin = (k: 'dolphin' | 'orca' | 'whale' | 'hump'): Draw => (c, [a, b], t) => {
  const big = k === 'whale' || k === 'hump', s = Math.sin(t * (big ? 1.1 : 3))
  at(c, -44, s * 3, s * .35, () => path(c, 'M6 -4C-4 -8 -14 -15 -23 -15C-18 -6 -17 4 -23 14C-13 13 -4 7 6 4Z', a), 1, .62)
  if (big) path(c, 'M-18 -14C-20 -20 -26 -22 -30 -22L-30 -9Z', a, 4); else path(c, 'M-2 -15C-2 -26 -10 -33 -17 -36C-17 -26 -18 -18 -22 -12Z', a)
  skin(c, big ? 'M58 -2C50 -20 22 -24 -2 -19C-22 -14 -36 -5 -48 -4V4C-34 8 -18 18 8 20C36 21 56 12 58 -2Z' : 'M58 2C50 -2 46 -6 42 -9C30 -18 10 -19 -6 -16C-24 -11 -38 -4 -48 -3V4C-34 6 -18 13 6 14C26 15 40 10 46 6C52 6 57 5 58 2Z', a, () => {
    c.fillStyle = b; c.fill(new Path2D(`M64 3Q14 ${big ? 0 : 9} -34 8V30H64Z`)); if (k === 'orca') oval(c, 30, -8, 8, 4, '#f1fbf8', 0, .2)
    if (big) { c.globalAlpha = .5; bare(c, 'M60 2Q30 9 6 8M60 6Q30 13 6 12M60 10Q30 17 6 16', INK, 2) }
  })
  at(c, 12, 10, .5 + s * .15, () => path(c, k === 'hump' ? 'M8 -3C2 10 -14 30 -32 34C-28 20 -14 4 -8 -3Z' : 'M8 -3C4 6 -6 18 -15 21C-15 12 -10 2 -7 -3Z', k === 'hump' ? b : a))
  if (k === 'orca') dot(c, 39, -2, 2.5, '#fff'); else eye(c, big ? 40 : 37, big ? 0 : -3, 3.6)
}
const seal: Draw = (c, [a, b], t) => {
  const s = Math.sin(t * 2.6); at(c, -42, 0, s * .4, () => path(c, 'M6 -4L-16 -14L-10 0L-16 14L6 4Z', a))
  skin(c, 'M56 -3C52 -16 36 -17 28 -13C10 -20 -24 -14 -44 -4V4C-24 14 10 18 30 11C42 12 56 8 56 -3Z', a, () => oval(c, 4, 14, 40, 9, b))
  at(c, 12, 9, .5 + s * .2, () => path(c, 'M8 -2C2 8 -8 18 -18 18C-16 10 -10 2 -6 -2Z', a)); eye(c, 43, -6, 4.5); dot(c, 55, -4, 3, INK); bare(c, 'M50 1l9 3M50 2l7 6', INK, 1.8)
}
const horse = (leafy: boolean): Draw => (c, [a, b], t) => {
  c.save(); c.rotate(Math.sin(t * 1.5) * .07)
  if (leafy) for (const [x, y, r] of [[-14, -22, 2.6], [-16, 4, 2.9], [4, 24, 1.2], [10, -2, .2], [0, -46, 4]]) at(c, x, y, r + Math.sin(t * 2 + x) * .15, () => path(c, 'M0 0C8 -10 16 -12 24 -8C20 -4 22 2 28 4C20 10 10 8 0 4Z', b, 3.5))
  at(c, -8, -4, 0, () => path(c, 'M0 -10C-12 -10 -15 -2 -13 8L0 8Z', b, 4), .7 + .3 * Math.sin(t * 16))
  line(c, 'M2 -30C-8 -18 -8 -8 0 2C8 14 4 26 -2 32C-10 40 4 50 8 40C9 36 4 35 3 38', a, 8)
  path(c, 'M-8 -22C-12 -8 -10 8 4 14C14 6 12 -10 6 -24Z', a); bare(c, 'M-8 -10H8M-8 -2H10M-4 6H10', INK, 2)
  path(c, 'M-8 -30C-12 -46 8 -52 14 -42L30 -36V-30L13 -29C8 -22 -2 -22 -8 -30Z', a); path(c, 'M-6 -42L-8 -52L0 -48L4 -55L8 -46Z', b, 4); eye(c, 6, -38, 4.5); c.restore()
}
const octopus: Draw = (c, [a, b], t) => {
  for (let i = 0; i < 6; i++) { const x = -30 + i * 12, w = Math.sin(t * 1.4 + i * 1.3) * 7, e = (i - 2.5) * 13; line(c, `M${x * .5} -14C${x} 0 ${x + e + w} -10 ${x + e} 0C${x + e + 6} 6 ${x + e + 12 + w} 0 ${x + e + 9} -7`, a, 8) }
  path(c, 'M-22 -10C-30 -26 -34 -58 -8 -62C20 -64 30 -40 20 -12C8 -4 -10 -4 -22 -10Z', a); dots(c, [[-14, -46], [-4, -54], [-18, -32], [4, -44]], 3.5, b); eye(c, 9, -24, 6.5)
}
const squid: Draw = (c, [a, b], t) => {
  const s = Math.sin(t * 3); for (let i = 0; i < 5; i++) line(c, `M34 ${-6 + i * 3}C48 ${-12 + i * 6 + s * 2} 56 ${-10 + i * 5} ${60 - Math.abs(i - 2) * 3} ${-12 + i * 6 + s * 3}`, a, 4)
  path(c, `M28 ${-19 - s}C0 ${-29 - s * 2} -40 -22 -52 0C-40 22 0 ${29 + s * 2} 28 ${19 + s}Z`, b, 4)
  skin(c, 'M40 -10C20 -22 -30 -20 -48 0C-30 20 20 22 40 10Z', a, () => { c.fillStyle = b; for (const x of [-30, -15, 0, 15]) c.fillRect(x, -20, 5, 40) }); eye(c, 31, -2, 6)
}
const slug = (k: 'aeolid' | 'dorid'): Draw => (c, [a, b], t) => {
  const s = Math.sin(t * 1.8) * 2
  if (k === 'aeolid') for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) line(c, `M${-34 + i * 7 + r * 3} -8Q${-38 + i * 7 + s} ${-22 - r * 4} ${-40 + i * 7 + s * 1.5 + r * 3} ${-32 - r * 6 + Math.abs(i - 4) * 1.5}`, r ? b : a, 3)
  if (k === 'dorid') path(c, `M-52 -2C-48 ${-26 - s} 24 ${-34 + s} 46 -10C50 -4 48 0 40 0H-44C-50 0 -54 0 -52 -2Z`, a); else path(c, `M-54 -2C-40 ${-16 - s} 10 ${-20 + s} 42 -10C50 -6 48 0 40 0H-44C-50 0 -54 0 -54 -2Z`, a)
  if (k === 'dorid') { bare(c, `M-46 -5Q-38 -9 -30 -5T-14 -5T2 -5T18 -5T34 -5T44 -5`, INK, 3); dots(c, [[-30, -14], [-14, -18], [2, -20], [18, -18], [-6, -12], [10, -12]], 3.2, b); for (const q of [-.9, -.3, .3, .9]) at(c, -36, -16, q, () => path(c, 'M-3 0C-6 -8 -3 -16 0 -19C3 -16 6 -8 3 0Z', b, 3)) }
  line(c, `M30 -12L${28 + s} -30`, b, 3.5); line(c, `M37 -11L${40 + s} -28`, b, 3.5); line(c, `M44 -4L55 ${-8 + s}`, a, 3)
}
const jelly: Draw = (c, [a, b], t) => {
  const s = Math.sin(t * 2.2), w = 34 + s * 4; for (let i = 0; i < 6; i++) line(c, `M${-22 + i * 9} -8C${-26 + i * 9 + s * 5} 14 ${-16 + i * 9 - s * 6} 30 ${-22 + i * 9 + Math.sin(t + i) * 7} ${44 + i % 2 * 10}`, i % 2 ? a : b, 2.5)
  skin(c, `M${-w} -6C${-w} ${-46 + s * 4} ${w} ${-46 + s * 4} ${w} -6Q${w * .75} 2 ${w * .5} -5T0 -5T${-w * .5} -5T${-w} -6Z`, a, () => { for (const x of [-12, 0, 12]) { c.lineWidth = 3.5; c.strokeStyle = b; c.beginPath(); c.ellipse(x, -22, 5, 7, 0, 0, TAU); c.stroke() } })
}
const bellJelly: Draw = (c, [a, b], t) => {
  const s = Math.sin(t * 2) * 3
  for (let i = 0; i < 7; i++) line(c, `M${(i - 3) * 7} 0 Q${(i - 3) * 9 + s} 22 ${(i - 3) * 8 - s} 45`, b, 2)
  skin(c, `M-35 0 C-34 ${-40 + s} 34 ${-40 + s} 35 0 Q20 9 0 3 Q-20 9 -35 0Z`, a, () => { oval(c, 0, -17, 15, 8, b) })
}
const seaSquirt: Draw = (c, [a, b], t) => {
  const s = Math.sin(t * 1.5) * 2
  skin(c, `M-35 0 C-38 -18 -27 -33 -14 -31 C-6 -44 9 -42 14 -30 C30 -31 40 -16 35 0Z`, a, () => { dots(c, [[-19,-13], [0,-19], [20,-12]], 3, b) })
  oval(c, -14 + s, -30, 7, 4, b, 3); oval(c, 14 - s, -28, 7, 4, b, 3)
}
const colony: Draw = (c, [a, b], t) => {
  const s = Math.sin(t * 1.5) * 2
  for (const x of [-22, 0, 22]) { path(c, `M${x-10} 0 Q${x-14+s} -35 ${x} -40 Q${x+14+s} -35 ${x+10} 0Z`, a); oval(c, x+s, -38, 6, 3, b, 3) }
}
const spottedRay: Draw = (c, [a, b], t) => {
  const s = Math.sin(t * 2) * 4
  line(c, `M-30 0 Q-44 ${8+s} -55 ${14+s}`, b, 3)
  skin(c, `M-32 0 Q-18 ${-12-s} 0 -28 Q20 ${-14-s} 42 0 Q20 ${14+s} 0 28 Q-18 ${12+s} -32 0Z`, a, () => dots(c, [[-12,-6],[2,-12],[10,0],[-8,8],[2,14]], 3, b))
  eye(c, 27, -4, 4)
}
const crab: Draw = (c, [a, b], t) => {
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) line(c, `M${s * 18} ${-14 + i * 3}L${s * (34 + i * 3)} ${-18 + i * 5 + Math.sin(t * 5 + i * 2 + s) * 2.5}L${s * (40 + i * 2)} 0`, a, 4)
    line(c, `M${s * 20} -20L${s * 34} -32`, a, 6); at(c, s * 37, -38, Math.sin(t * 2 + s) * .2, () => path(c, 'M0 10C-12 6 -12 -8 -4 -14L-1 -3L7 -13C13 -4 10 8 0 10Z', b, 4), s)
  }
  path(c, 'M-28 -18C-24 -34 24 -34 28 -18C24 -2 -24 -2 -28 -18Z', a); for (const x of [-9, 9]) { bare(c, `M${x} -28V-36`, INK, 4); eye(c, x, -39, 5) } dots(c, [[-14, -18], [0, -22], [14, -18]], 3, b)
}
const lobster = (claws: boolean): Draw => (c, [a, b], t) => {
  const s = Math.sin(t * 1.6) * 4; line(c, `M34 -18C52 ${-34 + s} 60 ${-38 + s} 78 ${-36 + s}`, b, 2); line(c, `M34 -16C54 ${-22 - s} 64 ${-24 - s} 80 ${-18 - s}`, b, 2)
  for (let i = 0; i < 4; i++) line(c, `M${8 + i * 8} -10L${12 + i * 9 + Math.sin(t * 4 + i) * 2} 0`, a, 3)
  path(c, 'M-40 -8L-58 -16L-54 -4L-58 4L-38 0Z', b, 4)
  for (let i = 4; i >= 0; i--) path(c, `M${-40 + i * 9} ${-8 - i * 1.5}C${-38 + i * 9} ${-18 - i * 2} ${-26 + i * 9} ${-18 - i * 2} ${-27 + i * 9} -4H${-40 + i * 9}Z`, i % 2 ? b : a, 3.5)
  path(c, 'M4 -6C4 -26 26 -30 40 -18C44 -12 38 -4 30 -4H4Z', a); eye(c, 33, -20, 4)
  if (claws) at(c, 50, -10, s * .03, () => path(c, 'M-10 2C-8 -10 8 -14 18 -10L8 -4L20 0C12 8 -4 10 -10 2Z', b, 4))
}
const STAR = 'M' + Array.from({ length: 10 }, (_, i) => { const q = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 13 : 35; return `${(Math.cos(q) * r).toFixed(1)} ${(-28 + Math.sin(q) * r).toFixed(1)}` }).join('L') + 'Z'
const star: Draw = (c, [a, b]) => { c.save(); c.scale(1, .8); path(c, STAR, a, 16); bare(c, STAR, a, 7); for (let i = 0; i < 5; i++) { const q = -Math.PI / 2 + i * TAU / 5; for (const r of [10, 20, 29]) dot(c, Math.cos(q) * r, -28 + Math.sin(q) * r, 3 - r * .04, b) } c.restore() }
const urchin: Draw = (c, [a, b], t) => {
  for (let i = 0; i < 19; i++) { const q = Math.PI + i / 18 * Math.PI + Math.sin(t * 1.5 + i) * .04; bare(c, `M0 -12L${Math.cos(q) * 40} ${-10 + Math.sin(q) * 38}`, i % 2 ? INK : a, 4) }
  path(c, 'M-22 0C-26 -26 26 -26 22 0Z', a); dots(c, [[-10, -10], [0, -14], [10, -10]], 2.6, b)
}
const cucumber: Draw = (c, [a, b], t) => { path(c, `M-48 0C-56 -16 -40 ${-22 - Math.sin(t) * 1.5} 0 -20C40 -22 54 -14 48 0Z`, a); for (let i = 0; i < 8; i++) dot(c, -36 + i * 10, -8 - i % 2 * 6, 3.5, b) }
const fan: Draw = (c, [a], t) => { const s = Math.sin(t * 1.1) * 3; line(c, `M0 0V-22M0 -14C-20 -24 -30 -44 ${-32 + s} -66M0 -22C-8 -44 -14 -60 ${-12 + s} -84M0 -22C6 -46 10 -62 ${12 + s} -86M0 -14C20 -26 30 -42 ${34 + s} -64M-24 -42C-28 -44 -38 -46 ${-44 + s} -52M-8 -50L${-22 + s} -66M8 -50L${22 + s} -70M26 -38C32 -40 40 -44 ${46 + s} -48`, a, 5) }
const branch: Draw = (c, [a, b]) => { line(c, 'M0 0V-16M0 -8C-24 -12 -30 -22 -32 -42M0 -12C-8 -26 -12 -36 -10 -56M0 -12C8 -24 14 -34 12 -50M0 -8C24 -14 30 -24 34 -44M-30 -26L-44 -36M22 -22L24 -40', a, 11); dots(c, [[-32, -42], [-10, -56], [12, -50], [34, -44], [-44, -36], [24, -40]], 4, b) }
const brain: Draw = (c, [a, b]) => skin(c, 'M-42 0C-46 -50 46 -50 42 0Z', a, () => { for (const y of [-6, -17, -28]) bare(c, `M-44 ${y}Q-36 ${y - 9} -28 ${y}T-12 ${y}T4 ${y}T20 ${y}T36 ${y}T52 ${y}`, b, 5) })
const anemone: Draw = (c, [a, b], t) => { for (let i = 0; i < 15; i++) { const x = -30 + i * 4.3, e = (i - 7) * 3.2 + Math.sin(t * 1.6 + i * .6) * 6; line(c, `M${x * .8} -14C${x} -24 ${x + e} -30 ${x + e} ${-44 + Math.abs(i - 7) * 1.8}`, i % 2 ? a : b, 5) } path(c, 'M-28 0C-24 -8 -32 -14 -30 -18H30C32 -14 24 -8 28 0Z', b) }
const sponge: Draw = (c, [a, b]) => { for (const [x, h, w] of [[-20, 44, 9], [16, 52, 10], [-2, 72, 11]]) { path(c, `M${x - w * .8} 0L${x - w} ${-h}H${x + w}L${x + w * .8} 0Z`, a); oval(c, x, -h, w, 4.5, b, 4) } }
const tunicate: Draw = (c, [a, b], t) => { const s = Math.sin(t * 1.5); for (const [x, h] of [[-14, 34], [12, 44]]) { path(c, `M${x + 9} ${-h * .6}l8 -5`, undefined, 7); path(c, `M${x - 8} 0C${x - 18} ${-h * .5} ${x - 13} ${-h} ${x - 5} ${-h - s}H${x + 6}C${x + 14} ${-h} ${x + 16} ${-h * .5} ${x + 8} 0Z`, a); oval(c, x, -h - s, 6.5, 3.5, b, 3.5) } }
const snail: Draw = (c, [a, b], t) => {
  const s = Math.sin(t * 1.2) * 2; path(c, `M-30 0C-34 -6 -20 -10 0 -10H30C42 ${-14 - s} 46 -4 40 0Z`, b); line(c, `M36 -9L${42 + s} -20`, b, 2.5)
  skin(c, 'M20 -6C26 -34 4 -46 -14 -38C-30 -30 -30 -12 -40 -4C-22 2 8 0 20 -6Z', a, () => bare(c, 'M14 -10C18 -28 2 -36 -10 -30C-20 -24 -14 -12 -4 -16C2 -19 -2 -25 -7 -23', b, 5))
}
const clam: Draw = (c, [a, b], t) => { const s = 3 + Math.sin(t * .9) * 3; path(c, `M-36 -6C-30 ${-38 - s} 30 ${-38 - s} 36 -6Q24 ${-16 - s} 12 -8T-12 -8T-36 -6Z`, a); path(c, 'M-36 -4Q-24 -14 -12 -6T12 -6T36 -4C28 6 -28 6 -36 -4Z', b); bare(c, `M-14 ${-26 - s}L-8 -14M2 ${-29 - s}V-14M18 ${-24 - s}L12 -14`, INK, 2.5) }
const feather: Draw = (c, [a, b], t) => { line(c, 'M0 0C-3 -14 3 -26 0 -38', b, 7); for (let i = 0; i < 11; i++) { const q = Math.PI + (i + .5) / 11 * Math.PI, s = Math.sin(t * 1.8 + i * .5) * 2; line(c, `M0 -38Q${Math.cos(q) * 18} ${-44 + Math.sin(q) * 10} ${Math.cos(q) * 34 + s} ${-42 + Math.sin(q) * 32}`, i % 2 ? a : b, 3) } }
const penguin: Draw = (c, [a, b], t) => {
  const s = Math.sin(t * 5); path(c, 'M-42 -2L-56 -10L-54 8Z', b, 4); path(c, 'M44 -6L58 -1L44 3Z', b, 4)
  skin(c, 'M46 -2C40 -14 28 -13 18 -13C-6 -20 -34 -12 -44 0C-30 12 0 17 20 10C32 11 42 8 46 -2Z', a, () => oval(c, -2, 12, 34, 10, '#f1fbf8'))
  at(c, 8, 0, .6 + s * .6, () => path(c, 'M6 -4C0 4 -14 20 -24 20C-20 10 -12 0 -6 -4Z', a)); eye(c, 33, -6, 4)
}
const lion: Draw = (c, p, t) => {
  for (let i = 0; i < 9; i++) at(c, -26 + i * 6, -10, -.75 + i * .1 + Math.sin(t * 1.5 + i) * .05, () => path(c, 'M-3 0L-1 -36L2 -36L4 0Z', i % 2 ? p[0] : p[1], 3))
  for (let i = 0; i < 6; i++) at(c, 8 - i * 3, 8, .2 + i * .24 + Math.sin(t * 1.7 + i) * .06, () => path(c, 'M-3 0L-3 36L3 34L4 0Z', i % 2 ? p[1] : p[0], 3))
  fish({ H: 32, tail: 'fan', mark: 'bands', fin: .1 })(c, p, t)
}
const mola: Draw = (c, [a, b], t) => {
  const s = Math.sin(t * 1.8) * .16; at(c, -20, -28, s, () => path(c, 'M12 4C8 -14 -2 -32 -14 -42C-18 -24 -16 -6 -10 6Z', b)); at(c, -20, 28, -s, () => path(c, 'M12 -4C8 14 -2 32 -14 42C-18 24 -16 6 -10 -6Z', b))
  skin(c, 'M46 0C42 -30 8 -42 -18 -36C-34 -30 -34 30 -18 36C8 42 42 30 46 0Z', a, () => { c.fillStyle = b; c.fillRect(-40, -40, 15, 80); dots(c, [[-8, -18], [6, -24], [-4, 20], [8, 14], [-12, 4]], 4, b) })
  at(c, 2, 2, s * 2, () => path(c, 'M4 -7C-8 -10 -16 -4 -16 2C-12 8 -2 8 4 6Z', b, 4)); eye(c, 29, -8, 6); path(c, 'M45 3l-8 3', undefined, 4)
}
const flat: Draw = (c, [a, b]) => { skin(c, 'M46 -5C32 -20 -8 -22 -34 -8L-50 -15L-48 0H36C44 0 48 -2 46 -5Z', a, () => dots(c, [[-22, -7], [-8, -12], [6, -6], [16, -12], [-36, -6]], 3.5, b)); eye(c, 32, -13, 4.5); eye(c, 22, -16, 4.5) }
const frog: Draw = (c, [a, b], t) => {
  at(c, 26, -42, Math.sin(t * 1.3) * .2, () => { bare(c, 'M0 0L8 -18', INK, 3); dot(c, 9, -20, 4, b, 3) }); path(c, 'M-34 -24L-52 -34L-50 -10L-32 -14Z', b); path(c, 'M-18 -40C-14 -56 0 -54 6 -44Z', b)
  skin(c, 'M34 -14C40 -30 26 -46 4 -46C-20 -46 -38 -30 -34 -14C-30 -2 24 0 34 -14Z', a, () => dots(c, [[-18, -30], [-4, -38], [-10, -16], [8, -22], [-24, -14]], 5, b))
  path(c, 'M34 -18C26 -20 22 -26 24 -30', undefined, 4); eye(c, 18, -34, 5); path(c, 'M-6 -8C-12 -4 -14 0 -18 0H2C4 -2 2 -6 2 -8Z', b, 4); path(c, 'M18 -6L14 0H28L26 -6Z', b, 4)
}

// Variantes para especies que todav?a usan la alternativa gen?rica del grupo.
const conch: Draw = (c, [a, b], t) => {
  const s = Math.sin(t * 1.4) * 2
  path(c, `M-35 0Q-38 -8 -12 -9H28Q44 ${-14-s} 43 0Z`, b)
  line(c, `M34 -8L${40+s} -20`, b, 3)
  skin(c, 'M-42 -5L-29 -14L-26 -24L-16 -27L-10 -38L4 -35C22 -34 30 -22 24 -7Q0 3 -42 -5Z', a, () => {
    bare(c, 'M-30 -12Q-10 -20 17 -13M-23 -22Q-7 -29 10 -24M-10 -33L2 -29', b, 4)
  })
}
const reefFish: Draw = (c, p, t) => fish({ H: 30, tail: 'fork', mark: 'spots', fin: .55, L: 88 })(c, p, t)
const spiderCrab: Draw = (c, [a, b], t) => {
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const w = Math.sin(t * 2 + i) * 2
    line(c, `M${s*14} -19L${s*(30+i*3)} ${-35+i*4+w}L${s*(43+i*2)} 0`, a, 3)
  }
  skin(c, 'M-22 -15Q-22 -32 0 -36Q22 -32 22 -15L12 -5H-12Z', a, () => dots(c, [[-10,-20],[0,-27],[10,-20],[0,-12]], 3, b))
  for (const x of [-8, 8]) eye(c, x, -34, 4)
}
const seaHare: Draw = (c, [a, b], t) => {
  const s = Math.sin(t * 1.5) * 2
  path(c, `M-48 0Q-52 -16 -25 -19Q-10 -35 14 -24Q32 -27 43 -12L48 0Z`, a)
  skin(c, 'M-30 -4Q-35 -24 -15 -25Q-2 -27 2 -12Q12 -30 29 -21L34 -4Z', b, () => dots(c, [[-20,-14],[-10,-19],[14,-15],[23,-12]], 3, a))
  line(c, `M31 -17L${30+s} -35M39 -14L${43+s} -32`, a, 4)
}

// Variantes para los siguientes grupos con selecci?n gen?rica.
const vaseSponge: Draw = (c, [a, b], t) => {
  const w = Math.sin(t * 1.2) * 2
  skin(c, `M-24 0C-22 -15 -34 -30 ${-35+w} -46Q0 -53 ${35+w} -46C34 -30 22 -15 24 0Z`, a, () => dots(c, [[-19,-26],[-8,-12],[4,-33],[16,-18],[0,-22]], 3, b))
  oval(c, w, -46, 35, 8, b, 4)
}
const cushionStar: Draw = (c, [a, b], t) => {
  const w = Math.sin(t) * 1.5
  skin(c, `M0 -50Q9 -37 17 -35Q33 -37 39 -30Q34 -19 40 -9Q44 0 34 0Q20 -3 13 3Q0 10 -13 3Q-20 -3 -34 0Q-44 0 -40 -9Q-34 -19 -39 -30Q-33 -37 -17 -35Q-9 -37 ${w} -50Z`, a, () => dots(c, [[0,-30],[-19,-26],[19,-26],[-20,-10],[20,-10],[0,-12]], 4, b))
}
const plateCoral: Draw = (c, [a, b], t) => {
  const w = Math.sin(t) * 1.5
  line(c, 'M0 0V-25M-19 -3H19', a, 8)
  path(c, `M-44 -29Q-35 -37 -22 -35Q-12 -42 0 -37Q15 -43 26 -35Q39 -36 44 -29Q35 -21 20 -23Q8 -17 0 -23Q-14 -18 -24 -23Q-38 -21 -44 -29Z`, a)
  bare(c, `M-32 -29Q${w} -35 32 -29`, b, 4)
  dots(c, [[-20,-30],[0,-31],[20,-30]], 2, b)
}
const tubeWorm: Draw = (c, [a, b], t) => {
  path(c, 'M-12 0L-8 -31H8L12 0Z', b)
  for (let i = 0; i < 9; i++) {
    const q = Math.PI + i * Math.PI / 8, w = Math.sin(t * 1.5 + i) * 2
    line(c, `M0 -30Q${Math.cos(q)*17} -36 ${Math.cos(q)*34+w} ${-34+Math.sin(q)*22}`, i % 2 ? a : b, 4)
  }
}

/** `floor`: vive posado. `size`: cuánto ocupa en la escena, exagerando poco. `low`/`high`: franja del agua donde nada (0 arriba, 1 abajo). */
export interface Kind { draw: Draw; size: number; floor?: boolean; low: number; high: number; speed: number; pal: Pal[] }
const V = {
  fish: [['#ffd426', '#2b6bd8'], ['#ff7a3c', '#fff3d6'], ['#4fb7ff', '#ffd426'], ['#f25d7a', '#ffd9a0'], ['#b7e36a', '#1f7a5c'], ['#a98cff', '#ffd426'], ['#e9eef0', '#33424a'], ['#ffb03a', '#8a3b12']] as Pal[],
  brown: [['#b98a5a', '#6b4226'], ['#c9a66b', '#8a5a2c'], ['#9b8f7a', '#5c4c3a']] as Pal[], grey: [['#8fa6b2', '#5f7684'], ['#a9b8be', '#6f838c']] as Pal[],
  warm: [['#ff6f4a', '#ffd9a0'], ['#e8456b', '#ffd426'], ['#ff9a3c', '#8a2b12'], ['#c25bd6', '#ffd9f2']] as Pal[], coral: [['#e8456b', '#ffc2cf'], ['#ff8a3c', '#ffe0a8'], ['#a45bd6', '#e9c8ff'], ['#ffd06a', '#b8741c'], ['#d42c24', '#ffb0a0']] as Pal[],
  slug: [['#b46bff', '#ff9ad0'], ['#fff3f8', '#e8456b'], ['#2b6bd8', '#ffd426'], ['#ff9a3c', '#fff3d6'], ['#f1fbf8', '#8a5a2c']] as Pal[],
}
const swim = (draw: Draw, size: number, pal: Pal[], low: number, high: number, speed = 1): Kind => ({ draw, size, pal, low, high, speed })
const sit = (draw: Draw, size: number, pal: Pal[]): Kind => ({ draw, size, pal, low: 1, high: 1, speed: 0, floor: true })
const f = (o: F, size: number, pal = V.fish, low = .25, high = .85): Kind => swim(fish(o), size, pal, low, high)
const K: Record<string, Kind> = {
  colony: sit(colony, 40, V.warm), spottedRay: swim(spottedRay, 100, V.warm, .82, .92, .5),
  bellJelly: swim(bellJelly, 60, V.slug, .1, .6, .25), seaSquirt: sit(seaSquirt, 40, V.warm),
  vaseSponge: sit(vaseSponge, 72, V.coral), cushionStar: sit(cushionStar, 42, V.warm), plateCoral: sit(plateCoral, 70, V.coral), tubeWorm: sit(tubeWorm, 48, V.warm),
  conch: sit(conch, 36, V.brown), reefFish: swim(reefFish, 48, V.fish, .25, .85), spiderCrab: sit(spiderCrab, 46, V.warm), seaHare: sit(seaHare, 40, V.slug),
  oval: f({ H: 42, tail: 'fork', mark: 'half' }, 46), banded: f({ H: 44, tail: 'fork', mark: 'bands' }, 46), wrasse: f({ H: 25, tail: 'fan', mark: 'lines' }, 48), disc: f({ H: 70, tail: 'fan', mark: 'bands', L: 78 }, 46), angel: f({ H: 68, tail: 'fan', mark: 'lines', L: 86 }, 56), anthias: f({ H: 34, tail: 'moon', mark: 'none' }, 36),
  grouper: f({ H: 46, tail: 'fan', mark: 'spots', blunt: true }, 96, V.brown, .6, .92), jack: f({ H: 40, tail: 'moon', mark: 'none' }, 72, V.grey, .1, .5), tuna: f({ H: 33, tail: 'moon', mark: 'half', fin: .2 }, 120, [['#2b5f8a', '#e3edf0']], .08, .4), barracuda: f({ H: 17, tail: 'fork', mark: 'spots', fin: .5 }, 110, V.grey, .1, .45),
  goby: f({ H: 20, tail: 'fan', mark: 'bands', blunt: true, L: 84 }, 32, V.fish, .9, .97), rock: f({ H: 42, tail: 'fan', mark: 'spots', blunt: true, spikes: true, L: 88 }, 48, V.warm, .9, .96), puffer: f({ H: 62, tail: 'fan', mark: 'spots', blunt: true, spikes: true, L: 86, fin: .12 }, 46, V.brown, .45, .9), box: f({ H: 54, tail: 'fan', mark: 'spots', blunt: true, L: 80, fin: .1 }, 40, [['#ffd426', '#33424a']], .45, .9),
  clown: f({ H: 42, tail: 'fan', mark: 'bands', blunt: true, L: 84 }, 34, [['#ff7a2c', '#ffffff']], .8, .94), parrot: f({ H: 45, tail: 'fan', mark: 'half', blunt: true }, 66, [['#35c3a9', '#ff8ab0'], ['#4fa0ff', '#8fe36a']], .45, .85),
  lion: swim(lion, 62, [['#c8452c', '#fff0dc']], .6, .9, .5), mola: swim(mola, 170, [['#b9c9d0', '#7f959f']], .14, .4, .6), flat: sit(flat, 60, V.brown), frog: sit(frog, 50, V.warm), pipe: f({ H: 8, tail: 'fan', mark: 'bands', fin: .6 }, 64, V.warm, .85, .95),
  eel: swim(eel(false), 96, [['#6b5a2c', '#ffd426'], ['#8a7a4c', '#3c2f14']], .84, .95, .5), snake: swim(eel(true), 92, [['#dfe9ec', '#1d2b31']], .4, .9, .7),
  shark: swim(shark('plain'), 170, [['#7d929d', '#f1fbf8']], .18, .65, 1.2), hammer: swim(shark('hammer'), 190, [['#8c9a94', '#f1fbf8']], .16, .5, 1.2), whaleshark: swim(shark('whale'), 330, [['#3d6f94', '#f1fbf8']], .2, .36, .6), zebra: swim(shark('zebra'), 120, [['#e6cf95', '#4c3a1c']], .7, .92, .7),
  manta: swim(ray('manta'), 210, [['#26343c', '#dfe9ec']], .24, .5, .8), eagle: swim(ray('eagle'), 140, [['#3c5a6e', '#f1fbf8']], .25, .6, .9), sting: swim(ray('sting'), 100, [['#c9a66b', '#4f8fd8'], ['#a98f6a', '#6b4f2c']], .82, .92, .5), torpedo: swim(ray('torpedo'), 78, [['#a8704a', '#4c2b14']], .86, .94, .35),
  turtle: swim(turtle, 120, [['#9cc06a', '#7a5a2c'], ['#b7b86a', '#8a5a2c']], .2, .7, .7), dolphin: swim(dolphin('dolphin'), 165, [['#7f99a8', '#e3edf0']], .1, .3, 1.8), orca: swim(dolphin('orca'), 240, [['#16242b', '#f1fbf8']], .14, .35, 1.3), whale: swim(dolphin('whale'), 370, [['#46708a', '#b9d0da']], .2, .32, .5), hump: swim(dolphin('hump'), 340, [['#2c424e', '#dfe9ec']], .2, .32, .5),
  seal: swim(seal, 130, [['#8c7c68', '#c9bba3']], .15, .6, 1.5), penguin: swim(penguin, 80, [['#1d2b31', '#ff9a3c']], .08, .5, 1.8), horse: swim(horse(false), 46, [['#ffb03a', '#c25b1c'], ['#d6a24c', '#7a4a1c'], ['#e88ab0', '#ffd9a0']], .82, .92, .12), dragon: swim(horse(true), 70, [['#e0a93a', '#7fa04a']], .75, .9, .15),
  octopus: sit(octopus, 74, [['#c8613c', '#ffb08a'], ['#b06a9c', '#ffd0e8']]), squid: swim(squid, 78, [['#e0a98a', '#8a4a2c'], ['#d6c2a0', '#7a5a3c']], .4, .85, .6), aeolid: sit(slug('aeolid'), 36, V.slug), dorid: sit(slug('dorid'), 36, V.slug), jelly: swim(jelly, 60, [['#ffc2e0', '#d257a0'], ['#c8e9ff', '#5a8fe0'], ['#ffe0a8', '#c9702c']], .1, .6, .25),
  crab: sit(crab, 46, V.warm), lobster: sit(lobster(false), 76, [['#d8502c', '#ffb03a']]), clawed: sit(lobster(true), 76, [['#2c4f8a', '#e0884a']]), shrimp: sit(lobster(false), 36, V.warm), star: sit(star, 42, V.warm), urchin: sit(urchin, 38, [['#4a2c5c', '#c9a8ff'], ['#33242c', '#e88ab0']]), cucumber: sit(cucumber, 50, V.brown),
  fan: sit(fan, 96, V.coral), branch: sit(branch, 80, V.coral), brain: sit(brain, 70, [['#e0c06a', '#9a7a2c'], ['#8fc08a', '#4a7a4c']]), anemone: sit(anemone, 60, [['#b7e0a0', '#8a5ab0'], ['#ffc2cf', '#c2456b']]), sponge: sit(sponge, 72, [['#ffb03a', '#8a4a12'], ['#b46bd6', '#4c1f6a'], ['#ffd426', '#a8741c']]),
  tunicate: sit(tunicate, 40, [['#e8456b', '#ffd9a0'], ['#8fd0ff', '#2b5f8a'], ['#ffe06a', '#b8741c']]), snail: sit(snail, 36, [['#f0d9b0', '#a8622c'], ['#e9c2a0', '#8a3b2c'], ['#d9e0e2', '#6f838c']]), clam: sit(clam, 46, [['#d9c2a0', '#4f8fd8'], ['#c9a88a', '#7a4ab0']]), feather: sit(feather, 48, V.warm),
}
/** Qué dibujo le toca a cada especie: primero por nombre (inglés o científico), luego por grupo. */
const RULES: [RegExp, string][] = [
  [/rhincodon/, 'whaleshark'], [/sphyrna |hammerhead|bonnethead/, 'hammer'], [/stegostoma|zebra shark|wobbegong|carpet shark|catshark|scyliorhinus|leopard shark|horn shark|port jackson/, 'zebra'], [/mobula|manta/, 'manta'], [/eagle ray|aetobatus|myliobatis|cownose|bat ray/, 'eagle'], [/torpedo|electric ray|numbfish/, 'torpedo'],
  [/orcinus/, 'orca'], [/megaptera/, 'hump'], [/balaen|physeter|eschrichtius/, 'whale'], [/dugong|trichechus|monk seal|monachus|\bseal\b|sea lion|zalophus|arctocephalus|otter|manatee/, 'seal'], [/phycodurus|phyllopteryx|seadragon/, 'dragon'], [/pipefish|syngnathus|corythoichthys|doryrhamphus|trumpetfish|cornetfish|aulostomus|fistularia|needlefish/, 'pipe'],
  [/squid|cuttlefish|sepia|sepioteuthis|loligo|bobtail/, 'squid'], [/mola mola|masturus|ocean sunfish|mola alex/, 'mola'], [/lionfish|pterois|dendrochirus|turkeyfish/, 'lion'], [/anemonefish|clownfish|amphiprion/, 'clown'], [/moray|muraena|gymnothorax|echidna|conger|\beel\b|rhinomuraena|ophichth/, 'eel'], [/frogfish|antennarius|anglerfish|lophius|handfish/, 'frog'], [/flounder|\bsole\b|bothus|turbot|plaice|halibut|stargazer|uranoscopus|crocodilefish|flathead/, 'flat'],
  [/barracuda|sphyraena/, 'barracuda'], [/\btuna\b|thunnus|bonito|mackerel|wahoo|sailfish|istiophorus/, 'tuna'], [/\bjack\b|trevally|amberjack|seriola|caranx|pompano|yellowtail|permit/, 'jack'], [/butterflyfish|chaetodon|heniochus|bannerfish|batfish|platax|spadefish|moorish|john dory|zeus faber|\btang\b|surgeonfish/, 'disc'], [/angelfish|pomacanth|holacanthus|centropyge|triggerfish|filefish/, 'angel'],
  [/puffer|porcupine|burrfish|balloonfish|toby|arothron|canthigaster|diodon/, 'puffer'], [/boxfish|cowfish|trunkfish|ostracion/, 'box'], [/parrotfish|scarus|sparisoma|humphead|hogfish/, 'parrot'], [/grouper|epinephelus|mycteroperca|cephalopholis|\bhind\b|coney|sea bass|snapper|lutjanus|dentex|\bcod\b/, 'grouper'],
  [/scorpionfish|stonefish|scorpaena|rhinopias|rockfish|sculpin|waspfish|gurnard/, 'rock'], [/goby|gobius|blenny|blennius|parablennius|triplefin|tripterygion|jawfish|hawkfish|dragonet|mandarinfish|dartfish|clingfish/, 'goby'], [/anthias|chromis|damsel|basslet|gramma|fusilier|cardinalfish|apogon/, 'anthias'], [/wrasse|coris|thalassoma|symphodus|labrus|halichoeres|labroides|goatfish|mullus/, 'wrasse'],
  [/seabream|bream|diplodus|sergeant|abudefduf|sweetlips|grunt|humbug|dascyllus|comber|serranus/, 'banded'], [/spiny lobster|palinurus|panulirus|slipper lobster|scyllarides/, 'lobster'], [/lobster|homarus|nephrops/, 'clawed'], [/shrimp|prawn|mantis|stenopus|lysmata|periclimenes|hymenocera/, 'shrimp'], [/urchin|paracentrotus|arbacia|diadema|sand dollar/, 'urchin'], [/cucumber|holothuria|stichopus/, 'cucumber'],
  [/anemone|actinia|anemonia|zoanth|corallimorph|cerianth/, 'anemone'], [/brain coral|star coral|diploria|orbicella|montastraea|porites|\bfavi|boulder|platygyra|lobophyllia|mustard/, 'brain'], [/\bfan\b|gorgon|paramuricea|eunicella|leptogorgia|\bwhip\b|sea plume|corallium|red coral|black coral|antipath/, 'fan'],
  [/aeolid|cratena|flabellina|coryphell|facelin|phyllodesmium|pteraeolidia|spurilla|berghia|cuthona|edmundsella|calmella|janolus|hermissenda|glaucus|melibe|elysia|thuridilla|hervia/, 'aeolid'], [/\bclam\b|oyster|mussel|scallop|tridacna|pinna |spondylus|pen shell|cockle/, 'clam'],
]
const GROUP: Record<string, string[]> = { shark: ['shark'], ray: ['sting'], turtle: ['turtle'], mammal: ['dolphin'], seahorse: ['horse'], octopus: ['octopus'], fish: ['oval', 'banded', 'wrasse'], slug: ['dorid'], coral: ['branch', 'fan', 'brain'], crab: ['crab'], star: ['star'], jelly: ['jelly'], snake: ['snake'], bird: ['penguin'], mollusc: ['snail'], sponge: ['sponge'], tunicate: ['tunicate'], worm: ['feather'], other: ['oval'] }
/** Dibujos válidos para cada grupo: evita que un «crab» con «anemone» en el nombre salga con forma de anémona. */
const FAMILY: Record<string, string> = { shark: 'shark hammer whaleshark zebra', ray: 'manta eagle torpedo sting', mammal: 'orca hump whale seal dolphin', seahorse: 'dragon pipe horse', octopus: 'squid octopus', crab: 'lobster clawed shrimp crab', star: 'urchin cucumber star', coral: 'anemone brain fan branch', slug: 'aeolid dorid', mollusc: 'clam snail', turtle: 'turtle', snake: 'snake', bird: 'penguin', jelly: 'jelly', sponge: 'sponge', tunicate: 'tunicate', worm: 'feather' }
export function kindOf(s: Species, original = false): string {
  const n = `${s.sci} ${s.en ?? ''}`.toLowerCase(), g = GROUP[s.group] ?? GROUP.other, ok = FAMILY[s.group]?.split(' ')
  const specific = RULES.find(([r, k]) => (!ok || ok.includes(k)) && r.test(n))?.[1]
  const extra: Record<string, string> = { mollusc: 'conch', fish: 'reefFish', crab: 'spiderCrab', slug: 'seaHare', sponge: 'vaseSponge', star: 'cushionStar', coral: 'plateCoral', worm: 'tubeWorm', jelly: 'bellJelly', other: 'seaSquirt', tunicate: 'colony', ray: 'spottedRay' }
  return specific ?? (!original && extra[s.group] && hash(s.sci) % 2 === 0 ? extra[s.group] : g[hash(s.sci) % g.length])
}
export const kind = (k: string) => K[k]
export const KINDS = Object.keys(K)
export const palette = (s: Species, k = kindOf(s)): Pal => K[k].pal[hash(s.sci) % K[k].pal.length]
export function paint(c: C, k: string, p: Pal, t: number) { c.lineJoin = c.lineCap = 'round'; K[k].draw(c, p, t) }

/* Color propio: se saca de la foto del animal, que es lo que hace que una donzella sea naranja y no azul. Los de silueta gris se quedan con el suyo. */
const OWN = new Set('shark hammer whaleshark zebra manta eagle dolphin orca whale hump seal penguin turtle mola tuna lion clown urchin snake barracuda jack eel shrimp jelly squid'.split(' '))
const hex = (v: number[]) => '#' + v.map(x => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('')
/** Dos colores del centro de una imagen: el que más destaca frente al borde (el agua) y el que más contrasta con él. */
export function pick(px: Uint8ClampedArray, n: number): Pal | null {
  const edge = [0, 0, 0], bins = new Map<number, number[]>(); let e = 0
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (x < 2 || y < 2 || x > n - 3 || y > n - 3) { const i = (y * n + x) * 4; for (let k = 0; k < 3; k++) edge[k] += px[i + k]; e++ }
  for (let k = 0; k < 3; k++) edge[k] /= e
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const d = Math.hypot(x / n - .5, y / n - .5), i = (y * n + x) * 4, r = px[i], g = px[i + 1], b = px[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b); if (d > .42 || mx < 55) continue
    const far = Math.hypot(r - edge[0], g - edge[1], b - edge[2]) / 255, wet = b > r * 1.25 && edge[2] > edge[0] * 1.15 ? .3 : 1, w = wet * (1 - d) * (.1 + (mx - mn) / mx) * (.15 + far), k = (r >> 5) << 6 | (g >> 5) << 3 | b >> 5, q = bins.get(k) ?? [0, 0, 0, 0, 0]
    q[0] += r * w; q[1] += g * w; q[2] += b * w; q[3] += w; if (wet < 1) q[4] += w; bins.set(k, q)
  }
  const top = [...bins.values()].sort((a, b) => b[3] - a[3]).map(q => [q[0] / q[3], q[1] / q[3], q[2] / q[3], q[3], q[4] / q[3]]); if (top.length < 2) return null
  const a = top[0], far = (x: number[]) => Math.hypot(x[0] - a[0], x[1] - a[1], x[2] - a[2]) * Math.sqrt(x[3]), dry = top.slice(1, 14).filter(x => a[4] > .5 || x[4] < .5), b = (dry.length ? dry : top.slice(1)).sort((x, y) => far(y) - far(x))[0]
  const lift = ([r, g, b]: number[]) => { const m = (r + g + b) / 3, k = Math.max(1, 190 / Math.max(r, g, b)); return hex([r, g, b].map(x => (m + (x - m) * 1.45) * k)) }
  return [lift(a), lift(b)]
}
const store = (): Record<string, Pal> => { try { return JSON.parse(localStorage.getItem('tints3') ?? '{}') } catch { return {} } }
let tints: Map<number, Pal> | undefined
export async function tint(s: Species): Promise<Pal> {
  const k = kindOf(s); if (!s.photo || !s.id || OWN.has(k)) return palette(s, k)
  tints ??= new Map(Object.entries(store()).map(([k, v]) => [+k, v])); const hit = tints.get(s.id); if (hit) return hit
  try {
    const i = new Image(); i.crossOrigin = 'anonymous'; i.src = s.photo + '?tint'; await i.decode()
    const n = 32, v = document.createElement('canvas'); v.width = v.height = n; const x = v.getContext('2d', { willReadFrequently: true })!; x.drawImage(i, 0, 0, n, n)
    const p = pick(x.getImageData(0, 0, n, n).data, n); if (!p) return palette(s, k)
    tints.set(s.id, p); try { localStorage.setItem('tints3', JSON.stringify(Object.fromEntries([...tints].slice(-600)))) } catch { /* sin espacio */ } return p
  } catch { return palette(s, k) }
}

/** Vigila el ritmo: si durante un segundo los fotogramas van lentos, avisa para bajar la resolución del lienzo. */
export function pace(slow: () => void) { let n = 0, sum = 0; return (dt: number) => { sum += dt; if (++n < 24) return; if (sum / n > .026) slow(); n = sum = 0 } }

/** Buceador en horizontal, mirando a la derecha. Unas 110 unidades de aleta a máscara. */
export function diver(c: C, t: number, tank = '#ffd426', fin = '#ff5126') {
  c.lineJoin = c.lineCap = 'round'; const k = Math.sin(t * 3.2) * 9, suit = '#3f6f80'
  const leg = (s: number, y: number) => { const e = y + s * k; line(c, `M-12 ${y}C-22 ${y + 1} -30 ${y + s * k * .2} -40 ${e * .6}`, suit, 8); path(c, `M-38 ${e * .6 - 4}L-66 ${e - 8}L-69 ${e + 6}L-38 ${e * .6 + 4}Z`, fin) }
  leg(-1, 1); path(c, 'M-12 -19C-16 -19 -18 -10 -12 -10H20C26 -10 27 -19 20 -19Z', tank); path(c, 'M22 -17H30V-12H22Z', '#f1fbf8', 4)
  line(c, 'M-12 2C0 -2 14 -4 25 -2', suit, 15); bare(c, 'M-8 6C2 3 12 2 22 3', fin, 4); leg(1, 5)
  dot(c, 39, -6, 10.5, suit, W); path(c, 'M43 -14C51 -14 52 -4 47 -2H42C39 -6 39 -11 43 -14Z', '#8fe3d9', 4.5); bare(c, 'M28 -15C34 -26 50 -20 49 1', INK, 4); dot(c, 47, 3, 4, '#f1fbf8', 3.5)
  line(c, 'M20 4C24 13 30 17 40 14', suit, 7); dot(c, 43, 13, 4.5, tank, 4); path(c, 'M46 9H57V17H46Z', '#f1fbf8', 4)
}
/** Barca de buceo con la bandera Alfa. La línea de flotación está en y = 0. */
export function boatAt(c: C) {
  c.lineJoin = c.lineCap = 'round'; bare(c, 'M-62 -34V-92', INK, 6); path(c, 'M-60 -90H-18L-30 -76 -18 -62H-60Z', '#1f6fd0'); c.fillStyle = '#fff'; c.fillRect(-57.5, -87.5, 17, 23)
  path(c, 'M-34 -32V-66H30L44 -32Z', '#f1fbf8'); path(c, 'M-22 -38V-56H4V-38ZM14 -38V-56H25L33 -38Z', '#8fe3d9', 4); path(c, 'M-106 -34H118C112 -8 96 14 78 16H-88C-100 14 -106 -8 -106 -34Z', '#f1fbf8'); path(c, 'M-105 -22H114L109 -8H-102Z', '#ff5126', 4)
}
