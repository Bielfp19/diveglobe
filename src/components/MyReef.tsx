import { useEffect, useMemo, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { useStore, useT } from '../store'
import { byRarity, dice, hash, tally } from '../lib/cards'
import type { Species } from '../lib/data'
import { kind, kindOf, pace, paint, palette, tint, type Pal } from '../lib/critters'
import { useCards } from './Card'
import type { Dive } from '../types'

interface Body { sp: Species; k: string; size: number; floor: boolean; copies: { x: number; y: number; s: number }[]; dir: 1 | -1; v: number; ph: number; pal: Pal; cv: HTMLCanvasElement; due: number; hits: { x: number; y: number; r: number }[] }
const wave = (x: number) => Math.sin(x * .011) * 9 + Math.sin(x * .027 + 1) * 5

/** El arrecife vivo. Cada animal que has visto es un habitante; los comunes van en banco. `mini` enseña solo los que caben. */
export function Reef({ list, mini, onPick }: { list: { sp: Species; n: number }[]; mini?: boolean; onPick?: (s: Species) => void }) {
  const ref = useRef<HTMLCanvasElement>(null), pickRef = useRef(onPick); pickRef.current = onPick
  useEffect(() => {
    const cv = ref.current!, c = cv.getContext('2d')!, still = matchMedia('(prefers-reduced-motion: reduce)').matches; let W = 0, H = 0, D = Math.min(2, devicePixelRatio || 1), world = 0, cam = 0, vel = 0, bodies: Body[] = [], raf = 0, seen = false, last = 0, T = 0, live = true
    const k0 = mini ? .52 : innerWidth < 720 ? .78 : 1
    const build = () => {
      W = cv.clientWidth; H = cv.clientHeight; if (!W || !H) return; cv.width = W * D; cv.height = H * D
      const some = mini ? [...list].sort((a, b) => byRarity(a.sp, b.sp)).filter((x, i) => i < 4 || hash(x.sp.sci) % 2 || list.length < 14).slice(0, 14) : [...list].sort((a, b) => byRarity(a.sp, b.sp)).slice(0, 170), K = some.map(x => ({ ...x, k: kindOf(x.sp) })), floor = K.filter(x => kind(x.k).floor), swim = K.filter(x => !kind(x.k).floor)
      world = mini ? W : Math.max(W, floor.length * 92 * k0 + 120, swim.reduce((a, x) => a + kind(x.k).size, 0) * 1.35 * k0)
      const slots = floor.map((_, i) => (i + .5) / floor.length * world), rnd = dice(7); for (let i = slots.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [slots[i], slots[j]] = [slots[j], slots[i]] }
      const lane = (i: number, n: number) => { let v = 0, f = .5; for (let k = i + 1; k; k >>= 1, f /= 2) if (k & 1) v += f; return (v + i / n * .13) % 1 } // alturas bien repartidas: dos grandes seguidos no coinciden
      const make = (x: typeof K[0], i: number): Body => {
        const q = kind(x.k), r = dice(hash(x.sp.sci)), big = q.size * k0 > H * .62 ? H * .62 / q.size : 1, size = q.size * k0 * big * (.9 + r() * .2), copies: Body['copies'] = []
        if (q.floor) copies.push({ x: slots[i] + (r() - .5) * 26 * k0, y: 0, s: 1 })
        else { const n = q.size < 50 ? Math.min(mini ? 3 : 6, 1 + x.n) : 1, x0 = (i + r() * .5) / swim.length * world, y0 = H * (mini ? .1 : .16) + (q.low + lane(i, swim.length) * (q.high - q.low)) * (H * (mini ? .62 : .64)); for (let j = 0; j < n; j++) copies.push({ x: x0 - j * size * (.7 + r() * .5), y: y0 + (j ? (r() - .5) * size * 1.5 : 0), s: j ? .72 + r() * .25 : 1 }) }
        const s = document.createElement('canvas'); s.width = s.height = Math.ceil(size * 2 * D); return { sp: x.sp, k: x.k, size, floor: !!q.floor, copies, dir: r() < .5 ? 1 : -1, v: q.speed * (14 + r() * 12) * k0, ph: r() * 20, pal: palette(x.sp, x.k), cv: s, due: 0, hits: [] }
      }
      bodies = [...swim.map(make), ...floor.map(make)].sort((a, b) => +a.floor - +b.floor || b.size - a.size)
      for (const b of bodies) void tint(b.sp).then(p => { b.pal = p; b.due = 0; if (still && live) draw(0) })
    }
    const watch = pace(() => { if (D < 1) return; D = D > 1 ? 1 : .75; cv.width = W * D; cv.height = H * D; for (const b of bodies) { b.cv.width = b.cv.height = Math.ceil(b.size * 2 * D); b.due = 0 } })
    const floorY = (x: number) => H - (mini ? 22 : 46) + wave(x) * k0
    const draw = (dt: number) => {
      T += dt; if (!W) return; c.setTransform(D, 0, 0, D, 0, 0)
      const g = c.createLinearGradient(0, 0, 0, H); if (mini) { g.addColorStop(0, '#05375f'); g.addColorStop(1, '#031d38') } else { g.addColorStop(0, '#35c3c9'); g.addColorStop(.3, '#077399'); g.addColorStop(.66, '#064f7c'); g.addColorStop(1, '#05375f') } c.fillStyle = g; c.fillRect(0, 0, W, H)
      if (!mini) { c.fillStyle = 'rgba(241,251,248,.07)'; for (let i = 0; i < 5; i++) { const x = ((i * 337 - cam * .25) % (W + 400) + W + 400) % (W + 400) - 200, s = Math.sin(T * .25 + i) * 26; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 60 + i * 10, 0); c.lineTo(x - 90 + s, H); c.lineTo(x - 240 + s, H); c.fill() } }
      // lomas del fondo, a distinta velocidad, para dar hondura
      for (const [p, y, col] of [[.35, mini ? 44 : 130, mini ? '#0a3f66' : '#0a4a74'], [.65, mini ? 30 : 84, mini ? '#0a3a5e' : '#083d63']] as const) { c.fillStyle = col; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 12) c.lineTo(x, H - (y + (Math.sin((x + cam * p) * .008 + p * 9) * 26 + Math.sin((x + cam * p) * .021) * 10) * k0)); c.lineTo(W, H); c.fill() }
      const sand = () => { c.fillStyle = mini ? '#02101f' : '#e2cf9a'; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 10) c.lineTo(x, floorY(x + cam)); c.lineTo(W, H); c.fill(); if (!mini) { c.lineWidth = 5; c.strokeStyle = '#0b1a20'; c.beginPath(); for (let x = -10; x <= W + 10; x += 10) c.lineTo(x, floorY(x + cam)); c.stroke(); c.fillStyle = '#c9b27a'; for (let i = 0; i < 40; i++) { const x = ((i * 173 - cam) % (W + 60) + W + 60) % (W + 60) - 30; c.fillRect(x, floorY(x + cam) + 12 + i * 37 % 30, 5 + i % 3 * 4, 3) } } }
      let sandy = false
      for (const b of bodies) {
        if (b.floor && !sandy) { sand(); sandy = true }
        b.hits = []; const shown: [number, number, number][] = []
        for (const o of b.copies) {
          if (!b.floor) { const m = b.size * 1.2, span = world + m * 2; o.x += b.dir * b.v * dt; o.x = ((o.x + m) % span + span) % span - m }
          const x = o.x - cam, y = b.floor ? floorY(o.x) + 5 * k0 : o.y + Math.sin(T * .7 + b.ph + o.x * .01) * 7 * k0; if (x < -b.size || x > W + b.size) continue
          shown.push([x, y, o.s]); b.hits.push({ x, y: b.floor ? y - b.size * .3 : y, r: Math.max(24, b.size * .5) })
        }
        if (!shown.length) continue
        const R = b.cv.width; if (T >= b.due) { b.due = T + (b.size > 150 && D > 1 ? 1 / 40 : 1 / 20); const s = b.cv.getContext('2d')!; s.setTransform(1, 0, 0, 1, 0, 0); s.clearRect(0, 0, R, R); s.translate(R / 2, b.floor ? R * .86 : R / 2); s.scale(b.size * D / 100, b.size * D / 100); paint(s, b.k, b.pal, T + b.ph) }
        for (const [x, y, s] of shown) { const w = b.size * 2 * s; c.save(); c.translate(x, y); if ((b.floor ? hash(b.sp.sci) & 1 : b.dir < 0)) c.scale(-1, 1); c.drawImage(b.cv, -w / 2, b.floor ? -w * .86 : -w / 2, w, w); c.restore() }
      }
      if (!sandy) sand()
      c.strokeStyle = 'rgba(241,251,248,.55)'; c.lineWidth = 2; for (let i = 0; i < (mini ? 5 : 12); i++) { const r = 2 + i % 4 * 1.6, x = ((i * 211 - cam) % W + W) % W + Math.sin(T + i) * 6, y = H - ((T * (16 + i % 5 * 5) + i * 97) % (H + 40)); c.beginPath(); c.arc(x, y, r * (mini ? .8 : 1), 0, 7); c.stroke() }
    }
    const tick = (t: number) => { raf = 0; if (!seen || !live) return; const dt = Math.min(.05, last ? (t - last) / 1e3 : 0); last = t; if (dt) watch(dt); if (!held) { cam += vel * dt; vel *= .94; if (!mini && Math.abs(vel) < 4 && !touched && world > W) cam += drift * dt * 10; if (cam < 0) { cam = 0; vel = 0; drift = 1 } if (cam > world - W) { cam = Math.max(0, world - W); vel = 0; drift = -1 } } draw(dt); raf = requestAnimationFrame(tick) }
    const wake = () => { if (still) return draw(0); if (!raf && seen) { last = 0; raf = requestAnimationFrame(tick) } }
    let held = false, touched = false, drift = 1, px = 0, py = 0, pt = 0, moved = 0
    const go = (dx: number) => { cam = Math.max(0, Math.min(Math.max(0, world - W), cam - dx)); if (still) draw(0) }
    const down = (e: PointerEvent) => { held = touched = true; px = e.clientX; py = e.clientY; pt = e.timeStamp; moved = 0; vel = 0; cv.setPointerCapture(e.pointerId) }
    const move = (e: PointerEvent) => { if (!held) { const r = cv.getBoundingClientRect(); cv.style.cursor = near(e.clientX - r.left, e.clientY - r.top) ? 'pointer' : 'grab'; return } const dx = e.clientX - px; moved += Math.abs(dx) + Math.abs(e.clientY - py); go(dx); vel = -dx / Math.max(.008, (e.timeStamp - pt) / 1e3); px = e.clientX; py = e.clientY; pt = e.timeStamp }
    const near = (x: number, y: number) => bodies.flatMap(b => b.hits.map(h => ({ b, d: Math.hypot(h.x - x, h.y - y) / h.r }))).filter(h => h.d < 1).sort((a, b) => a.d - b.d)[0]?.b
    const up = (e: PointerEvent) => { if (!held) return; held = false; if (moved > 9) return; vel = 0; const r = cv.getBoundingClientRect(), b = near(e.clientX - r.left, e.clientY - r.top); if (b) pickRef.current?.(b.sp) }
    const wheel = (e: WheelEvent) => { touched = true; go(-(e.deltaX || e.deltaY)) }, key = (e: KeyboardEvent) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { touched = true; go(e.key === 'ArrowRight' ? -120 : 120) } }
    if (!mini) { cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', () => { held = false }); cv.addEventListener('wheel', wheel, { passive: true }); cv.addEventListener('keydown', key) }
    const size = new ResizeObserver(() => { if (cv.clientWidth !== W || cv.clientHeight !== H) { build(); if (still) draw(0) } }), eyeing = new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake() }); size.observe(cv); eyeing.observe(cv); build(); draw(0)
    return () => { live = false; cancelAnimationFrame(raf); size.disconnect(); eyeing.disconnect() }
  }, [list, mini])
  return <canvas ref={ref} className={mini ? 'reefling' : 'reefbig'} tabIndex={mini ? undefined : 0} role="img" aria-label={list.map(x => x.sp.sci).slice(0, 12).join(', ')} />
}

/** Los habitantes que salen de un diario. */
export function useReef(dives: Dive[]) { const got = useCards(dives); return useMemo(() => [...got.values()].map(g => ({ sp: g.sp, n: g.n })), [got]) }

/** Arrecife a pantalla completa: el tuyo o el de un amigo. */
export function ReefView() {
  const s = useStore(), t = useT(), ref = useRef<HTMLDialogElement>(null), list = useReef(s.reef!.dives), [hint, setHint] = useState(true)
  useEffect(() => { ref.current?.showModal(); const h = setTimeout(() => setHint(false), 7000); return () => clearTimeout(h) }, [])
  return <dialog ref={ref} className="reefview" onClose={e => { if (e.target === ref.current) s.set({ reef: null }) }} aria-labelledby="reef-t">
    <Reef list={list} onPick={sp => { setHint(false); s.set({ card: { sp } }) }} />
    <header><div><h2 id="reef-t">{s.reef!.title}</h2><p>{list.length.toLocaleString(s.lang)} {t(list.length === 1 ? 'speciesOne' : 'species')}{tally(list.map(x => x.sp), t).map(([n, w]) => `, ${n} ${w}`).join('')}</p></div><button className="icon" onClick={() => ref.current?.close()} aria-label={t('close')}><X /></button></header>
    {(hint || !list.length) && <p className="hintline" role="status">{t(list.length ? 'reefDrag' : 'reefEmpty')}</p>}
  </dialog>
}
