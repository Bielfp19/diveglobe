import { useEffect, useMemo, useState } from 'react'
import { Pause, Play, SkipBack, SkipForward, X } from 'lucide-react'
import { country, useStore, useT } from '../store'
import { tripsOf } from '../lib/trips'
import { thumbUrl } from '../lib/media'
import { useSpecies } from './Species'
import { Stamp, inkDate } from './Gear'

/** Revivir los viajes: la cámara vuela de lugar en lugar, en orden. */
export function Journey() {
  const s = useStore(), t = useT(), [run, setRun] = useState(true), { name } = useSpecies()
  const stops = useMemo(() => tripsOf(s.dives, s.byId).reverse().flatMap(tr => tr.spots.map(spot => ({ tr, spot }))), [s.dives, s.byId]), i = s.play ?? 0, cur = stops[i]
  const step = (k: number) => { const n = i + k; if (n < 0) return; if (n >= stops.length) return quit(); s.set({ play: n }) }
  const quit = () => { s.set({ play: null }); s.open('log'); dispatchEvent(new CustomEvent('globe-zoom', { detail: 0 })) }
  useEffect(() => { if (cur) s.go(cur.spot.lat, cur.spot.lon, 12.6, 60) }, [i])
  useEffect(() => { if (!run) return; const h = setTimeout(() => step(1), 8500); return () => clearTimeout(h) }, [i, run])
  if (!cur) return null
  const d = cur.spot.dives, ids = new Set(d.map(x => x.id)), pics = s.media.filter(m => m.thumb && (m.siteId === cur.spot.site?.id || (m.diveId && ids.has(m.diveId)))).slice(0, 5), deep = Math.max(0, ...d.map(x => x.maxDepth ?? 0)), seen = [...new Set(d.flatMap(x => x.species))]
  return <section className="journey" aria-label={t('relive')} aria-live="polite">
    <div className="card" key={i}>
      <Stamp name={cur.spot.site?.name ?? d[0].name} place={country(cur.tr.cc, s.lang)} date={inkDate(d[0].date, s.lang)} depth={deep ? `${deep.toLocaleString(s.lang)} m` : undefined} type={cur.spot.site?.type} cc={cur.tr.cc} />
      <div><p>{[country(cur.tr.cc, s.lang), new Date(d[0].date.slice(0, 10) + 'T12:00').toLocaleDateString(s.lang, { month: 'long', year: 'numeric' })].filter(Boolean).join(', ')}</p>
        <h2>{cur.spot.site?.name ?? (d[0].name || t('undated'))}</h2>
        <p>{[`${d.length} ${t(d.length === 1 ? 'dive1' : 'dives')}`, deep ? `${deep.toLocaleString(s.lang)} m` : '', seen.slice(0, 3).map(name).join(', ')].filter(Boolean).join(', ')}</p></div>
      {pics.length > 0 && <div className="fan">{pics.slice(0, 3).map(p => <img key={p.id} src={thumbUrl(p.thumb!)} alt="" />)}</div>}
    </div>
    <nav><button className="icon" onClick={() => step(-1)} disabled={!i} aria-label={t('prev')}><SkipBack /></button>
      <button className="icon" onClick={() => setRun(!run)} aria-label={t(run ? 'pause' : 'resume')}>{run ? <Pause /> : <Play />}</button>
      <button className="icon" onClick={() => step(1)} aria-label={t('next')}><SkipForward /></button>
      <progress max={stops.length} value={i + 1} aria-label={`${i + 1} / ${stops.length}`} /><button className="icon" onClick={quit} aria-label={t('end')}><X /></button></nav>
  </section>
}
