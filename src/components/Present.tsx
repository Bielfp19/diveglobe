import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { CalendarPlus, X } from 'lucide-react'
import { country, useStore, useT } from '../store'
import { claim, type Peek } from '../account'
import { pendingGift, rpc, type Errand } from '../lib/cloud'
import { GoogleButton } from './Account'
import { Pal } from './Friends'
import { Diver, Hand, TypeMark } from './Gear'
import { Face } from './Card'
import { GiftMap } from './GiftMap'
import { useSpecies } from './Species'
import { byRarity, collect, keyOf } from '../lib/cards'

const INK = '#0b1a20'
/** Cabo de escalada blanco y rojo, como el de los paneles. */
const Rope = ({ d, w = 15 }: { d: string; w?: number }) => <><path d={d} stroke={INK} strokeWidth={w + 9} /><path d={d} stroke="#f1fbf8" strokeWidth={w} /><path d={d} stroke="#ff5126" strokeWidth={w} strokeDasharray="8 13" strokeLinecap="butt" /></>

/** Un paquete envuelto en carta náutica y atado con un cabo. `pull` (0 a 1) afloja la lazada; el tirador sigue al dedo. */
export function Parcel({ name, pull = 0, dx = 0, dy = 0 }: { name: string; pull?: number; dx?: number; dy?: number }) {
  const k = 1 - pull * .62, ex = 286 + dx, ey = 196 + dy
  return <svg className="parcel" viewBox="0 0 360 372" aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
    <defs><clipPath id="pk"><rect x="50" y="150" width="260" height="190" rx="8" /></clipPath><clipPath id="pl"><rect x="36" y="116" width="288" height="54" rx="8" /></clipPath></defs>
    <g className="pbox"><rect x="50" y="150" width="260" height="190" rx="8" fill="#f1fbf8" stroke={INK} strokeWidth="9" />
      <g clipPath="url(#pk)"><path d="M44 330C80 270 130 300 150 250S90 210 44 216Z" fill="#8fe3d9" /><path d="M44 306C72 276 106 284 118 254S82 234 44 238Z" fill="#35c3c9" /><path d="M320 150C270 170 262 206 280 232S300 300 320 306Z" fill="#8fe3d9" /><path d="M320 168C292 182 286 206 298 226S310 270 320 276Z" fill="#35c3c9" />
        <path d="M200 340C196 300 226 290 222 262S190 222 206 184M236 340C232 306 258 292 254 262" stroke="#077399" strokeWidth="2.500" strokeDasharray="1 7" /><g fill="#0b1a20" style={{ font: '700 15px var(--disp)' }}><text x="140" y="200">12</text><text x="206" y="330">31</text><text x="70" y="196">4</text><text x="236" y="250">25</text><text x="104" y="330">18</text></g></g>
      <rect x="50" y="150" width="260" height="190" rx="8" stroke={INK} strokeWidth="9" /><Rope d="M180 158V332" /><Rope d="M58 256H302" /></g>
    <g className="plid"><rect x="36" y="116" width="288" height="54" rx="8" fill="#8fe3d9" /><g clipPath="url(#pl)"><path d="M30 150C90 120 120 170 190 148S290 130 330 152V180H30Z" fill="#35c3c9" /></g><rect x="36" y="116" width="288" height="54" rx="8" stroke={INK} strokeWidth="9" /><Rope d="M180 122V164" /></g>
    <g className="pbow"><Rope d={`M180 112C${180 - 96 * k} ${112 - 108 * k} ${180 - 150 * k} ${112 - 20 * k} 180 112`} /><Rope d={`M180 112C${180 + 96 * k} ${112 - 108 * k} ${180 + 150 * k} ${112 - 20 * k} 180 112`} /><Rope d={`M180 112C140 128 120 ${150 + 20 * k} 112 ${196 - 12 * k}`} />
      <Rope d={`M180 112C214 ${120 + dy * .1} ${ex - 14} ${ey - 78} ${ex} ${ey - 30}`} /><path d="M164 100H196V126H164Z" fill="#f1fbf8" stroke={INK} strokeWidth="8" /><path d="M170 104 190 122M170 122 190 104" stroke="#ff5126" strokeWidth="5" />
      <g transform={`translate(${ex} ${ey})`}><path d="M-13-24H13V16C13 34-13 34-13 16Z" fill="#ff5126" stroke={INK} strokeWidth="7" /><path d="M-13-8H13" stroke="#f1fbf8" strokeWidth="8" strokeLinecap="butt" /></g></g>
    <g className="ptag" transform="rotate(-7 118 232)"><path d="M66 206H176V254H66L46 230Z" fill="#ffd426" stroke={INK} strokeWidth="7" /><circle cx="64" cy="230" r="5" fill={INK} /><text x="122" y="239" textAnchor="middle" fill={INK} style={{ font: '900 25px var(--disp)' }} textLength={name.length > 6 ? 92 : undefined} lengthAdjust="spacingAndGlyphs">{name.length > 16 ? name.slice(0, 15) + '…' : name}</text></g>
  </svg>
}

const calendar = (p: Peek, title: string) => {
  const z = (d: Date) => d.toISOString().replace(/[-:]|\.\d+/g, ''), at = new Date(p.opensAt!), esc = (s: string) => s.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n')
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//DiveGlobe//CA', 'BEGIN:VEVENT', `UID:${z(at)}@diveglobe`, `DTSTAMP:${z(new Date())}`, `DTSTART:${z(at)}`, `DTEND:${z(new Date(+at + 18e5))}`, `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc(location.origin + location.pathname + '#obre=' + (useStore.getState().errand?.code ?? ''))}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')], { type: 'text/calendar' })); a.download = 'diveglobe.ics'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}

function GiftWhat({ from, count }: { from: string; count: number }) {
  const t = useT(), lang = useStore(s => s.lang), ref = useRef<HTMLElement>(null), [seen, setSeen] = useState(false)
  useEffect(() => {
    const section = ref.current
    if (!section) return
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      setSeen(true)
      observer.disconnect()
    })
    observer.observe(section)
    return () => observer.disconnect()
  }, [])

  const entries = [
    { title: t('giftWhatLog'), text: t('giftWhatLogP'), icon: <Hand sign="down" size={38} /> },
    ...(count ? [{ title: t(count === 1 ? 'giftWhatDive' : 'giftWhatDives').replace('{n}', count.toLocaleString(lang)).replace('{from}', () => from), text: t(count === 1 ? 'giftWhatDiveP' : 'giftWhatDivesP'), icon: <Diver /> }] : []),
    { title: t('giftWhatShare'), text: t('giftWhatShareP'), icon: <Pal color="#35c3c9" size={40} /> },
    { title: t('giftWhatExplore'), text: t('giftWhatExploreP'), icon: <TypeMark type="reef" /> },
    { title: t('giftWhatPrivacy'), icon: <Hand sign="ok" size={38} /> },
  ]
  return <section ref={ref} className={`gift-what ${seen ? 'seen' : ''}`} aria-labelledby="gift-what-title">
    <h3 id="gift-what-title">{t('giftWhatTitle')}</h3>
    <ol role="list">
      {entries.map(({ title, text, icon }, i) => <li key={title} style={{ '--i': i } as CSSProperties}>
        <div className="gift-what-mark" aria-hidden="true"><span>#{i + 1}</span>{icon}</div>
        <div className="gift-what-copy"><h4>{title}</h4>{text && <p>{text}</p>}</div>
      </li>)}
    </ol>
  </section>
}

/** Abrir el regalo: se tira del cabo, salta la tapa, sube el agua y aparece la carta. Luego, Google y abajo. */
export function Present({ job }: { job: Errand }) {
  const s = useStore(), t = useT(), ref = useRef<HTMLDialogElement>(null), [g, setG] = useState<Peek | null | undefined>(), [bad, setBad] = useState(false), [at, setAt] = useState<'tied' | 'burst' | 'letter'>('tied'), [pull, setPull] = useState({ x: 0, y: 0 }), [busy, setBusy] = useState(false), [no, setNo] = useState(0), from = useRef<{ x: number; y: number; k: number } | null>(null)
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, p = Math.min(1, Math.hypot(pull.x, Math.max(0, pull.y)) / 120)
  useEffect(() => { if (!ref.current?.open) { ref.current?.showModal(); ref.current?.focus() } let ok = true; setBad(false); rpc<Peek | null>('gift_peek', { code: job.code }).then(x => { if (!ok) return; setG(x); if (!x || x.mine || x.own || x.taken) pendingGift(null) }, () => ok && setBad(true)); return () => { ok = false } }, [job.code, s.acct?.id])
  // mientras el regalo espera a quien lo recibe, no se cierra: hasta abrirlo no se ve el resto
  const held = !!g && !g.taken && !g.mine && !g.own
  const shut = () => ref.current?.close()
  const burst = () => { if (at !== 'tied') return; from.current = null; setAt('burst'); void rpc('gift_open', { code: job.code }).catch(() => {}); try { navigator.vibrate?.([30, 40, 80]) } catch { /* sin vibración */ } setTimeout(() => setAt('letter'), still ? 0 : 1500) }
  const grab = (e: PointerEvent) => { if (at !== 'tied' || g?.locked) return; e.currentTarget.setPointerCapture(e.pointerId); const w = e.currentTarget.closest('.float')!.clientWidth; from.current = { x: e.clientX, y: e.clientY, k: 360 / w } }
  const drag = (e: PointerEvent) => { const f = from.current; if (!f) return; const x = (e.clientX - f.x) * f.k, y = (e.clientY - f.y) * f.k; setPull({ x: Math.max(-60, Math.min(90, x)), y: Math.max(-20, Math.min(150, y)) }); if (Math.hypot(x, Math.max(0, y)) > 120) burst() }
  const drop = () => { if (from.current) { from.current = null; setPull({ x: 0, y: 0 }) } }
  /** Sin arrastrar (teclado o un toque), el cabo se tira solo. */
  const auto = () => { if (at !== 'tied') return; if (g?.locked) return setNo(no + 1); if (still) return burst(); let k = 0; const f = () => { k += .05; setPull({ x: 30 * k, y: 125 * k }); k < 1 ? requestAnimationFrame(f) : burst() }; f() }
  const open = async () => { setBusy(true); try { await claim(job.code) } catch { setBad(true); setBusy(false) } }
  const when = g?.opensAt ? new Date(g.opensAt) : null, days = when ? Math.ceil((+when - Date.now()) / 864e5) : 0, dives = g?.dives ?? [], { ready, find } = useSpecies()
  // los cromos que llegan con el regalo: a color los que quien regala tiene verificados en una foto suya
  const cards = useMemo(() => ready ? [...collect(dives, find, new Set((g?.proof ?? []).map(n => keyOf(find(n))))).values()].sort((a, b) => byRarity(a.sp, b.sp)) : [], [ready, dives, g?.proof])
  const spots = dives.flatMap(d => { const x = d.siteId ? s.byId.get(d.siteId) : undefined, lat = x?.lat ?? d.lat, lon = x?.lon ?? d.lon; return lat !== undefined && lon !== undefined ? [{ at: [lon, lat] as [number, number], name: x?.name ?? d.name, cc: x?.cc ?? '' }] : [] })
  const names = [...new Set(spots.map(x => x.name).filter(Boolean))]
  const plain = (text: string, more?: React.ReactNode) => <div className="plain"><Hand sign="ok" size={120} /><p id="pr" className="say big" role="status">{text}</p>{more}</div>
  return <dialog ref={ref} tabIndex={-1} className={`present ${at} ${job.wait ? 'wait' : ''}`} aria-labelledby="pr" onCancel={e => { if (held) e.preventDefault() }} onClose={() => s.set({ errand: null })}>
    {!held && <button className="icon out" onClick={shut} aria-label={t('close')}><X /></button>}
    {job.wait ? plain(t('giftReady')) : bad ? plain(t('netFail'), <button className="btn primary" onClick={() => { setBad(false); setG(undefined); rpc<Peek | null>('gift_peek', { code: job.code }).then(setG, () => setBad(true)) }}>{t('retry')}</button>)
      : g === undefined ? plain(t('loading')) : !g ? plain(t('giftGone'), <button className="btn primary" onClick={shut}>{t('close')}</button>)
      : g.taken && !g.own ? plain(t('giftTaken'), s.acct ? <button className="btn primary" onClick={shut}>{t('close')}</button> : <GoogleButton />)
      : g.mine ? plain(t('giftMine'), <button className="btn primary" onClick={shut}>{t('close')}</button>)
      : <>
        <div className="sky" aria-hidden={at === 'letter'}><p className="to">{t('giftFor')}</p><h2 id="pr" style={{ '--n': Math.max(4, g.to.length) } as CSSProperties}>{g.to}</h2></div>
        <i className="pw p1" aria-hidden="true" />
        <div className={`float ${no ? 'nope' : ''}`} key={no}><Parcel name={g.to} pull={p} dx={pull.x} dy={pull.y} />
          {at === 'tied' && <button className="tug" style={{ translate: `${pull.x / 3.6}% ${pull.y / 3.72}%` }} aria-label={t('giftPull')} onPointerDown={grab} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop} onClick={() => { if (!pull.y) auto() }} />}
          {at === 'burst' && <div className="bub" aria-hidden="true">{Array.from({ length: 22 }, (_, i) => <i key={i} style={{ '--i': i, left: `${12 + (i * 37) % 76}%`, width: 12 + (i * 13) % 30, animationDelay: `${(i * 53) % 500}ms` } as CSSProperties} />)}</div>}</div>
        <i className="pw p2" aria-hidden="true" /><i className="pw p3" aria-hidden="true" />
        {at !== 'letter' && <div className="hint">{g.locked ? <><p className="big">{t('giftOpensOn')} <b>{when!.toLocaleDateString(s.lang, { day: 'numeric', month: 'long' })}</b></p><p>{days > 1 ? `${t('giftIn')} ${new Intl.NumberFormat(s.lang, { style: 'unit', unit: 'day', unitDisplay: 'long' }).format(days)}` : t('giftSoon')}. {t('giftBy')} {g.from}.</p><button className="btn" onClick={() => calendar(g, t('giftCal'))}><CalendarPlus />{t('giftCalB')}</button></> : at === 'tied' && <p className="big">{t('giftPull')}</p>}</div>}
        {at === 'letter' && <div className="page"><div className="sheet">
          {g.photo && <img className="gphoto" src={g.photo} alt={t('giftPhotoAlt')} />}<p className="hi">{g.to},</p><p className="words">{g.letter || t('giftDefault')}</p><p className="sig"><Pal color={g.color} size={74} /><b>{g.from}</b></p></div>
          {spots.length > 0 && <section className="gmap"><h3>{t(dives.length === 1 ? 'giftDive1' : 'giftDives')}</h3><GiftMap points={spots.map(x => x.at)} label={names.join(', ')} />
            <p className="where">{names.slice(0, 5).join(' · ')}{names.length > 5 ? ' …' : ''}{[...new Set(spots.map(x => x.cc).filter(Boolean))].length > 0 && <small>{[...new Set(spots.map(x => x.cc).filter(Boolean))].map(c => country(c, s.lang)).join(', ')}</small>}</p></section>}
          {cards.length > 0 && <section className="gcards"><h3>{t('giftCardsT')}</h3><p className="note">{t(cards.some(c => c.ok) ? 'giftCardsP' : 'giftCardsRaw')}</p><ul className="cards">{cards.slice(0, 9).map(c => <li key={keyOf(c.sp)}><Face sp={c.sp} n={c.n} raw={!c.ok} /></li>)}</ul>{cards.length > 9 && <p className="note">+{cards.length - 9}</p>}</section>}
          <GiftWhat from={g.from} count={dives.length} />
          <div className="last">{g.own ? <><p>{t('giftOwn')}</p><button className="btn primary" onClick={shut}>{t('close')}</button></> : s.acct ? <button className="btn primary huge2" disabled={busy} onClick={open}><Hand sign="down" size={44} />{t('giftOpen')}</button> : <><GoogleButton job={job} label={t('giftGoogle')} /><p className="note">{t('giftWhy')}</p></>}</div>
        </div>}
      </>}
  </dialog>
}
