import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { useStore, useT, visible } from '../store'
import { guideTo, saveProfile } from '../account'
import { faunaFor, type Species } from '../lib/data'
import { keyOf } from '../lib/cards'
import { trackOf } from '../lib/replay'
import { Face } from './Card'
import { MaskPicker } from './Account'
import { Pal } from './Friends'
import { Hand } from './Gear'
import { MediaButton } from './MediaBits'
import { useSpecies } from './Species'
import type { Dive } from '../types'

const STEPS = ['mask', 'seen', 'pack', 'reef', 'relive', 'pal', 'yours'] as const
type Step = typeof STEPS[number]

/** La guía no explica: hace hacer. Cada paso es una cosa real de la web, con lo que quien regala ya ha puesto. */
export function Guide() {
  const s = useStore(), t = useT(), g = s.guide!, giver = s.friends.find(f => f.id === g.by), from = g.from
  const dive = g.dives.map(i => s.dives.find(d => d.id === i)).find(Boolean) ?? s.dives.find(d => d.siteId), can: Record<Step, boolean> = { mask: !!s.acct, seen: !!dive, pack: true, reef: s.dives.some(d => d.species.length), relive: !!dive && !!trackOf(dive), pal: !!giver, yours: true }
  const step = STEPS[g.step], next = () => { let k = g.step + 1; while (k < STEPS.length && !can[STEPS[k]]) k++; k < STEPS.length ? guideTo({ step: k }) : guideTo(null) }
  useEffect(() => { if (!step) guideTo(null); else if (!can[step]) next() }, [g.step])
  if (!step || !can[step]) return null
  const p = { next, from, dive }
  return step === 'mask' ? <Mask key="m" {...p} /> : step === 'seen' ? <Seen key="s" {...p} /> : step === 'yours' ? <Yours key="y" {...p} /> : <Coach key={step} step={step} {...p} color={giver?.color} pal={giver?.id} />
}
interface P { next: () => void; from: string; dive?: Dive }

function Full({ className, children, label }: { className: string; children: ReactNode; label: string }) {
  const ref = useRef<HTMLDialogElement>(null), t = useT()
  useEffect(() => { if (!ref.current?.open) { ref.current?.showModal(); ref.current?.focus() } }, [])
  return <dialog ref={ref} tabIndex={-1} className={`stepd ${className}`} aria-labelledby={label} onCancel={e => { e.preventDefault(); guideTo(null) }}><button className="icon out" onClick={() => guideTo(null)} aria-label={t('guideOut')}><X /></button>{children}</dialog>
}

function Mask({ next }: P) {
  const s = useStore(), t = useT(), a = s.acct!, [color, setColor] = useState(a.color), [name, setName] = useState(a.name), [on, setOn] = useState(false)
  const wear = () => { void saveProfile({ name: name.trim() || a.name, color }).catch(() => {}); if (matchMedia('(prefers-reduced-motion: reduce)').matches) return next(); setOn(true); setTimeout(next, 950) }
  return <Full className={`suit ${on ? 'on' : ''}`} label="gm"><h2 id="gm">{t('gHello')}, {name.trim() || a.name}</h2><p className="say">{t('gMask')}</p><div className="try"><Pal color={color} size={230} /></div><MaskPicker value={color} onPick={setColor} />
    <label className="nm2"><span>{t('gName')}</span><input className="field" value={name} maxLength={40} onChange={e => setName(e.target.value)} autoComplete="given-name" /></label><button className="btn primary huge2" onClick={wear}><Hand sign="ok" size={42} />{t('gWear')}</button></Full>
}

/** «Aquí bajasteis juntos. ¿Qué viste?» Primero lo que apuntó quien regala; luego, lo habitual de la zona. */
function Seen({ next, from, dive: d }: P) {
  const s = useStore(), t = useT(), { ready, find } = useSpecies(), site = d!.siteId ? s.byId.get(d!.siteId) : undefined, [area, setArea] = useState<Species[]>([]), [got, setGot] = useState<Set<string>>(new Set(d!.species)), [busy, setBusy] = useState(false)
  useEffect(() => { if (d!.lat !== undefined) s.go(d!.lat, d!.lon!, 11.5, 40); else if (site) s.go(site.lat, site.lon, 11.5, 40); if (!site) return; const c = new AbortController(); faunaFor(site, s.lang, c.signal).then(f => setArea(f.list.slice(0, 12).map(x => x.sp))).catch(() => {}); return () => c.abort() }, [d!.id])
  const theirs = s.friends.flatMap(f => f.live ? f.dives : []).filter(x => x.date.slice(0, 10) === d!.date.slice(0, 10) && (x.siteId === d!.siteId || x.name === d!.name)).flatMap(x => x.species)
  const list = useMemo(() => { if (!ready) return []; const m = new Map<string, Species>(); for (const x of [...theirs.map(find), ...area]) if (!m.has(keyOf(x))) m.set(keyOf(x), x); return [...m.values()].slice(0, 9) }, [ready, area, theirs.join()])
  const flip = (n: string) => setGot(x => { const y = new Set(x); y.delete(n) || y.add(n); return y }), save = async () => { setBusy(true); await s.saveDives([{ ...d!, species: [...got] }]); next() }
  return <Full className="seen" label="gs"><h2 id="gs">{site?.name ?? d!.name}</h2><p className="say">{new Date(d!.date.slice(0, 10) + 'T12:00').toLocaleDateString(s.lang, { dateStyle: 'long' })}{from && <>, {t('gWith')} {from}</>}. <b>{t('gSeen')}</b></p>
    {list.length ? <ul className="cards pickc">{list.map((x, i) => <li key={keyOf(x)} className="deal" style={{ animationDelay: `${i * 70}ms` }}><button className="cbtn" aria-pressed={got.has(x.sci)} onClick={() => flip(x.sci)}><Face sp={x} plain />{got.has(x.sci) && <Hand sign="ok" size={72} />}</button></li>)}</ul> : <p role="status">{t('loading')}</p>}
    <div className="row"><button className="btn primary huge2" disabled={busy || !got.size} onClick={save}><Hand sign="ok" size={42} />{t('gSeenB')}</button><button className="btn" onClick={next}>{t('gSkip')}</button></div></Full>
}

/** Quien te lo regala te acompaña arriba de la pantalla mientras tocas la web de verdad. */
function Coach({ step, next, from, dive, color, pal }: P & { step: Step; color?: string; pal?: string }) {
  const s = useStore(), t = useT(), [done, setDone] = useState(false), was = useRef(false)
  const busy = !!(s.reef || s.replay)
  useEffect(() => {
    if (step === 'pack') {
      // el sobre de la inmersión regalada: los que acaba de marcar ya salen sellados. Sin inmersión, un buen punto y su «¿Vas a bucear aquí?»
      const home = dive?.siteId ? s.byId.get(dive.siteId) : undefined, good = visible(s.sites, s.filters, new Set()).filter(x => x.tier === 'dive' && x.depth && x.wiki), site = home ?? good[Math.floor(Math.random() * good.length)]
      if (dive && home) s.openDive(dive.id); else if (site) { s.select(site); setDone(true) }
      const ok = () => setDone(true); addEventListener('dg-pack', ok); const look = setInterval(() => { const e = document.querySelector('.quest .sealed, .gohere'); if (e) { clearInterval(look); setTimeout(() => e.scrollIntoView({ block: 'center', behavior: 'smooth' }), 900) } else if (document.querySelector('.quest li')) { clearInterval(look); setDone(true); document.querySelector('.quest')!.scrollIntoView({ block: 'start', behavior: 'smooth' }) } }, 300)
      return () => { removeEventListener('dg-pack', ok); clearInterval(look) }
    }
    if (step === 'pal' && pal) s.set({ friendId: pal, panel: 'friend', site: null }); else s.open(null)
  }, [step])
  useEffect(() => { if (was.current && !busy) next(); was.current = busy }, [busy])
  const go = () => { if (step === 'reef') s.set({ reef: { title: t('myReef'), dives: s.dives } }); else if (step === 'relive') s.set({ replay: dive!.id }); else next() }
  const text = step === 'pack' ? t(done ? 'gPack2' : 'gPack') : step === 'reef' ? t('gReef') : step === 'relive' ? t('gRelive') : t('gPal')
  return <aside className={`coach at-${step}`} role="status">{from ? <Pal color={color ?? '#ffd426'} size={74} /> : <Hand sign="ok" size={66} />}<div><p>{from && <b>{from}</b>} {text}</p>
    <div className="row"><button className={`btn ${step !== 'pack' || done ? 'primary' : ''}`} onClick={go}>{step === 'reef' ? t('reefIn') : step === 'relive' ? t('reliveOne') : t('gNext')}</button><button className="link" onClick={() => guideTo(null)}>{t('guideOut')}</button></div></div></aside>
}

function Yours({ from }: P) {
  const s = useStore(), t = useT()
  useEffect(() => { if (s.incoming) guideTo(null) }, [s.incoming])
  const end = (go?: () => void) => { guideTo(null); s.open(null); go?.() }
  return <Full className="yours" label="gy"><Hand sign="ok" size={150} /><h2 id="gy">{t('gEnd')}</h2><p className="say">{t('gEndP')}</p>
    <div className="opts"><button className="btn primary" onClick={() => end(() => { s.open('log'); setTimeout(() => { const d = document.querySelector<HTMLDetailsElement>('.tools details'); if (d) { d.open = true; d.scrollIntoView({ behavior: 'smooth' }) } }, 500) })}>{t('gImport')}</button><MediaButton /><button className="btn" onClick={() => end(() => s.open('friends'))}>{t('invite')}</button><button className="btn" onClick={() => end()}>{t('gLater')}</button></div>{from && <p className="note">{t('gThanks')} {from}.</p>}</Full>
}
