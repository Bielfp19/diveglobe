import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { ChevronLeft, ChevronRight, Download, Flashlight, RotateCcw, X } from 'lucide-react'
import { useStore, useT } from '../store'
import { commonName, findSpecies, loadSpecies, searchSpecies, seenAround, speciesIndex, type Species } from '../lib/data'
import { keyOf } from '../lib/cards'
import { eyeHere, eyeOn, eyeWeight, name, sleep, wake } from '../lib/eye'
import { canName, clock, homeOf, note, ringOf, sightings, SURE, type Ring, type Verdict } from '../lib/naming'
import { framesOf, grab } from '../lib/shots'
import { thumbUrl } from '../lib/media'
import { Face } from './Card'
import { Hand } from './Gear'
import { useSpecies } from './Species'
import type { Media } from '../types'

const key = (n: string) => keyOf(findSpecies(n))
/** Abre la linterna con las fotos que aún no se han mirado; si ya se han mirado todas, con todas. */
export function WhoButton({ items, plain }: { items: Media[]; plain?: boolean }) {
  const s = useStore(), t = useT(), ok = items.filter(m => canName(m, s.dives)), left = ok.filter(m => !m.seen)
  return eyeOn && ok.length ? <button className={`btn ${left.length && !plain ? 'primary' : ''}`} onClick={() => s.set({ who: left.length ? left : ok })}><Flashlight />{t(items.length > 1 ? 'whoMany' : 'whoOne')}</button> : null
}

/** La foto a oscuras, en los azules de ahí abajo, y la linterna donde se rodea con el dedo. */
function Torch({ pic, ring, onRing }: { pic: ImageBitmap; ring: Ring | null; onRing: (r: Ring | null) => void }) {
  const ref = useRef<HTMLCanvasElement>(null), path = useRef<[number, number][]>([]), t = useT()
  const draw = () => {
    const v = ref.current!, c = v.getContext('2d')!, w = pic.width, h = pic.height, u = Math.max(w, h) / 260, p = path.current; if (v.width !== w || v.height !== h) { v.width = w; v.height = h } c.drawImage(pic, 0, 0); c.lineJoin = c.lineCap = 'round'
    const line = (f: () => void, color: string) => { for (const [s, k] of [['#0b1a20', 3.4], [color, 1.7]] as const) { c.beginPath(); f(); c.strokeStyle = s; c.lineWidth = u * k; c.stroke() } }
    if (p.length) return line(() => p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)), '#ffd426')
    if (!ring) return; const r = ring.r * 1.1
    for (const [color, mode] of [['#4aa9d6', 'multiply'], ['rgba(3,29,56,.5)', 'source-over']] as const) { c.save(); c.beginPath(); c.rect(0, 0, w, h); c.moveTo(ring.x + r, ring.y); c.arc(ring.x, ring.y, r, 0, 7, true); c.globalCompositeOperation = mode; c.fillStyle = color; c.fill('evenodd'); c.restore() }
    line(() => c.arc(ring.x, ring.y, r, 0, 7), '#ffd426')
  }
  useEffect(draw, [pic, ring])
  const at = (e: PointerEvent): [number, number] => { const b = ref.current!.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * pic.width, (e.clientY - b.top) / b.height * pic.height] }
  const lift = () => { const p = path.current; if (!p.length) return; path.current = []; onRing(ringOf(p, pic.width, pic.height)) }
  return <canvas ref={ref} role="img" aria-label={t('whoRing')} onPointerDown={e => { if (!e.isPrimary) return; e.currentTarget.setPointerCapture(e.pointerId); path.current = [at(e)]; draw() }} onPointerMove={e => { if (path.current.length) { path.current.push(at(e)); draw() } }} onPointerUp={lift} onPointerCancel={() => { path.current = []; draw() }} />
}

interface Shot { pic: ImageBitmap; t: number; ring: Ring | null; list: Verdict | null }
const NONE: Verdict = { top: [], score: new Map() }
type Step = 'peek' | 'ask' | 'load' | 'look' | 'bad'

export function Who({ items }: { items: Media[] }) {
  const s = useStore(), t = useT(), dlg = useRef<HTMLDialogElement>(null), { ready, all } = useSpecies()
  const [step, setStep] = useState<Step>('peek'), [had, setHad] = useState(false), [gpu, setGpu] = useState(true), [scan, setScan] = useState<Record<string, number>>({}), [lens, setLens] = useState<Record<string, number>>({}), [marks, setMarks] = useState<Record<string, [number, string][]>>({}), [scrub, setScrub] = useState(0), [k, setK] = useState(0), [i, setI] = useState(0), [at, setAt] = useState<Record<string, number>>({}), [shots, setShots] = useState<Record<string, Shot[]>>({}), [picked, setPicked] = useState<Record<string, string[]>>({}), [done, setDone] = useState<Set<string>>(new Set()), [q, setQ] = useState(''), [more, setMore] = useState(false), [book, setBook] = useState<Map<number, Species>>()
  const live = useRef(true), near = useRef(new Map<string, Promise<Map<number, number>>>()), asked = useRef(new Set<string>()), here = useRef(0), m = items[i], mine = (x: Media) => picked[x.id] ?? x.seen ?? []
  const start = () => { setStep('load'); setK(0); const lock = navigator.wakeLock?.request('screen').catch(() => null); wake(x => live.current && setK(x)).then(h => { if (live.current) { setGpu(h === 'gpu'); setStep('look') } }, e => { if (live.current && e.name !== 'AbortError') { console.warn('eye', e); setStep('bad') } }).finally(() => lock?.then(l => l?.release())) }
  useEffect(() => { live.current = true; dlg.current?.showModal(); dlg.current?.focus(); void speciesIndex().catch(() => {}); loadSpecies().then(b => live.current && setBook(b)).catch(() => {}); void eyeHere().then(y => { if (!live.current) return; setHad(y); if (y) start(); else setStep('ask') }); return () => { live.current = false; sleep() } }, [])
  const around = (x: Media) => { const d = homeOf(x, s.dives), site = s.byId.get(x.siteId ?? d?.siteId ?? ''), p = site ?? (d?.lat !== undefined ? d : x); if (p.lat === undefined || p.lon === undefined) return Promise.resolve(new Map<number, number>()); const c = `${p.lat.toFixed(1)},${p.lon.toFixed(1)}`; let n = near.current.get(c); if (!n) near.current.set(c, n = seenAround(p.lat, p.lon)); return n }
  const put = (id: string, n: number, p: Partial<Shot>) => setShots(o => o[id]?.[n] ? { ...o, [id]: o[id].map((a, j) => j === n ? { ...a, ...p } : a) } : o)
  const guess = async (x: Media, n: number, pic: ImageBitmap, ring: Ring | null) => { try { const list = await name(await createImageBitmap(pic), ring, await around(x)); if (live.current) setShots(o => o[x.id]?.[n]?.ring === ring ? { ...o, [x.id]: o[x.id].map((a, j) => j === n ? { ...a, list } : a) } : o); return list } catch (e) { if (live.current && (e as Error).name !== 'AbortError') { console.warn('eye', e); put(x.id, n, { list: NONE }) } return NONE } }
  // la foto que se ve y la siguiente; de las demás no se guarda nada abierto
  useEffect(() => {
    if (step !== 'look') return; here.current = i
    const open = async (x: Media | undefined) => {
      if (!x || asked.current.has(x.id)) return; asked.current.add(x.id)
      // un vídeo se mira segundo a segundo y se reconoce un instante de cada escena: con gráfica caben muchos más
      const got = await framesOf(x, gpu ? 80 : 12, k => live.current && setScan(o => ({ ...o, [x.id]: k }))).catch(() => ({ list: [], len: 0 })); if (!live.current) return
      setLens(o => ({ ...o, [x.id]: got.len })); setShots(o => ({ ...o, [x.id]: got.list.map(({ pic, t }) => ({ pic, t, ring: null, list: null })) })); let best = 0, top = -1
      for (const [n, { pic }] of got.list.entries()) { const l = await guess(x, n, pic, null); if (!live.current) return; if ((l.top[0]?.p ?? 0) > top) { top = l.top[0]?.p ?? 0; best = n } } if (got.list.length > 1) setAt(o => x.id in o ? o : { ...o, [x.id]: best })
    }
    void (async () => { await open(items[i]); if (here.current === i && items[i + 1]?.kind === 'photo') await open(items[i + 1]) })()
    setShots(o => { const keep = new Set([i - 1, i, i + 1].map(n => items[n]?.id)), out = { ...o }; for (const id of Object.keys(out)) if (!keep.has(id)) { delete out[id]; asked.current.delete(id) } return out })
  }, [i, step])
  const list = shots[m.id], n = Math.min(at[m.id] ?? 0, (list?.length ?? 1) - 1), shot = list?.[n], typed = q.trim().length > 2
  useEffect(() => { if (shot) setScrub(Math.round(shot.t * 2) / 2) }, [m.id, shot?.t])
  /** Con una pista («mero») solo hay que decidir cuál: la foto y el sitio ordenan los que se llaman así. */
  const hinted = () => { const l = searchSpecies(all, q, s.lang, 400), v = shot?.list?.score; return (v?.size ? l.map(x => [v.get(x.id) ?? -99, x] as const).sort((a, b) => b[0] - a[0]).map(x => x[1]) : l).slice(0, 9) }
  const have = new Set(mine(m).map(key)), faces = useMemo(() => {
    const own = mine(m).map(findSpecies), l = typed ? hinted() : [...own, ...(shot?.list?.top ?? []).slice(0, more ? 12 : 6).flatMap(g => book?.get(g.id) ?? [])]; return [...new Map(l.map(x => [keyOf(x), x])).values()]
  }, [typed, q, all, shot?.list, book, m, more]), top = shot?.list?.top[0]?.p ?? 0
  const away = new Set(shot?.list?.top.filter(g => g.here === false).map(g => g.id)), label = (sp: Species) => commonName(sp, s.lang) ?? sp.sci
  const seenHere = m.kind === 'video' && list ? sightings(list.map(x => ({ t: x.t, top: x.list?.top[0] }))) : []
  /** En un vídeo, cada animal marcado guarda también su segundo: luego la peli sabe dónde está. */
  const toggle = (sp: Species, at = shot?.t) => {
    const k = keyOf(sp), now = mine(m), off = now.some(x => key(x) === k), was = marks[m.id] ?? m.marks ?? []; setPicked({ ...picked, [m.id]: off ? now.filter(x => key(x) !== k) : [...now, sp.sci] }); if (typed) setQ('')
    if (m.kind === 'video') setMarks({ ...marks, [m.id]: off ? was.filter(([, n]) => key(n) !== k) : [...was, [Math.round((at ?? 0) * 10) / 10, sp.sci]] })
  }
  const peek = async (sec: number) => { const got = await grab(m, [sec]).catch(() => []); if (!got.length || !live.current) return; const l = shots[m.id] ?? [], j = l.filter(x => x.t < got[0].t).length; setShots(o => ({ ...o, [m.id]: [...l.slice(0, j), { ...got[0], ring: null, list: null }, ...l.slice(j)] })); setAt(o => ({ ...o, [m.id]: j })); void guess(m, j, got[0].pic, null) }
  const ring = (r: Ring | null) => { if (!shot) return; setAt({ ...at, [m.id]: n }); put(m.id, n, { ring: r, list: null }); void guess(m, n, shot.pic, r) }
  const turn = (to: number) => { setQ(''); setMore(false); setScrub(0); setI(to) }
  /** Todo se apunta de una vez al salir, para que los cromos nuevos salgan juntos. */
  const leave = async (past = done) => {
    const st = useStore.getState(), looked = items.filter(x => past.has(x.id) || x.id in picked).flatMap(x => { const now = st.media.find(y => y.id === x.id), seen = mine(x), keep = new Set(seen.map(key)); return now ? [{ m: x.id in marks ? { ...now, marks: marks[x.id].filter(([, n]) => keep.has(key(n))) } : now, seen }] : [] }); s.set({ who: null }); if (!looked.length) return
    const out = note(looked, st.dives, st.media, id => st.byId.get(id), key); await st.saveMedia(out.media); if (out.dives.length) { s.set({ ok: Date.now() }); await st.saveDives(out.dives) }
  }
  const next = () => { const past = new Set(done).add(m.id); setDone(past); if (i < items.length - 1) turn(i + 1); else void leave(past) }
  const size = `${Math.round(eyeWeight / 1e6)} MB`, fan = <div className="fan2" aria-hidden="true">{items.filter(x => x.thumb).slice(0, 5).map((x, j) => <img key={x.id} src={thumbUrl(x.thumb!)} alt="" style={{ rotate: `${(j - 2) * 7}deg`, animationDelay: `${j * .12}s` }} />)}</div>
  return <dialog ref={dlg} tabIndex={-1} className={`cine who ${step === 'look' ? 'on' : ''}`} onClose={e => { if (e.target === dlg.current) void leave() }} aria-label={t('whoT')}>
    <button className="icon out" onClick={() => dlg.current?.close()} aria-label={t('close')}><X /></button>
    {step === 'peek' ? null : step === 'ask' ? <div className="cut">{fan}<h2>{t('whoT')}</h2><p>{t('whoP')}</p><button className="btn primary" onClick={start}><Download />{t('whoGet')} ({size})</button><p>{t('whoWifi')}</p></div>
      : step === 'load' ? <div className="cut">{fan}<p className="say big" role="status">{t(had || k >= 1 ? 'whoWake' : 'whoLoad')}</p><progress max={1} value={k >= 1 ? undefined : k} />{!had && k < 1 && <p>{Math.round(k * eyeWeight / 1e6)} / {size}</p>}</div>
      : step === 'bad' ? <div className="cut"><Hand sign="down" size={110} /><p className="say big">{t('whoBad')}</p><button className="btn primary" onClick={start}>{t('retry')}</button></div>
      : <><div className="beam">{shot ? <Torch pic={shot.pic} ring={shot.ring} onRing={ring} /> : list ? <p className="say">{t('onlyThumb')}</p> : m.thumb && <img src={thumbUrl(m.thumb)} alt="" />}
          {!list && m.kind === 'video' && scan[m.id] !== undefined && <p role="status" className="scan">{t('whoScan')} {Math.round(scan[m.id] * 100)} %<progress max={1} value={scan[m.id]} /></p>}
          {shot && (shot.ring ? <button className="btn" onClick={() => ring(null)}><RotateCcw />{t('whoWhole')}</button> : <p>{t('whoRing')}</p>)}
          {m.kind === 'video' && (lens[m.id] ?? 0) > 1 && <div className="sec"><input type="range" min={0} max={lens[m.id]} step={.5} value={scrub} onChange={e => setScrub(+e.target.value)} aria-label={t('whoSecond')} /><button className="btn" onClick={() => void peek(scrub)}>{t('whoSecond')} {clock(scrub)}</button></div>}</div>
        <div className="ids">
          {seenHere.length > 0 && <div className="spots" role="group" aria-label={t('whoSeenVid')}><b>{t('whoSeenVid')}</b>{seenHere.map(x => { const sp = book?.get(x.id); return sp && <button key={`${x.id}-${x.from}`} className={x.here === false ? 'away' : ''} aria-pressed={have.has(keyOf(sp))} onClick={() => { setAt({ ...at, [m.id]: x.at[0] }); if (!have.has(keyOf(sp))) toggle(sp, list![x.at[0]].t) }}>{have.has(keyOf(sp)) && <Hand sign="ok" size={26} />}{label(sp)} <small>{clock(x.from)}{x.to > x.from ? `–${clock(x.to)}` : ''}</small></button> })}</div>}
          {list && list.length > 1 && <div className="film" role="group" aria-label={t('whoMoment')}>{list.map((x, j) => { const g = x.list?.top[0], sp = g && g.p >= .25 ? book?.get(g.id) : undefined; return <Still key={j} pic={x.pic} on={j === n} label={`${t('whoMoment')} ${m.kind === 'video' ? clock(x.t) : j + 1}${sp ? `, ${label(sp)}` : ''}`} time={m.kind === 'video' ? clock(x.t) : undefined} name={sp && label(sp)} onClick={() => setAt({ ...at, [m.id]: j })} /> })}</div>}
          <h2 role="status">{typed ? t(faces.length ? 'whoWhich' : 'whoElse') : shot?.list && !faces.length ? t('whoElse') : !shot?.list ? t('whoLook') : top >= .25 && shot.list.top[0]?.here === false ? t('whoAway') : t(top >= SURE ? 'whoSure' : top >= .25 ? 'whoMaybe' : shot.ring ? 'whoHard' : 'whoAim')}</h2>
          <input className="field" type="search" value={q} placeholder={t('whoHint')} aria-label={t('whoHint')} disabled={!ready} onChange={e => setQ(e.target.value)} />
          <ul className="cards pickw">{(!shot?.list && !typed ? [...faces.filter(x => have.has(keyOf(x))), ...Array<null>(6).fill(null)].slice(0, 6) : faces).map((sp, j) => <li key={sp ? keyOf(sp) : j}>{sp ? <button className="cbtn" aria-pressed={have.has(keyOf(sp))} onClick={() => toggle(sp)}><Face sp={sp} plain />{have.has(keyOf(sp)) && <Hand sign="ok" size={74} />}{away.has(sp.id) && <span className="away">{t('whoNotHere')}</span>}</button> : <span className="cromo wait" style={{ animationDelay: `${j * .12}s` }} />}</li>)}</ul>
          {!typed && !more && shot?.list && shot.list.top.length > 6 && <button className="btn" onClick={() => setMore(true)}>{t('whoMore')}</button>}
        </div>
        <footer>{items.length > 1 && <div className="turns"><button className="icon" disabled={!i} onClick={() => turn(i - 1)} aria-label={t('prev')}><ChevronLeft /></button><span>{i + 1} / {items.length}</span></div>}
          <button className={`btn ${have.size ? 'primary' : ''}`} onClick={next}>{have.size ? <Hand sign="ok" /> : null}{t(have.size ? (i < items.length - 1 ? 'whoNext' : 'whoKeep') : i < items.length - 1 ? 'whoSkip' : 'whoEnd')}{i < items.length - 1 && <ChevronRight />}</button></footer></>}
  </dialog>
}

function Still({ pic, on, label, time, name, onClick }: { pic: ImageBitmap; on: boolean; label: string; time?: string; name?: string; onClick: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null); useEffect(() => { const c = ref.current!.getContext('2d')!, k = Math.max(160 / pic.width, 100 / pic.height); c.drawImage(pic, (160 - pic.width * k) / 2, (100 - pic.height * k) / 2, pic.width * k, pic.height * k) }, [pic])
  return <button aria-pressed={on} aria-label={label} onClick={onClick}><canvas ref={ref} width={160} height={100} />{time && <i>{time}</i>}{name && <span>{name}</span>}</button>
}
