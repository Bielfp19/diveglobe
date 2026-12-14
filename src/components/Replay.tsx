import { useEffect, useMemo, useRef, useState } from 'react'
import { Minus, Pause, Play, Plus, RotateCcw, X } from 'lucide-react'
import { country, useStore, useT } from '../store'
import { boatAt, diver, INK, kind, kindOf, pace, paint, palette, tint, type Pal } from '../lib/critters'
import { byRarity, dice, hash } from '../lib/cards'
import { commonName, type Species } from '../lib/data'
import { depthAt, moments, trackOf, type Moment, type Track } from '../lib/replay'
import { getBlob } from '../lib/db'
import { thumbUrl } from '../lib/media'
import { useSpecies } from './Species'
import { Face } from './Card'
import { Hand, Stamp, inkDate } from './Gear'
import type { Dive } from '../types'

/* El agua pierde color con la cota: los mismos tonos que los paneles. */
const WATER: [number, number[]][] = [[0, [143, 227, 217]], [6, [53, 195, 201]], [14, [7, 115, 153]], [24, [6, 79, 124]], [36, [5, 55, 95]], [55, [3, 29, 56]], [90, [2, 14, 28]]]
const hue = (m: number) => { let i = 1; while (i < WATER.length - 1 && WATER[i][0] < m) i++; const [a, x] = WATER[i - 1], [b, y] = WATER[i], k = Math.max(0, Math.min(1, (m - a) / (b - a))); return `rgb(${x.map((v, j) => Math.round(v + (y[j] - v) * k)).join()})` }
interface Being { sp: Species; k: string; pal: Pal; s: number; up: number; dir: number; name: string }

/** El fondo acompaña al buceador: siempre algo por debajo de lo más hondo que hay cerca, y plano al subir a hacer la parada. */
function seafloor(pts: Track, end: number, deep: number) {
  const n = 160, raw = Array.from({ length: n + 1 }, (_, i) => { let m = 0; for (let k = -9; k <= 9; k++) m = Math.max(m, depthAt(pts, (i + k) / n * end)); return Math.max(m + 2.2, Math.min(deep * .62, deep - 1)) })
  const soft = raw.map((_, i) => { let a = 0, w = 0; for (let k = -6; k <= 6; k++) { const v = raw[Math.max(0, Math.min(n, i + k))]; a += v; w++ } return a / w })
  return (s: number) => { const x = Math.max(0, Math.min(n, s / end * n)), i = Math.min(n - 1, Math.floor(x)); return Math.max(depthAt(pts, s) + 1, soft[i] + (soft[i + 1] - soft[i]) * (x - i)) + Math.sin(s * .021) * .35 }
}

function Clip({ m, done }: { m: Moment; done: () => void }) {
  const [url, setUrl] = useState<string>(), [bad, setBad] = useState(!m.m.full), cover = m.m.thumb && thumbUrl(m.m.thumb), video = m.m.kind === 'video' && !bad
  useEffect(() => { let u: string | undefined, ok = true; if (m.m.full) getBlob(m.m.id).then(b => { if (!ok) return; if (b) setUrl(u = URL.createObjectURL(b)); else setBad(true) }, () => ok && setBad(true)); return () => { ok = false; if (u) URL.revokeObjectURL(u) } }, [m.m.id])
  return video ? <video src={url} poster={cover} autoPlay muted playsInline onEnded={done} onError={() => setBad(true)} /> : <img src={m.m.kind === 'photo' ? url ?? cover : cover} alt="" />
}

/** Toda la inmersión en un minuto: baja el buceador, pasan los animales que viste y saltan las fotos en su momento. */
export function Replay({ dive: d }: { dive: Dive }) {
  const s = useStore(), t = useT(), dlg = useRef<HTMLDialogElement>(null), cv = useRef<HTMLCanvasElement>(null), range = useRef<HTMLInputElement>(null), bar = useRef<HTMLDivElement>(null), dep = useRef<HTMLElement>(null), clk = useRef<HTMLElement>(null), { ready, find } = useSpecies()
  const track = useMemo(() => trackOf(d)!, [d.profile, d.maxDepth, d.duration]), end = track.pts.at(-1)![0], deep = Math.max(...track.pts.map(p => p[1])), site = d.siteId ? s.byId.get(d.siteId) : undefined
  const still = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, []), [play, setPlay] = useState(!still), [speed, setSpeed] = useState(1), [shot, setShot] = useState<Moment | null>(null), [over, setOver] = useState(false), [nudge, setNudge] = useState(d.shift ?? 0)
  const pics = useMemo(() => s.media.filter(m => m.diveId === d.id), [s.media, d.id]), { list, shift } = useMemo(() => moments(pics, d, end, nudge), [pics, d, end, nudge]), timed = d.date.length > 10 && pics.some(m => (m.taken?.length ?? 0) > 10)
  const beings = useMemo<Being[]>(() => { if (!ready) return []; const l = [...new Map(d.species.map(n => { const sp = find(n); return [sp.sci, sp] })).values()].sort((a, b) => hash(a.sci + d.id) - hash(b.sci + d.id)); return l.map((sp, i) => { const k = kindOf(sp), r = dice(hash(sp.sci)); return { sp, k, pal: palette(sp, k), s: end * (.13 + .7 * (i + .5) / l.length), up: r(), dir: r() < .5 ? -1 : 1, name: commonName(sp, s.lang) ?? sp.sci } }) }, [ready, d.species, s.lang, end])
  const seconds = Math.min(120, Math.max(60, beings.length * 3.6)), st = useRef({ s: 0, play: !still, speed: 1, hold: 0, next: 0, list }); st.current.list = list; st.current.speed = speed
  useEffect(() => { dlg.current?.showModal() }, [])
  useEffect(() => { st.current.play = play }, [play])
  const ui = () => { const x = st.current, p = `${x.s / end * 100}%`; bar.current?.style.setProperty('--p', p); if (range.current) range.current.value = String(Math.round(x.s)); if (dep.current) dep.current.textContent = depthAt(track.pts, x.s).toLocaleString(s.lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }); if (clk.current) clk.current.textContent = `${Math.floor(x.s / 60)}:${String(Math.floor(x.s % 60)).padStart(2, '0')}` }
  const seek = (v: number, go = st.current.play) => { const x = st.current; x.s = Math.max(0, Math.min(end, v)); x.hold = 0; x.next = x.list.findIndex(m => m.at > x.s - 1); if (x.next < 0) x.next = x.list.length; setShot(null); setOver(false); setPlay(go); x.play = go; ui() }
  const on = () => { const x = st.current; if (x.hold) { x.hold = 0; setShot(null); return } if (x.s >= end) return seek(0, true); setPlay(!play) }

  useEffect(() => {
    const el = cv.current!, c = el.getContext('2d')!, ground = seafloor(track.pts, end, deep); let W = 0, H = 0, D = Math.min(2, devicePixelRatio || 1), shownAt = 0, raf = 0, last = 0, T = 0, live = true, puff = 0, bubbles: { x: number; y: number; r: number }[] = []
    for (const b of beings) void tint(b.sp).then(p => { b.pal = p })
    const size = () => { W = el.clientWidth; H = el.clientHeight; el.width = W * D; el.height = H * D }; size(); const ro = new ResizeObserver(size); ro.observe(el)
    const watch = pace(() => { if (D < 1) return; D = D > 1 ? 1 : .75; size() })
    const draw = (dt: number) => {
      const x = st.current, k = W < 720 ? .78 : 1, ppm = Math.max(13, Math.min(34, H * 1.15 / deep)), long = seconds * 118 * k, X = (v: number) => v / end * long, dm = depthAt(track.pts, x.s), px = X(x.s), py = dm * ppm + (dm < .4 ? 2 : 0), sky = H * .36
      const camX = px - W * (W < 720 ? .36 : .4), camY = Math.max(-sky, py - H * .44), Y = (m: number) => m * ppm - camY
      c.setTransform(D, 0, 0, D, 0, 0); const g = c.createLinearGradient(0, 0, 0, H); for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, hue(Math.max(0, (camY + H * i / 6) / ppm))); c.fillStyle = g; c.fillRect(0, 0, W, H)
      // rayos de luz, solo cerca de la superficie
      const ray = Math.max(0, 1 - dm / 16) * .13; if (ray) { c.fillStyle = `rgba(241,251,248,${ray})`; for (let i = 0; i < 6; i++) { const r = ((i * 331 - camX * .3) % (W + 500) + W + 500) % (W + 500) - 250, w = Math.sin(T * .3 + i * 2) * 30; c.beginPath(); c.moveTo(r, Y(0)); c.lineTo(r + 50 + i * 9, Y(0)); c.lineTo(r - 130 + w, H + 80); c.lineTo(r - 320 + w, H + 80); c.fill() } }
      for (const [p, up, a] of [[.35, 9, .22], [.6, 4.5, .34]]) { c.fillStyle = `rgba(3,29,56,${a})`; c.beginPath(); c.moveTo(0, H); for (let q = 0; q <= W + 14; q += 14) { const w = q + camX * p, v = (camX + q) / long * end; c.lineTo(q, Y(ground(v) - up * (.6 + .4 * Math.sin(w * .006 + p * 20) + .16 * Math.sin(w * .019)))) } c.lineTo(W, H); c.fill() }
      const beast = (b: Being) => {
        const q = kind(b.k), size = q.size * k * 1.05, fl = !!q.floor, gx = X(b.s) + (fl ? 0 : b.dir * Math.sin(T * .22 + b.up * 9) * 46), bd = depthAt(track.pts, b.s), gy = fl ? ground(b.s) : Math.max(1.6 + size / ppm * .5, Math.min(ground(b.s) - size / ppm * .45, bd + (b.up < .5 ? -1 : 1) * (size * .42 + 64 * k) / ppm)), sx = gx - camX, sy = Y(gy) + (fl ? 4 : Math.sin(T * .9 + b.up * 9) * 5)
        if (sx < -size || sx > W + size) return
        c.save(); c.translate(sx, sy); c.scale(size / 100 * (fl ? b.dir : Math.cos(T * .22 + b.up * 9) * b.dir < 0 ? -1 : 1), size / 100); paint(c, b.k, b.pal, T + b.up * 20); c.restore()
        const near = 1 - Math.abs(gx - px) / (W * .3); if (near > 0) { c.globalAlpha = Math.min(1, near * 2.2); c.font = `700 ${W < 720 ? 15 : 18}px "Archivo Variable", sans-serif`; c.textAlign = 'center'; c.lineJoin = 'round'; const ly = fl ? sy - size * .62 - 12 : b.up < .5 ? sy - size * .42 - 10 : sy + size * .42 + 22, hw = c.measureText(b.name).width / 2 + 10, lx = Math.max(hw, Math.min(W - hw, sx)); c.lineWidth = 6; c.strokeStyle = INK; c.strokeText(b.name, lx, ly); c.fillStyle = '#fff'; c.fillText(b.name, lx, ly); c.globalAlpha = 1 }
      }
      for (const b of beings) if (!kind(b.k).floor) beast(b)
      // fondo, con su contorno, piedras y posidonia
      const dark = Math.min(1, dm / 45), sand = `rgb(${[226, 207, 154].map((v, i) => Math.round(v + ([8, 66, 104][i] - v) * (.12 + Math.min(1, dm / 26) * .74))).join()})`, gy = (q: number) => Y(ground((camX + q) / long * end)); c.beginPath(); c.moveTo(-10, H + 10); for (let q = -10; q <= W + 12; q += 12) c.lineTo(q, gy(q)); c.lineTo(W + 10, H + 10); c.fillStyle = sand; c.fill(); c.beginPath(); for (let q = -10; q <= W + 12; q += 12) c.lineTo(q, gy(q)); c.lineWidth = 5; c.lineJoin = c.lineCap = 'round'; c.strokeStyle = INK; c.stroke()
      for (let i = Math.floor(camX / 74) - 1; i < (camX + W) / 74 + 1; i++) { const h = hash('f' + i), q = i * 74 + h % 60 - camX, y = gy(q) + 3, r = 7 + h % 13; if (h % 5 < 2) { c.beginPath(); c.ellipse(q, y, r * 1.5 * k, r * k, 0, Math.PI, 0); c.closePath(); c.fillStyle = h % 2 ? '#0c4a63' : '#1b6a78'; c.fill(); c.lineWidth = 4; c.stroke() } else if (h % 5 < 4 && ground(0) < 38) { c.beginPath(); for (let j = 0; j < 5; j++) { const bx = q + j * 8 - 16, bh = (22 + (h >> j) % 26) * k, sw = Math.sin(T * 1.1 + i + j * .4) * 7; c.moveTo(bx, y); c.quadraticCurveTo(bx, y - bh * .5, bx + sw, y - bh) } c.lineWidth = 9 * k; c.strokeStyle = INK; c.stroke(); c.lineWidth = 4.5 * k; c.strokeStyle = h % 2 ? '#1f9a7c' : '#0d7a6a'; c.stroke(); c.strokeStyle = INK } }
      for (const b of beings) if (kind(b.k).floor) beast(b)
      // superficie: cielo amarillo y barca a la ida y a la vuelta
      if (camY < 30) { const wy = (q: number) => Y(0) + Math.sin((q + camX) * .022 + T) * 5 + Math.sin((q + camX) * .009 - T * .7) * 4; c.beginPath(); c.moveTo(-10, -10); for (let q = -10; q <= W + 12; q += 12) c.lineTo(q, wy(q)); c.lineTo(W + 10, -10); c.fillStyle = '#ffd426'; c.fill(); c.beginPath(); for (let q = -10; q <= W + 12; q += 12) c.lineTo(q, wy(q)); c.lineWidth = 5; c.strokeStyle = INK; c.stroke(); for (const bx of [-150 * k, long + 150 * k]) { const q = bx - camX; if (q > -200 && q < W + 200) { c.save(); c.translate(q, wy(q) + 2); c.rotate(Math.sin(T * .9) * .03); c.scale(k * 1.25, k * 1.25); boatAt(c); c.restore() } } }
      const s0 = Math.max(0, x.s - end * .006), s1 = Math.min(end, x.s + end * .006), tilt = Math.max(-.95, Math.min(.95, Math.atan2((depthAt(track.pts, s1) - depthAt(track.pts, s0)) * ppm, Math.max(1, X(s1) - X(s0))) * .8)), sx = px - camX, sy = py - camY + Math.sin(T * 1.4) * 4 + (dm < .5 ? 8 : 0)
      // estela recorrida
      c.beginPath(); for (let v = Math.max(0, x.s - end * .2), a = v; a <= x.s; a += end * .004) { const q = X(a) - camX - 62 * k; if (a === v) c.moveTo(q, Y(depthAt(track.pts, a))); else c.lineTo(q, Y(depthAt(track.pts, a))) } c.setLineDash([3, 13]); c.lineWidth = 4; c.strokeStyle = 'rgba(241,251,248,.6)'; c.stroke(); c.setLineDash([])
      const lamp = Math.max(0, Math.min(1, (dm - 9) / 12)); if (lamp) { c.save(); c.translate(sx, sy); c.rotate(tilt); const b = c.createLinearGradient(54 * k, 0, 360 * k, 0); b.addColorStop(0, `rgba(255,243,190,${.5 * lamp})`); b.addColorStop(1, 'rgba(255,243,190,0)'); c.fillStyle = b; c.beginPath(); c.moveTo(58 * k, 14 * k); c.lineTo(360 * k, -56 * k); c.lineTo(360 * k, 120 * k); c.fill(); c.restore() }
      if (d.buddy) { const a = Math.max(0, x.s - end * 150 / long), bx = X(a) - camX - (x.s < end * 150 / long ? (1 - x.s / (end * 150 / long)) * 150 : 0), by = Y(depthAt(track.pts, a)) - 26 * k + Math.sin(T * 1.2 + 2) * 5 + (depthAt(track.pts, a) < .5 ? 34 : 0); c.save(); c.translate(bx, by); c.rotate(tilt * .7); c.scale(k * .92, k * .92); diver(c, T + 1.1, '#8fe3d9', '#63dba8'); c.restore(); c.font = `700 ${W < 720 ? 13 : 15}px "Archivo Variable", sans-serif`; c.textAlign = 'center'; c.lineWidth = 5; c.strokeStyle = INK; c.strokeText(d.buddy, bx, by - 34 * k); c.fillStyle = '#8fe3d9'; c.fillText(d.buddy, bx, by - 34 * k) }
      c.save(); c.translate(sx, sy); c.rotate(tilt); c.scale(k * 1.15, k * 1.15); diver(c, T); c.restore()
      if (dm > .6 && T > puff) { puff = T + 2.6; for (let i = 0; i < 6; i++) bubbles.push({ x: px + (50 + i * 3) * k, y: py - (14 + i * 9) * k, r: 3 + i % 3 * 2.2 }) }
      c.lineWidth = 2.5; c.strokeStyle = 'rgba(241,251,248,.85)'; bubbles = bubbles.filter(b => (b.y -= (46 + b.r * 5) * dt) > 0 && b.y > camY - 20); for (const b of bubbles) { c.beginPath(); c.arc(b.x - camX + Math.sin(b.y * .05 + b.r) * 4, b.y - camY, b.r, 0, 7); c.stroke() }
      c.fillStyle = 'rgba(241,251,248,.28)'; for (let i = 0; i < 34; i++) { const q = ((i * 157 - camX * 1.15) % W + W) % W, y = ((i * 89 - camY * 1.1 + T * 6) % H + H) % H; if (y + camY > 12) c.fillRect(q, y, 2.5, 2.5) }
    }
    const tick = (now: number) => {
      if (!live) return; const dt = Math.min(.05, last ? (now - last) / 1e3 : 0), x = st.current; last = now; T += dt; if (dt) watch(dt)
      if (x.hold) { if (x.play && now > x.hold) { x.hold = 0; setShot(null) } }
      else if (x.play && x.s < end) {
        const was = x.s; x.s = Math.min(end, x.s + dt * x.speed * end / seconds); const m = x.list[x.next]
        if (m && m.at <= x.s && m.at >= was - 2) { x.s = Math.max(was, Math.min(m.at, x.s)); x.next++; x.hold = now + (m.m.kind === 'video' ? 9000 : Math.max(1300, Math.min(3400, 60000 / x.list.length))) / Math.sqrt(x.speed); setShot(m) }
        else if (x.s >= end) { setOver(true); setPlay(false); ui() } if (now - shownAt > 90) { shownAt = now; ui() }
      }
      draw(dt); raf = requestAnimationFrame(tick)
    }
    ui(); raf = requestAnimationFrame(tick); return () => { live = false; cancelAnimationFrame(raf); ro.disconnect() }
  }, [track, beings, seconds])

  const fix = (k: number) => { const v = nudge + k; setNudge(v); void s.saveDives([{ ...d, shift: v || undefined }]) }, name = d.name || site?.name || t('undated'), num = (v: number) => v.toLocaleString(s.lang, { maximumFractionDigits: 1 }), min = (v: number) => `${Math.floor(v / 60)} min`, y = (m: number) => 4 + m / deep * 88
  const line = track.pts.map(([a, m], i) => `${i ? 'L' : 'M'}${(a / end * 1000).toFixed(1)} ${y(m).toFixed(1)}`).join(''), off = shift + nudge
  return <dialog ref={dlg} className="replay" onClose={e => { if (e.target === dlg.current) s.set({ replay: null }) }} aria-labelledby="rp-t">
    <canvas ref={cv} aria-hidden="true" />
    <header><div><h2 id="rp-t">{name}</h2><p>{new Date(d.date.slice(0, 10) + 'T12:00').toLocaleDateString(s.lang, { dateStyle: 'long' })}</p></div><button className="icon" onClick={() => dlg.current?.close()} aria-label={t('close')}><X /></button></header>
    <div className="wrist" aria-hidden="true"><p><b ref={dep}>0</b> m</p><p><span><b ref={clk}>0:00</b></span>{d.temp !== undefined && <span><b>{num(d.temp)}</b> °C</span>}</p></div>
    {shot && <button className="print" key={shot.m.id} onClick={on} aria-label={t('next')}><Clip m={shot} done={() => { st.current.hold = 1 }} /><span>{min(shot.at)}, {num(depthAt(track.pts, shot.at))} m{!shot.exact && <small>{t('about1')}</small>}</span></button>}
    {over && <div className="up"><Stamp name={name} place={country(site?.cc ?? '', s.lang)} date={inkDate(d.date, s.lang)} type={site?.type} depth={d.maxDepth ? `${num(d.maxDepth)} m` : undefined} /><h2>{t('surfaced')}</h2>
      {beings.length > 0 && <ul>{[...beings].sort((a, b) => byRarity(a.sp, b.sp)).slice(0, 5).map(b => <li key={b.sp.sci}><Face sp={b.sp} plain /></li>)}</ul>}
      <div className="row"><button className="btn primary" autoFocus onClick={() => seek(0, true)}><RotateCcw />{t('again')}</button><button className="btn" onClick={() => dlg.current?.close()}><Hand sign="ok" />{t('close')}</button></div></div>}
    <footer>
      {timed && <div className="cam"><span>{t('camClock')}</span><button className="icon" onClick={() => fix(-1)} aria-label={t('earlier')} title={t('earlier')}><Minus /></button><b>{off > 0 ? '+' : ''}{off} min</b><button className="icon" onClick={() => fix(1)} aria-label={t('laterMin')} title={t('laterMin')}><Plus /></button></div>}
      {!track.real && <p className="drawn">{t('drawn')}</p>}
      <div className="deck"><button className="icon go1" onClick={on} autoFocus aria-label={t(play ? 'pause' : 'resume')}>{play ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}</button>
        <div className="scrub" ref={bar}><svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true"><path d={`${line}L1000 4L0 4Z`} /></svg><svg className="done" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true"><path d={`${line}L1000 4L0 4Z`} /></svg>
          {list.map(m => <i key={m.m.id} className={m.exact ? '' : 'ap'} style={{ left: `${m.at / end * 100}%`, top: `${y(depthAt(track.pts, m.at))}%` }} />)}<u />
          <input ref={range} type="range" min={0} max={Math.round(end)} step={Math.max(1, Math.round(end / 400))} defaultValue={0} aria-label={t('seekDive')} onChange={e => seek(+e.target.value)} /></div>
        <button className="icon rate" onClick={() => setSpeed(speed === 4 ? 1 : speed * 2)} aria-label={`${t('speedT')}: ${speed}×`}><span>{speed}×</span></button></div>
    </footer>
  </dialog>
}
