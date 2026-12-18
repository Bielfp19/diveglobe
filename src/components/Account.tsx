import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { ChevronRight, CloudOff, Gift as GiftIcon, HardDrive, ImagePlus, RefreshCw, X } from 'lucide-react'
import { useStore, useT } from '../store'
import { accept, doors, forget, login, logout, savePhoto, saveProfile, startGuide, sync, waitlist, type Hello } from '../account'
import { pendingGift, rpc, type Errand, type Space } from '../lib/cloud'
import { showSpace } from '../lib/space'
import type { Full, Profile } from '../lib/sync'
import { COLORS } from '../lib/friends'
import { Band, Panel, useCalm } from './Panel'
import { Hand } from './Gear'
import { Face, Pal } from './Friends'
import { shrinkAvatar } from '../lib/avatar'
import { FeedbackButton } from './Feedback'

/** Sin el amarillo: en el globo es siempre lo tuyo, y los amigos te ven con tu color. */
export const MASKS = ['#ff9ac1', '#b8f06a', '#4fd8ff', '#c9a8ff', '#ffb066', '#ff5126', '#3b7bff', '#ffffff']
const G = () => <svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M45.100 24.500c0-1.600-.1-2.800-.4-4.100H24v7.700h12.100c-.2 1.900-1.600 4.800-4.500 6.700l6.900 5.300c4.200-3.800 6.600-9.500 6.600-15.600z" /><path fill="#34A853" d="M24 46c5.900 0 10.900-2 14.500-5.300l-6.900-5.300c-1.900 1.300-4.400 2.200-7.600 2.200-5.800 0-10.700-3.800-12.500-9.100l-7.100 5.500C8 41.100 15.400 46 24 46z" /><path fill="#FBBC05" d="M11.500 28.500c-.5-1.400-.7-2.900-.7-4.500s.3-3.100.7-4.500l-7.100-5.500C2.900 17 2 20.400 2 24s.9 7 2.400 10z" /><path fill="#EA4335" d="M24 10.400c4.100 0 6.900 1.800 8.500 3.300l6.200-6C34.900 4.200 29.900 2 24 2 15.400 2 8 6.900 4.400 14l7.100 5.500C13.300 14.200 18.200 10.400 24 10.400z" /></svg>

/** Entrar con Google. Si hay un regalo o una amistad a medias, se retoma a la vuelta. */
export function GoogleButton({ job, label }: { job?: Errand; label?: string }) {
  const t = useT(), [at, setAt] = useState<'' | 'busy' | 'bad'>('')
  return <div className="gbox"><button className="btn google" disabled={at === 'busy'} onClick={() => { setAt('busy'); login(job).catch(() => setAt('bad')) }}><G />{label ?? t('withGoogle')}</button>{at === 'bad' && <p className="msg" role="alert">{t('netFail')}</p>}</div>
}

/** Con la puerta cerrada, antes de ir a Google: sin regalo, de momento, solo la lista de espera. */
export function DoorNote() { const s = useStore(), t = useT(); useEffect(doors, []); return s.doors === false && !pendingGift() && !s.errand ? <p className="note doors">{t('doorsNote')}</p> : null }

/** Quien llega sin regalo con la puerta cerrada: la lista de espera, o salir. */
export function Closed() {
  const s = useStore(), t = useT(), ref = useRef<HTMLDialogElement>(null), [at, setAt] = useState<'' | 'busy' | 'done'>('')
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal() }, [])
  const go = async (join: boolean) => { setAt('busy'); await waitlist(join).catch(() => {}); if (join) setAt('done'); else ref.current?.close() }
  return <dialog ref={ref} className="hello" onClose={() => { if (at === '') void waitlist(false).catch(() => {}); s.set({ shut: null }) }} aria-labelledby="sh">
    <Hand sign={at === 'done' ? 'ok' : 'up'} size={110} /><h2 id="sh">{t(at === 'done' ? 'shutDone' : 'shutT')}</h2>
    {at === 'done' ? <><p className="say big">{t('shutDoneP')}</p><button className="btn primary" autoFocus onClick={() => ref.current?.close()}>{t('close')}</button></>
      : <><p className="say big">{t('shutP')}</p><p>{t('shutP2')}</p><div className="row"><button className="btn primary" autoFocus disabled={at === 'busy'} onClick={() => void go(true)}><Hand sign="ok" />{t('shutJoin')}</button><button className="btn" disabled={at === 'busy'} onClick={() => void go(false)}>{t('shutNo')}</button></div></>}
  </dialog>
}

const useAgo = () => { const s = useStore(), t = useT(), [, tick] = useState(0); useEffect(() => { const h = setInterval(() => tick(x => x + 1), 30000); return () => clearInterval(h) }, []); const m = Math.round((Date.now() - s.syncedAt) / 6e4); return s.net === 'busy' ? t('syncing') : s.net === 'offline' ? t('syncOff') : s.net === 'fail' ? t('syncBad') : !s.syncedAt || m < 1 ? t('syncNow') : t('syncAt') + ' ' + new Intl.RelativeTimeFormat(s.lang, { numeric: 'auto' }).format(m < 60 ? -m : -Math.round(m / 60), m < 60 ? 'minute' : 'hour') }

/** Con servidor y sin cuenta, no se apunta nada nuevo: se quedaría en este navegador y se perdería al cambiar de aparato. */
export const useGate = () => useStore(s => s.net !== 'off' && !s.acct)

/** Franja del diario: entrar, o quién eres y si está todo guardado. */
export function AccountBand() {
  const s = useStore(), t = useT(), ago = useAgo(); if (s.net === 'off') return null
  return s.acct ? <Band k="mine" className="meband"><button className="go me" onClick={() => s.open('account')}><Face color={s.acct.color} photo={s.acct.photo} size={60} /><span><b>{s.acct.name}</b><small>{s.net === 'offline' && <CloudOff size={15} />} {ago}</small></span><ChevronRight strokeWidth={3} /></button></Band>
    : <Band k="mine" className="inband"><h3>{t('acctT')}</h3><p className="say">{t('acctP')}</p><p>{t('inFirstP')}</p>{s.dives.length > 0 && <p><b>{t('inFirstHave')}</b></p>}<DoorNote /><GoogleButton /></Band>
}

/** Lo que sale al intentar apuntar algo sin cuenta: por qué hace falta entrar, y el botón. */
export function SignInFirst({ onClose }: { onClose: () => void }) {
  const t = useT(), have = useStore(s => s.dives.length > 0), ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal() }, [])
  return <dialog ref={ref} className="hello" onClose={onClose} aria-labelledby="inf">
    <Hand sign="up" size={110} /><h2 id="inf">{t('inFirstT')}</h2><p className="say big">{t('acctP')}</p><p>{t('inFirstP')}</p>{have && <p><b>{t('inFirstHave')}</b></p>}
    <DoorNote /><GoogleButton /><button className="link" onClick={() => ref.current?.close()}>{t('later')}</button>
  </dialog>
}

export function MaskPicker({ value, onPick }: { value: string; onPick: (c: string) => void }) {
  const t = useT()
  return <div className="masks" role="radiogroup" aria-label={t('maskT')}>{MASKS.map((c, i) => <button key={c} type="button" role="radio" aria-checked={value === c} aria-label={`${t('maskT')} ${i + 1}`} onClick={() => onPick(c)}><Pal color={c} size={62} /></button>)}</div>
}

export function AccountPanel() {
  const s = useStore(), t = useT(), a = s.acct, ago = useAgo(), [name, setName] = useState(a?.name ?? ''), [sure, setSure] = useState(0), [bad, setBad] = useState(false), [busy, setBusy] = useState(false)
  if (!a) return <Panel title={t('acct')} className="account"><Band k={1}><p className="say">{t('acctP')}</p><DoorNote /><GoogleButton /></Band><Band k={4}><FeedbackButton /></Band></Panel>
  const save = (p: Parameters<typeof saveProfile>[0]) => { setBad(false); saveProfile(p).catch(() => setBad(true)) }, rename = (e?: FormEvent) => { e?.preventDefault(); const n = name.trim(); if (n && n !== a.name) save({ name: n }) }
  const run = async (f: () => Promise<void>) => { setBusy(true); setBad(false); try { await f() } catch { setBad(true); setBusy(false) } }
  const photo = async (file?: File) => { if (!file) return; await run(async () => { const data = await shrinkAvatar(file); await savePhoto(data); setBusy(false) }) }
  return <Panel title={a.name} className="account" sub={<p className="lead2">{a.email}</p>}>
    <Band k={1}><div className="vs"><Face color={a.color} photo={a.photo} size={110} /><div className="col2"><p className="say">{ago}</p><button className="btn" disabled={s.net === 'busy'} onClick={() => void sync()}><RefreshCw className={s.net === 'busy' ? 'spin' : ''} />{t('syncDo')}</button></div></div>{bad && <p className="msg" role="alert">{t('netFail')}</p>}</Band>
    <Band k="note" className="avatar-edit"><h3>{t('avatarT')}</h3><div className="row"><Face color={a.color} photo={a.photo} size={72} /><label className="btn"><ImagePlus />{t(a.photo ? 'avatarChange' : 'avatarAdd')}<input type="file" accept="image/*" hidden disabled={busy} onChange={e => { void photo(e.target.files?.[0]); e.currentTarget.value = '' }} /></label>{a.photo && <button className="btn" disabled={busy} onClick={() => void run(async () => { await savePhoto(''); setBusy(false) })}><X />{t('avatarRemove')}</button>}</div>{bad && <p className="msg" role="alert">{t('netFail')}</p>}</Band>
    {s.space && showSpace(s.space) && <SpaceBand sp={s.space} />}
    <Band k="note"><h3>{t('maskT')}</h3><MaskPicker value={a.color} onPick={color => save({ color })} />
      <form className="review" onSubmit={rename}><label><span>{t('yourName')}</span><input className="field" value={name} onChange={e => setName(e.target.value)} onBlur={() => rename()} required maxLength={40} autoComplete="given-name" /></label></form></Band>
    <Band k={2}><div className="row"><button className="btn primary" onClick={() => s.open('gift')}><GiftIcon />{t('giftMake')}</button><button className="btn" onClick={() => startGuide('', [])}>{t('guideAgain')}</button></div></Band>
    <Band k={4}><h3>{t('whoSees')}</h3><p>{t('whoSeesP')}</p>
      <label className="check"><input type="checkbox" checked={a.findable !== false} onChange={e => { const on = e.target.checked; setBad(false); s.set({ acct: { ...a, findable: on } }); rpc<Profile>('profile_findable', { findable: on }).then(p => s.set({ acct: { ...useStore.getState().acct!, ...p } }), () => { setBad(true); s.set({ acct: { ...useStore.getState().acct!, findable: !on } }) }) }} /><span><b>{t('findMe')}</b> {t('findMeP')}</span></label>
      <p>{t('privacyC')}</p><FeedbackButton /></Band>
    <Band k={5}><div className="row"><button className="btn" disabled={busy} onClick={() => void run(logout)}>{t('signOut')}</button><button className="btn danger" disabled={busy} onBlur={() => setSure(0)} onClick={() => sure ? void run(forget) : setSure(1)}>{t(sure ? 'forgetSure' : 'forget')}</button></div>{sure > 0 && <p role="alert">{t('forgetP')}</p>}</Band>
  </Panel>
}

const mb = (b: number) => Math.round(b / 1e6)
/** El espacio en la nube como una botella: lo gastado, y al fondo la reserva para las fotos. */
function SpaceBand({ sp }: { sp: Space & { full: Full } }) {
  const t = useT(), used = Math.min(100, sp.used / sp.quota * 100), res = (sp.quota - sp.clips) / sp.quota * 100
  return <Band k={3}><h3>{t('space')}</h3>
    <div className="tank" role="meter" aria-label={t('space')} aria-valuemin={0} aria-valuemax={mb(sp.quota)} aria-valuenow={mb(sp.used)} aria-valuetext={`${mb(sp.used)} MB ${t('spaceOf')} ${mb(sp.quota)} MB`} style={{ '--used': `${used}%`, '--res': `${res}%` } as CSSProperties}><i /></div>
    <p className="say"><b>{mb(sp.used)} MB</b> {t('spaceOf')} {mb(sp.quota)} MB</p>
    {sp.full ? <p className="msg" role="alert">{t(sp.full === 'all' ? 'fullAll' : 'fullClips')}</p> : <p>{t('spaceNote')}</p>}
  </Band>
}

const told = () => { try { return localStorage.getItem('spaceTold') } catch { return null } }
/** Una sola vez por cada paso (ya no caben vídeos; ya no cabe nada): qué pasa y qué hacer. */
export function SpaceNews() {
  const s = useStore(), t = useT(), ref = useRef<HTMLDialogElement>(null), [shown, setShown] = useState<Full>(null), now = s.space?.full ?? null
  const busy = !!s.duel || !!s.guide || !!s.errand || s.invite !== null || s.status !== 'ready' || !!s.card || s.fresh.length > 0
  const due = !!now && told() !== now && !(now === 'clips' && told() === 'all'), calm = useCalm()
  useEffect(() => { if (due && !busy && !ref.current?.open && !document.querySelector('dialog[open]')) { setShown(now); ref.current?.showModal() } }, [due, busy, calm])
  // una vez abierto se queda hasta que lo cierren, aunque la nube cambie entretanto
  const full = shown ?? now; if (!due && !shown) return null
  const ok = () => { try { localStorage.setItem('spaceTold', full!) } catch { /* modo privado */ } setShown(null) }
  return <dialog ref={ref} className="hello spacenews" onClose={ok} aria-labelledby="sn">
    <HardDrive className="big" aria-hidden="true" /><h2 id="sn">{t('fullT')}</h2><p className="say big">{t(full === 'all' ? 'fullAll' : 'fullClips')}</p>
    <div className="row"><button className="btn primary" autoFocus onClick={() => ref.current?.close()}>{t('gotIt')}</button><button className="btn" onClick={() => { ref.current?.close(); s.open('account') }}>{t('space')}</button></div>
  </dialog>
}

/** Alguien con cuenta te invita. */
export function HelloLive({ job }: { job: Errand }) {
  const s = useStore(), t = useT(), ref = useRef<HTMLDialogElement>(null), [d, setD] = useState<Hello | null | undefined>(), [bad, setBad] = useState(false), [busy, setBusy] = useState(false)
  useEffect(() => { if (!ref.current?.open) { ref.current?.showModal(); ref.current?.focus() } let ok = true; rpc<Hello | null>('invite_peek', { code: job.code }).then(x => ok && setD(x), () => ok && setBad(true)); return () => { ok = false } }, [job.code, s.acct?.id])
  const shut = () => ref.current?.close(), take = async () => { setBusy(true); try { await accept(job.code) } catch { setBad(true); setBusy(false) } }, color = d?.color ?? COLORS[0]
  return <dialog ref={ref} tabIndex={-1} className="hello" style={{ '--pal': color } as CSSProperties} onClose={() => s.set({ errand: null })} aria-labelledby="hl">
    {job.wait || (d === undefined && !bad) ? <><Hand sign="ok" size={110} /><p id="hl" className="say big" role="status">{t('loading')}</p></>
      : bad ? <><Hand sign="up" size={110} /><p id="hl" className="say big">{t('netFail')}</p><button className="btn primary" onClick={shut}>{t('close')}</button></>
      : !d || d.self || d.friend ? <><Hand sign={d ? 'ok' : 'down'} size={110} /><p id="hl" className="say big">{t(!d ? 'helloGone' : d.self ? 'inSelf' : 'helloAlready')}</p><button className="btn primary" onClick={shut}>{t('close')}</button></>
      : <><Face color={color} photo={d.photo} size={150} /><h2 id="hl">{d.name}</h2><p className="say big">{t('helloT')}</p><p>{t('helloP')}</p>
        {s.acct ? <div className="row"><button className="btn primary" autoFocus disabled={busy} onClick={take}><Hand sign="ok" />{t('helloYes')}</button><button className="btn" onClick={shut}>{t('later')}</button></div> : <><GoogleButton job={job} /><button className="link" onClick={shut}>{t('later')}</button></>}</>}
  </dialog>
}
