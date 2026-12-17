import { useEffect, useState, type FormEvent } from 'react'
import { Star } from 'lucide-react'
import { useStore, useT } from '../store'
import { rpc } from '../lib/cloud'
import { Band } from './Panel'
import { Face } from './Friends'
import type { Site } from '../types'

interface Review { name: string; color: string; photo?: string; stars: number; body: string; at: string; mine: boolean }
interface Reviews { n: number; avg: number | null; list: Review[] }

const Stars = ({ n, size = 18 }: { n: number; size?: number }) => <span className="stars5" aria-hidden="true">{[1, 2, 3, 4, 5].map(i => <Star key={i} size={size} className={i <= Math.round(n) ? 'on' : ''} />)}</span>

/** Opiniones del punto, como en un mapa: estrellas y un comentario. Las ve y las escribe quien tiene cuenta. */
export function SiteReviews({ site }: { site: Site }) {
  const s = useStore(), t = useT(), [r, setR] = useState<Reviews | null>(null), [bad, setBad] = useState(false), [stars, setStars] = useState(0), [body, setBody] = useState(''), [edit, setEdit] = useState(false), [busy, setBusy] = useState(false)
  const dived = s.dives.some(d => d.siteId === site.id)
  const load = () => rpc<Reviews>('reviews_of', { site_id: site.id }).then(x => { setR(x); const m = x.list.find(y => y.mine); setStars(m?.stars ?? 0); setBody(m?.body ?? ''); setEdit(!m); setBad(false) }, () => setBad(true))
  useEffect(() => { if (s.acct) void load() }, [site.id, s.acct?.id])
  if (!s.acct) return <Band k={3} className="reviews"><h3>{t('reviewsT')}</h3><p className="note">{t('reviewsIn')}</p></Band>
  const mine = r?.list.find(x => x.mine), others = r?.list.filter(x => !x.mine) ?? [], day = (d: string) => new Date(d).toLocaleDateString(s.lang, { month: 'short', year: 'numeric' })
  if (!dived && r?.n === 0) return null
  const save = async (e: FormEvent) => { e.preventDefault(); if (!stars) return; setBusy(true); try { await rpc('review_save', { site_id: site.id, stars, body: body.trim() }); await load() } catch { setBad(true) } setBusy(false) }
  const drop = async () => { setBusy(true); try { await rpc('review_drop', { site_id: site.id }); await load() } catch { setBad(true) } setBusy(false) }
  return <Band k={3} className="reviews">
    <h3>{t('reviewsT')} {r && r.n > 0 && <small><Stars n={r.avg ?? 0} size={16} /> {r.avg?.toLocaleString(s.lang)} · {r.n}</small>}</h3>
    {r && !r.n && <p className="note">{t('reviewsNone')}</p>}
    {dived && edit ? <form className="rv-form" onSubmit={save}>
        <div className="rate" role="radiogroup" aria-label={t('reviewStars')}>{[1, 2, 3, 4, 5].map(i => <button key={i} type="button" role="radio" aria-checked={stars === i} aria-label={`${i} / 5`} className={i <= stars ? 'on' : ''} onClick={() => setStars(i)}><Star size={34} /></button>)}</div>
        <textarea className="field" rows={3} maxLength={800} value={body} onChange={e => setBody(e.target.value)} placeholder={t('rvHint')} aria-label={t('rvHint')} />
        <div className="row"><button className="btn primary" disabled={!stars || busy}>{t('reviewSave')}</button>{mine && <button type="button" className="btn" onClick={() => setEdit(false)}>{t('cancel')}</button>}</div>
      </form>
      : mine && <div className="rv mine"><Face color={mine.color} photo={mine.photo} size={42} /><div><p><b>{t('reviewYours')}</b> <Stars n={mine.stars} /></p>{mine.body && <p className="rvtext">{mine.body}</p>}<div className="row">{dived && <button className="btn" onClick={() => setEdit(true)}>{t('reviewEdit')}</button>}<button className="btn" disabled={busy} onClick={() => void drop()}>{t('remove')}</button></div></div></div>}
    {!dived && r?.n ? <p className="note">{t('reviewsDive')}</p> : null}
    {others.length > 0 && <ul className="rvs">{others.map((x, i) => <li key={i} className="rv"><Face color={x.color} photo={x.photo} size={42} /><div><p><b>{x.name}</b> <Stars n={x.stars} /> <small>{day(x.at)}</small></p>{x.body && <p className="rvtext">{x.body}</p>}</div></li>)}</ul>}
    {bad && <p className="msg" role="alert">{t('netFail')} {dived && edit ? t('reviewsSync') : null}</p>}
  </Band>
}
