import { useEffect, useRef, useState } from 'react'
import { Clock, MapPinPlus, Search, X } from 'lucide-react'
import { country, useStore, useT } from '../store'
import { km } from '../lib/geo'
import { choose, finished, guessZone, missing, type Draft } from '../lib/importing'
import { askSite } from '../lib/wanted'
import { askLater } from '../account'
import type { Site } from '../types'

/**
 * Antes de que nada entre en el diario: lo que llega (de archivos o de una grabación), cada inmersión con su punto.
 * Las que ya estaban salen señaladas y sin marcar; las marcadas no se guardan hasta que todas tienen punto
 * (o se dejan sin él a propósito).
 */
export function ImportReview({ list: first, from, warn = [], onClose }: { list: Draft[]; from: 'file' | 'screen'; warn?: string[]; onClose: (saved: number) => void }) {
  const s = useStore(), t = useT(), ref = useRef<HTMLDialogElement>(null), [list, setList] = useState(first), [q, setQ] = useState<{ i: number; text: string } | null>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  const on = list.filter(x => x.on).length, dups = list.filter(x => x.dup).length, clock = list.filter(x => x.on && x.d.deviceTime).length, left = missing(list)
  const day = (d: string) => new Date(d.slice(0, 10) + 'T12:00').toLocaleDateString(s.lang, { day: 'numeric', month: 'short', year: 'numeric' })
  const what = (x: Draft) => [x.d.maxDepth !== undefined && `${x.d.maxDepth.toLocaleString(s.lang)} m`, x.d.duration && `${Math.round(x.d.duration)} min`, x.d.date.length > 10 && x.d.date.slice(11, 16)].filter(Boolean).join(', ')
  const label = (x: Draft, c: Site) => [c.name, x.d.lat !== undefined && x.d.lon !== undefined ? `${km(x.d.lat, x.d.lon, c.lat, c.lon).toLocaleString(s.lang, { maximumFractionDigits: 1 })} km` : country(c.cc, s.lang)].filter(Boolean).join(', ')
  const save = async () => { const l = finished(list, s.byId); if (l.length) await s.saveDives(l); onClose(l.length) }
  const found = q && q.text.trim().length > 1 ? s.search(q.text, 6) : []
  const [lost, setLost] = useState<number | null>(null)
  // no está: se apunta como punto propio donde se supone que está, y (con cuenta) se pide que se añada
  const want = async (i: number, text: string) => {
    const x = list[i], name = (text.trim() || x.d.name).slice(0, 120), z = guessZone(list, i, s)
    if (!z || name.length < 2) { setLost(i); return }
    const site: Site = { id: 'u' + crypto.randomUUID(), name, lat: +z.lat.toFixed(5), lon: +z.lon.toFixed(5), tier: 'custom', type: null, cc: x.cc ?? '', depth: null, diff: 0, src: 'custom', alt: [], also: [], approx: true }
    await s.addSite(site); setList(l => l.map((y, j) => j === i ? { ...y, pick: site.id, c: [site, ...y.c], asked: { how: z.how, r: z.r } } : y)); setQ(null); setLost(null)
    if (s.acct) { s.set({ wanted: { ...useStore.getState().wanted, [site.id]: { siteId: site.id, name, status: 'pending' } } }); void askSite(site, x.cc ?? '', z.how, askLater) }
  }
  const zone = (x: Draft) => x.asked && (x.asked.how === 'trip' ? t('wantTrip') : x.asked.how === 'town' ? t('wantTown') : `${t('wantCountry')} ${country(x.cc ?? '', s.lang)}`)

  return <dialog ref={ref} className="modal slate imp" onClose={() => onClose(0)} aria-label={t('impT')}>
    <i className="cord" aria-hidden="true" />
    <header className="mh"><h2>{t('impT')}</h2><button type="button" className="icon" onClick={() => onClose(0)} aria-label={t('close')}><X /></button></header>
    <p className="say">{from === 'screen' ? t('impScreen') : t('impFile')} <b>{list.length - dups}</b> {t(list.length - dups === 1 ? 'impNew1' : 'impNew')}{dups > 0 && <>, <b>{dups}</b> {t(dups === 1 ? 'impHad1' : 'impHad')}</>}.</p>
    {warn.length > 0 && <div className="msg" role="alert">{warn.map(x => <p key={x}>{x}</p>)}</div>}
    {clock > 0 && <p className="msg" role="status">{t('impClock')}</p>}
    <p className="note">{t('impHint')}</p>
    <ol className="imps">{list.map((x, i) => <li key={x.d.id} className={`${x.on ? 'on' : ''} ${x.dup ? 'dup' : ''} ${x.on && !x.pick ? 'need' : ''}`}>
      <label className="pickd"><input type="checkbox" checked={x.on} onChange={e => setList(list.map((y, j) => j === i ? { ...y, on: e.target.checked } : y))} />
        <span><b>{x.d.name || t('noName')}</b><small>{day(x.d.date)}{what(x) && `, ${what(x)}`}</small></span></label>
      {x.on && x.d.deviceTime && <p className="clock"><Clock aria-hidden="true" />{t('impClockRow')}</p>}
      {x.dup && <p className="had">{t('impDup')}: {x.dup.name || s.byId.get(x.dup.siteId ?? '')?.name || t('noName')}, {day(x.dup.date)}</p>}
      {x.on && <div className="where">
        <span className="cap">{t(x.c.length ? 'impNearL' : 'impNoNearL')}</span>
        <select className="field" value={x.pick} aria-label={t('impWhere')} onChange={e => { const v = e.target.value; setList(choose(list, i, v === '' || v === '-' ? v : s.byId.get(v) ?? '')) }}>
          <option value="">{x.c.length ? t('impChoose') : t('impNone')}</option>
          {x.c.map(c => <option key={c.id} value={c.id}>{label(x, c)}</option>)}
          <option value="-">{t('impLater')}</option>
        </select>
        {q?.i === i
          ? <div className="seek"><input className="field" autoFocus value={q.text} placeholder={t('impSeek')} onChange={e => setQ({ i, text: e.target.value })} />
              {found.map(c => <button key={c.id} type="button" className="btn" onClick={() => { setList(choose(list, i, c)); setQ(null) }}>{c.name}<small>{country(c.cc, s.lang)}</small></button>)}
              <button type="button" className="btn want" onClick={() => void want(i, q.text)}><MapPinPlus aria-hidden="true" /><span><b>{t('wantBtn')}</b><small>{t(s.acct ? 'wantWhat' : 'wantLocal')}</small></span></button>
              {lost === i && <p className="note" role="status">{t('wantNoZone')}</p>}</div>
          : <button type="button" className="btn ghost other" aria-label={t('impOther')} onClick={() => setQ({ i, text: x.d.name })}><Search aria-hidden="true" /><span>{t('impSeekB')}</span></button>}
      </div>}
      {x.on && x.asked && <p className="note asked">{t(s.acct ? 'wantDone' : 'wantMine')} {zone(x)}, {t('wantAbout')} {Math.round(x.asked.r).toLocaleString(s.lang)} km.</p>}
    </li>)}</ol>
    <footer className="row">
      {left > 0 && <p className="note need">{left} {t(left === 1 ? 'impMiss1' : 'impMiss')}</p>}
      <button type="button" className="btn primary" disabled={!on || left > 0} onClick={save}>{t('saveN')} {on > 0 && `(${on})`}</button>
      <button type="button" className="btn" onClick={() => onClose(0)}>{t('cancel')}</button>
    </footer>
  </dialog>
}
