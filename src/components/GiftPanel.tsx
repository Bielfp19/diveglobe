import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { Copy, Eye, ImagePlus, Mail, MessageCircle, Printer, Send, X } from 'lucide-react'
import { encode } from 'uqr'
import { useStore, useT } from '../store'
import { gifts, makeGift, type Sent } from '../account'
import { linkOut, rpc } from '../lib/cloud'
import { giftMail } from '../lib/gift'
import { Band, Panel } from './Panel'
import { DoorNote, GoogleButton } from './Account'
import { Pal } from './Friends'
import { Hand } from './Gear'
import { Parcel } from './Present'

const QR = ({ url }: { url: string }) => { const { data, size } = encode(url, { ecc: 'M', border: 2 }); return <svg className="qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label="QR" shapeRendering="crispEdges"><path d={`M0 0H${size}V${size}H0Z`} fill="#fff" /><path d={data.flatMap((r, y) => r.map((on, x) => on ? `M${x} ${y}h1v1h-1z` : '')).join('')} fill="#0b1a20" /></svg> }

/** Tarjeta para imprimir o enseñar: el paquete, para quién es y el QR que lo abre. */
export function GiftCard({ to, from, url, opensAt }: { to: string; from: string; url: string; opensAt?: string }) {
  const s = useStore(), t = useT()
  return <div className="gcard"><div className="gtop"><p>{t('giftFor')}</p><b style={{ '--n': Math.max(5, to.length) } as CSSProperties}>{to}</b><Parcel name={to} /></div>
    <div className="gbot"><QR url={url} /><p><b>{opensAt ? `${t('giftScanOn')} ${new Date(opensAt).toLocaleDateString(s.lang, { day: 'numeric', month: 'long' })}` : t('giftScan')}</b><span>{from}</span></p></div></div>
}

/** La foto del regalo, reducida aquí mismo: unos 1.000 px de lado y menos de 300 KB. */
async function shrink(f: File): Promise<string> {
  const b = await createImageBitmap(f), k = Math.min(1, 1000 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k)
  c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height); b.close()
  for (const q of [.82, .7, .58, .45]) { const u = c.toDataURL('image/jpeg', q); if (u.length < 390000) return u }
  throw new Error('big')
}

export function GiftPanel() {
  const s = useStore(), t = useT(), a = s.acct, [pick, setPick] = useState<string[]>(() => s.giftFor ? [s.giftFor.dive] : []), [more, setMore] = useState(6), [to0] = useState(() => s.giftFor?.to ?? ''), [done, setDone] = useState<Sent | null>(null), [at, setAt] = useState<'' | 'busy' | 'bad'>(''), [copied, setCopied] = useState(false), [sure, setSure] = useState(''), [photo, setPhoto] = useState(''), [mailed, setMailed] = useState(false)
  useEffect(() => { void gifts().catch(() => {}) }, [a?.id])
  // venir del formulario de una inmersión (regalársela a un compañero sin cuenta): esa ya marcada y a la vista
  useEffect(() => { const g = s.giftFor; if (!g) return; s.set({ giftFor: null }); const i = [...s.dives].sort((x, y) => y.date.localeCompare(x.date)).findIndex(d => d.id === g.dive); if (i >= 6) setMore(i + 1) }, [])
  const dives = [...s.dives].sort((x, y) => y.date.localeCompare(x.date)), day = (d: string) => new Date(d.length > 10 ? d : d + 'T12:00').toLocaleDateString(s.lang, { day: 'numeric', month: 'long' }), url = done ? linkOut('gift', done.code) : '', tomorrow = new Date(Date.now() + 864e5).toLocaleDateString('sv')
  if (!a) return <Panel title={t('giftMake')} className="giftp"><Band k={1}><div className="gwrap"><Parcel name="…" /></div><p className="say big">{t('giftP')}</p><DoorNote /><GoogleButton /></Band></Panel>
  const send = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const f = new FormData(e.currentTarget), v = (k: string) => String(f.get(k) ?? '').trim(); setAt('busy')
    try { const r = await makeGift({ to: v('to'), from: v('from'), letter: v('letter'), opensAt: v('day') ? new Date(v('day') + 'T00:00').toISOString() : undefined, dives: pick }); if (photo) await rpc('gift_photo', { id: r.id, photo }); setPhoto(''); setDone(useStore.getState().sent.find(x => x.id === r.id) ?? null); setAt(''); setPick([]); document.querySelector('.giftp .body')?.scrollTo({ top: 0 }) } catch (x) { console.warn('gift', x); setAt('bad') }
  }
  const share = async () => { const text = `${done!.to}: ${t('giftShare')}`; if (navigator.share && matchMedia('(pointer: coarse)').matches) try { await navigator.share({ title: 'DiveGlobe', text, url }); return } catch (e) { if ((e as Error).name === 'AbortError') return } await navigator.clipboard.writeText(url).then(() => setCopied(true), () => {}) }
  const mail = () => { const g = done!, w = { subject: t('mailSubject'), lead: t('mailLead').replace('{from}', g.from), open: t('mailOpen'), foot: t('mailFoot'), when: g.opensAt ? `${t('giftScanOn')} ${new Date(g.opensAt).toLocaleDateString(s.lang, { day: 'numeric', month: 'long' })}` : undefined }; return giftMail(g.to, g.from, url, w) }
  const copyMail = async () => { const m = mail(); try { await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([m.html], { type: 'text/html' }), 'text/plain': new Blob([m.text], { type: 'text/plain' }) })]) } catch { await navigator.clipboard.writeText(m.text).catch(() => {}) } setMailed(true) }
  const pickPhoto = async (f?: File) => { if (!f) return; setAt(''); try { setPhoto(await shrink(f)) } catch { setAt('bad') } }
  const state = (g: Sent) => g.claimedAt ? `${t('giftIs3')} ${day(g.claimedAt)}` : g.openedAt ? `${t('giftIs2')} ${day(g.openedAt)}` : g.opensAt && +new Date(g.opensAt) > Date.now() ? `${t('giftOpensOn')} ${day(g.opensAt)}` : t('giftIs1')
  return <Panel title={t('giftMake')} className="giftp">
    {done ? <Band k={1}><p className="say big">{t('giftDone')}</p><GiftCard to={done.to} from={done.from} url={url} opensAt={done.opensAt} />
      <div className="row"><button className="btn primary" onClick={share}><Send />{t(copied ? 'copied' : 'giftSend')}</button><a className="btn" href={`mailto:?subject=${encodeURIComponent(mail().subject)}&body=${encodeURIComponent(mail().text)}`}><Mail />{t('giftMail')}</a><a className="btn" href={`https://wa.me/?text=${encodeURIComponent(`${done.to}: ${t('giftShare')} 🎁 ${url}`)}`} target="_blank" rel="noreferrer"><MessageCircle />{t('giftWa')}</a><button className="btn" onClick={() => print()}><Printer />{t('giftPrint')}</button><button className="btn" onClick={() => s.set({ errand: { kind: 'gift', code: done.code } })}><Eye />{t('giftTry')}</button></div>
      <div className="mailbox"><button className="btn" onClick={() => void copyMail()}><Copy />{t(mailed ? 'copied' : 'giftMailCopy')}</button><p className="note">{t('giftMailP')}</p></div>
      <button className="link" onClick={() => { setDone(null); setCopied(false) }}>{t('giftAnother')}</button>{createPortal(<div className="printcard"><GiftCard to={done.to} from={done.from} url={url} opensAt={done.opensAt} /></div>, document.body)}</Band>
    : <Band k={1}><p className="say">{t('giftP')}</p>
      <form className="review" onSubmit={send}>
        <label><span>{t('giftName')}</span><input className="field" name="to" defaultValue={to0} required maxLength={60} pattern=".*\S.*" autoComplete="off" /></label>
        <label><span>{t('giftMsg')}</span><textarea className="field" name="letter" rows={5} maxLength={2000} placeholder={t('giftDefault')} /></label>
        <div className="gphoto"><span>{t('giftPhoto')}</span>{photo ? <div className="shot giftshot"><img src={photo} alt="" /><button type="button" className="icon" onClick={() => setPhoto('')} aria-label={t('remove')}><X /></button></div>
          : <label className="btn"><ImagePlus />{t('giftPhotoAdd')}<input type="file" accept="image/*" hidden onChange={e => void pickPhoto(e.target.files?.[0])} /></label>}<p className="note">{t('giftPhotoP')}</p></div>
        <label><span>{t('giftFrom')}</span><input className="field" name="from" required maxLength={60} defaultValue={a.name} /></label>
        {dives.length > 0 && <fieldset><legend>{t('giftTogether')}</legend><p className="note">{t('giftTogetherP')}</p>{dives.slice(0, more).map(d => <label key={d.id} className="check"><input type="checkbox" checked={pick.includes(d.id)} onChange={e => setPick(e.target.checked ? [...pick, d.id] : pick.filter(x => x !== d.id))} /><span><b>{d.name || s.byId.get(d.siteId ?? '')?.name || t('undated')}</b> <small>{new Date(d.date.slice(0, 10) + 'T12:00').toLocaleDateString(s.lang, { dateStyle: 'medium' })}</small></span></label>)}{dives.length > more && <button type="button" className="btn" onClick={() => setMore(more + 20)}>{t('more')}</button>}</fieldset>}
        <label><span>{t('giftDay')}</span><input className="field" type="date" name="day" min={tomorrow} /></label>
        <button className="btn primary" disabled={at === 'busy'}><Hand sign="ok" />{t(at === 'busy' ? 'syncing' : 'giftWrap')}</button>{at === 'bad' && <p className="msg" role="alert">{t('netFail')}</p>}
      </form></Band>}
    {s.sent.length > 0 && <Band k="note"><h3>{t('giftSent')}</h3><ul className="sent">{s.sent.map(g => <li key={g.id}><span><b>{g.to}</b><small>{state(g)}</small></span>{!g.claimedAt && <><button className="btn" onClick={() => { setDone(g); document.querySelector('.giftp .body')?.scrollTo({ top: 0 }) }}>{t('giftSee')}</button><button className="btn danger" onBlur={() => setSure('')} onClick={() => sure === g.id ? void rpc('gift_cancel', { id: g.id }).then(gifts).then(() => done?.id === g.id && setDone(null)).catch(() => setAt('bad')) : setSure(g.id)}>{t(sure === g.id ? 'giftCancelSure' : 'giftCancel')}</button></>}</li>)}</ul></Band>}
  </Panel>
}

/** Avisa a quien lo regaló de que ya está abierto. */
export function GiftNews() {
  const s = useStore(), t = useT(), ref = useRef<HTMLDialogElement>(null), g = s.sent.find(x => x.claimedAt && !x.told), pal = g && s.friends.find(f => f.id === g.claimedBy)
  useEffect(() => { if (g && pal && !ref.current?.open && !document.querySelector('dialog[open]')) ref.current?.showModal() }, [g?.id, pal?.id])
  if (!g || !pal) return null
  const told = () => { s.set({ sent: s.sent.map(x => x.id === g.id ? { ...x, told: true } : x) }); void rpc('gift_told', { id: g.id }).catch(() => {}) }
  return <dialog ref={ref} className="hello" style={{ '--pal': pal.color } as CSSProperties} onClose={told} aria-labelledby="gn"><Pal color={pal.color} size={150} /><h2 id="gn">{pal.name}</h2><p className="say big">{t('giftNews')}</p><p>{t('giftNewsP')}</p>
    <div className="row"><button className="btn primary" autoFocus onClick={() => { ref.current?.close(); s.set({ friendId: pal.id, panel: 'friend', site: null }) }}><Hand sign="ok" />{t('giftNewsB')}</button></div></dialog>
}
