import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { mediaOf, useStore, useT } from '../store'
import { photosNear, type Photo } from '../lib/photos'
import { commonName, faunaFor } from '../lib/data'
import { getBlob } from '../lib/db'
import { thumbUrl } from '../lib/media'
import { useSpecies } from './Species'
import { WhoButton } from './Who'
import type { Media } from '../types'

interface Slide { key: string; src?: string; back?: string; media?: Media; caption: string; credit?: string; href?: string }

/** El archivo original se lee de IndexedDB solo mientras está en pantalla. */
function Own({ m }: { m: Media }) {
  const t = useT(), [url, setUrl] = useState<string>(), [bad, setBad] = useState(!m.full), video = m.kind === 'video'
  useEffect(() => {
    let u: string | undefined, ok = true
    if (m.full) getBlob(m.id).then(b => { if (b && ok) setUrl(u = URL.createObjectURL(b)); else if (ok) setBad(true) }).catch(() => ok && setBad(true))
    return () => { ok = false; if (u) URL.revokeObjectURL(u) }
  }, [m.id])
  const cover = m.thumb && thumbUrl(m.thumb)
  return <>{video && !bad ? <video src={url} poster={cover} controls autoPlay muted loop playsInline onError={() => setBad(true)} /> : (video ? cover : cover || url) ? <img src={video ? cover : url ?? cover} alt="" /> : <div className="empty" />}
    {bad && video && <p className="warnline">{t(m.full ? 'noPlay' : 'onlyThumb')}</p>}</>
}

export function Dip() {
  const s = useStore(), t = useT(), { name } = useSpecies(), dip = s.dip!, ref = useRef<HTMLDialogElement>(null), touch = useRef(0)
  const [photos, setPhotos] = useState<Photo[]>([]), [fauna, setFauna] = useState<Slide[]>([]), [busy, setBusy] = useState(!!dip.site && !dip.media), [i, setI] = useState(dip.start)
  useEffect(() => { ref.current?.showModal() }, [])
  useEffect(() => {
    if (!dip.site || dip.media) return; const c = new AbortController(), site = dip.site
    void (async () => {
      const p = await photosNear(site, c.signal).catch(() => []); if (c.signal.aborted) return; setPhotos(p)
      if (p.length < 4) { const f = await faunaFor(site, s.lang, c.signal).catch(() => null); if (f && !c.signal.aborted) setFauna(f.list.filter(x => x.sp.photo).slice(0, 8).map(x => ({ key: 'f' + x.sp.id, src: x.sp.photo!.replace(/square\./, 'large.'), caption: commonName(x.sp, s.lang) ?? x.sp.sci, credit: x.sp.by, href: `https://www.inaturalist.org/taxa/${x.sp.id}` }))) }
      setBusy(false)
    })()
    return () => c.abort()
  }, [dip.site?.id])
  const day = (m: Media) => m.taken ? new Date(m.taken).toLocaleDateString(s.lang, { dateStyle: 'long' }) : t('noDate')
  const own = dip.media ?? (dip.site ? mediaOf(s.media, s.dives, dip.site.id) : [])
  const slides = useMemo<Slide[]>(() => [...own.map(m => ({ key: m.id, media: m, back: m.thumb && thumbUrl(m.thumb), caption: day(m), credit: t('yours') })), ...photos.map(p => ({ key: p.url, src: p.src, caption: p.title, credit: `${p.by}, ${p.lic}, Wikimedia Commons`, href: p.url })), ...fauna], [own.length, photos, fauna, s.lang])
  const n = slides.length, at = n ? ((i % n) + n) % n : 0, cur = slides[at], go = (k: number) => setI(at + k), close = () => ref.current?.close()
  const now = cur?.media && s.media.find(m => m.id === cur.media!.id)
  const title = dip.site?.name ?? '', realPlace = own.length + photos.length > 0
  return <dialog ref={ref} className="dip" aria-label={title} onClose={() => s.set({ dip: null })} onKeyDown={e => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1) }}
    onTouchStart={e => { touch.current = e.touches[0].clientX }} onTouchEnd={e => { const d = e.changedTouches[0].clientX - touch.current; if (Math.abs(d) > 60) go(d < 0 ? 1 : -1) }}>
    <div className="stage">
      {cur && (cur.back ?? cur.src) && <img className="blur" src={cur.back ?? cur.src} alt="" aria-hidden="true" />}
      {cur ? cur.media ? <Own key={cur.key} m={cur.media} /> : <img key={cur.key} className="drift" src={cur.src} alt={cur.caption} /> : <p className="msg2" role="status">{busy ? t('loading') : t('wildlifeNone')}</p>}
    </div>
    <header><div><h2>{title}</h2>{!busy && !realPlace && n > 0 && <p>{t('faunaPhotos')}</p>}</div><button className="icon" onClick={close} aria-label={t('close')} autoFocus><X /></button></header>
    {cur && <footer><div><p>{cur.caption}</p>{now?.seen && now.seen.length > 0 && <p><b>{now.seen.map(name).join(', ')}</b></p>}{cur.credit && <small>{cur.href ? <a href={cur.href} target="_blank" rel="noreferrer">{cur.credit}</a> : cur.credit}</small>}</div>
      <nav>{now && <WhoButton items={[now]} plain />}{dip.site && <a className="btn" href={`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${dip.site.lat},${dip.site.lon}`} target="_blank" rel="noreferrer">Street View</a>}
        {n > 1 && <><button className="icon" onClick={() => go(-1)} aria-label={t('prev')}><ChevronLeft /></button><span>{at + 1} / {n}</span><button className="icon" onClick={() => go(1)} aria-label={t('next')}><ChevronRight /></button></>}</nav></footer>}
  </dialog>
}
