import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Dive } from '../types'
import { placeLine, useStore, useT } from '../store'
import { SpeciesPicker } from './Species'
import { Camera, Link2, X } from 'lucide-react'
import { linksOn } from '../lib/remote'
import { SignInFirst, useGate } from './Account'
import { buddyJoin, buddySplit } from '../lib/logbook'
import { norm } from '../lib/geo'
import { AdvancedInputs, readAdvanced } from './DiveAdvanced'
import { withAdvanced } from '../lib/advanced'
import { MediaGrid } from './MediaBits'

const today = () => { const d = new Date(), p = (n: number) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` }

export function DiveForm({ initial, onClose }: { initial: Partial<Dive>; onClose: () => void }) {
  const t = useT(), s = useStore(), ref = useRef<HTMLDialogElement>(null), gate = useGate()
  const [name, setName] = useState(initial.name ?? ''), [site, setSite] = useState({ siteId: initial.siteId, lat: initial.lat, lon: initial.lon })
  const [typed, setTyped] = useState(false), [sure, setSure] = useState(false), [seen, setSeen] = useState(initial.species ?? []), [files, setFiles] = useState<File[]>([]), [link, setLink] = useState('')
  // tus amigos, una vez cada nombre: se marcan con un toque y lo demás se escribe a mano
  const pals = s.friends.filter((f, i, all) => all.findIndex(x => x.name === f.name) === i)
  const [split] = useState(() => buddySplit(initial.buddy, pals.map(p => p.name))), [picked, setPicked] = useState(split.picked), [other, setOther] = useState(split.other), [palQ, setPalQ] = useState(''), [giveIt, setGiveIt] = useState(false)
  useEffect(() => { ref.current?.showModal() }, [])
  // una inmersión nueva sin cuenta se perdería: primero, entrar (las que ya hay se pueden seguir editando)
  if (gate && !initial.id) return <SignInFirst onClose={onClose} />
  const newcomer = other.split(/[,;\n]| i | y | and /).map(x => x.trim()).filter(Boolean)[0] ?? ''
  const hints = !site.siteId && (typed || (initial.id && !initial.siteId)) ? s.search(name, 5) : []

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget), v = (k: string) => String(f.get(k) ?? '').trim(), n = (k: string) => v(k) === '' ? undefined : Number(v(k).replace(',', '.'))
    const weight = n('weight'), extra = { ...initial.extra }
    if (weight !== undefined && weight >= 0 && weight <= 40) extra.weight = Math.round(weight * 10) / 10
    else delete extra.weight
    const id = initial.id ?? crypto.randomUUID()
    void s.saveDives([{
      ...(initial.profile ? { profile: initial.profile } : {}), ...(initial.shift ? { shift: initial.shift } : {}), id, source: initial.source ?? 'manual', date: v('date') + (v('time') ? 'T' + v('time') : ''), name: name.trim(), ...site,
      maxDepth: n('depth'), duration: n('min'), temp: n('temp'), extra: withAdvanced(extra, readAdvanced(f)), buddy: buddyJoin(picked, other), notes: v('notes') || undefined, species: seen,
    }])
    s.set({ ok: Date.now() }); onClose()
    // un compañero sin DiveGlobe: con la inmersión ya guardada, se abre el regalo para él con ella marcada
    if (giveIt && newcomer) s.set({ giftFor: { to: newcomer, dive: id }, panel: 'gift', site: null })
    // las fotos se revisan con la inmersión ya guardada, que es a la que van
    if (files.length || link.trim()) s.set({ incoming: { files, urls: link.trim() ? [link.trim()] : [], diveId: id, siteId: site.siteId } })
  }
  return <dialog ref={ref} className="modal slate dive-form" onClose={onClose} aria-label={t('editDive')}><form onSubmit={submit}>
    <i className="cord" aria-hidden="true" />
    <header className="mh wide"><h2>{t('editDive')}</h2><button type="button" className="icon" onClick={onClose} aria-label={t('close')}><X /></button></header>
    <label className="wide">{t('place')}<input className="field" value={name} required autoComplete="off"
      onChange={e => { setName(e.target.value); setTyped(true); if (site.siteId) setSite({ siteId: undefined, lat: undefined, lon: undefined }) }} /></label>
    {hints.length > 0 && <div className="hints wide">{hints.map(h => <button type="button" key={h.id} onClick={() => { setName(h.name); setSite({ siteId: h.id, lat: h.lat, lon: h.lon }) }}><i className={`dot ${h.tier}`} />{h.name}<small>{placeLine(h, s.lang)}</small></button>)}</div>}
    <label className="half">{t('date')}<input className="field" type="date" name="date" required max={today()} defaultValue={initial.date?.slice(0, 10) ?? today()} /></label>
    <label className="half">{t('time')}<input className="field" type="time" name="time" defaultValue={initial.date?.slice(11, 16)} /></label>
    <label className="num">{t('depthM')}<input className="field" type="number" placeholder="–" name="depth" min="0" max="350" step="0.1" inputMode="decimal" defaultValue={initial.maxDepth} /></label>
    <label className="num">{t('minutes')}<input className="field" type="number" placeholder="–" name="min" min="0" max="1000" inputMode="numeric" defaultValue={initial.duration} /></label>
    <label className="num">{t('tempC')}<input className="field" type="number" placeholder="–" name="temp" min="-3" max="42" step="0.1" inputMode="decimal" defaultValue={initial.temp} /></label>
    <label className="num">{t('weightKg')}<input className="field" type="number" placeholder="–" name="weight" min="0" max="40" step="0.1" inputMode="decimal" defaultValue={initial.extra?.weight} /></label>
    <AdvancedInputs value={initial.extra?.adv} />
    <fieldset className="wide pals-in"><legend>{t('buddy')}</legend>
      {pals.length > 8 && <input className="field palq" type="search" value={palQ} onChange={e => setPalQ(e.target.value)} placeholder={t('palFind')} aria-label={t('palFind')} />}
      {pals.length > 0 ? <div className="pills" role="group" aria-label={t('buddy')}>{pals.filter(p => !palQ.trim() || picked.includes(p.name) || norm(p.name).includes(norm(palQ))).map(p => <button type="button" key={p.id} aria-pressed={picked.includes(p.name)} onClick={() => setPicked(picked.includes(p.name) ? picked.filter(x => x !== p.name) : [...picked, p.name])}><i className="dot" style={{ background: p.color }} />{p.name}</button>)}</div>
        : <small>{t('buddyNone')}</small>}
      <input className="field" value={other} onChange={e => setOther(e.target.value)} placeholder={t('buddyOther')} aria-label={t('buddyOther')} maxLength={200} />
      {newcomer && s.acct && <label className="check givebuddy"><input type="checkbox" checked={giveIt} onChange={e => setGiveIt(e.target.checked)} /><span><b>{t('giveBuddy').replace('{name}', newcomer)}</b><small>{t('giveBuddyP')}</small></span></label>}</fieldset>
    <SpeciesPicker value={seen} onChange={setSeen} site={site.siteId ? s.byId.get(site.siteId) : undefined} />
    <fieldset className="wide media-in"><legend>{t('diveMedia')}</legend>
      {initial.id && <MediaGrid items={s.media.filter(m => m.diveId === initial.id)} />}
      {linksOn && s.acct ? <><label className="lnk"><Link2 aria-hidden="true" /><input className="field" type="url" inputMode="url" value={link} onChange={e => setLink(e.target.value)} placeholder="https://gopro.com/v/…" aria-label={t('linkAsk')} /></label><small><em className="rec">{t('recT')}</em> {t('linkBest')}</small></>
        : <small><Link2 size={15} aria-hidden="true" /> {t(linksOn ? 'linkOut' : 'linkNoServer')}</small>}
      <label className="btn"><Camera />{files.length ? `${files.length} ${t('filesN')}` : t('fromDevice')}<input className="sr" type="file" multiple accept="image/*,video/*,.lrv,.360,.heic" onChange={e => { const added = [...e.target.files ?? []]; setFiles(old => [...old, ...added]); e.target.value = '' }} /></label>
      {linksOn && s.acct && <small>{t('deviceOnly')}</small>}
      <small>{t('diveMediaHint')}</small></fieldset>
    <label className="wide">{t('notes')}<textarea className="field" name="notes" rows={3} defaultValue={initial.notes} /></label>
    <div className="row wide stick">
      <button className="btn primary">{t('save')}</button><button type="button" className="btn" onClick={onClose}>{t('cancel')}</button>
      {initial.id && <button type="button" className="btn danger" onClick={() => { if (!sure) return setSure(true); void s.removeDive(initial.id!); onClose() }}>{t(sure ? 'removeSure' : 'remove')}</button>}
    </div>
  </form></dialog>
}
