import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, Link2, MapPin, Play } from 'lucide-react'
import { linksOn } from '../lib/remote'
import { placeLine, useStore, useT } from '../store'
import { siteStats } from '../lib/trips'
import { norm } from '../lib/geo'
import { trackOf } from '../lib/replay'
import { Band, Panel } from './Panel'
import { DiveForm } from './DiveForm'
import { AdvancedFacts } from './DiveAdvanced'
import { LinkForm, MediaButton, MediaGrid } from './MediaBits'
import { Animal, useSpecies } from './Species'
import { Profile } from './Profile'
import { ReelPoster } from './Reel'
import { WhoButton } from './Who'
import { Mission } from './Card'
import type { Dive } from '../types'

export function DivePanel({ dive: d }: { dive: Dive }) {
  const s = useStore(), t = useT(), [edit, setEdit] = useState(false), { find } = useSpecies()
  useEffect(() => { if (s.fill === d.id) { setEdit(true); s.set({ fill: null }) } }, [s.fill, d.id])
  const site = d.siteId ? s.byId.get(d.siteId) : undefined, here = site ? s.dives.filter(x => x.siteId === site.id) : [d], rest = here.filter(x => x.id !== d.id), avg = siteStats(rest)
  const num = (x: number) => x.toLocaleString(s.lang, { maximumFractionDigits: 1 }), facts: [string, string][] = []
  if (d.maxDepth) facts.push([t('depth'), `${num(d.maxDepth)} m`]); if (d.duration) facts.push([t('hours'), `${d.duration} min`]); if (d.temp !== undefined) facts.push([t('water'), `${num(d.temp)} °C`]); if (d.extra?.weight !== undefined) facts.push([t('weightKg'), `${num(d.extra.weight)} kg`])
  const diff: string[] = []
  if (d.maxDepth && avg.avgDepth) { const x = d.maxDepth - avg.avgDepth; if (Math.abs(x) >= 1) diff.push(`${num(Math.abs(x))} ${t(x > 0 ? 'vsDeeper' : 'vsShallower')}`) }
  if (d.duration && avg.avgMin) { const x = Math.round(d.duration - avg.avgMin); if (Math.abs(x) >= 2) diff.push(`${Math.abs(x)} ${t(x > 0 ? 'vsLonger' : 'vsShorter')}`) }
  const before = new Set(rest.filter(x => x.date < d.date).flatMap(x => x.species.map(n => norm(find(n).sci)))), pics = s.media.filter(m => m.diveId === d.id), loose = linksOn && s.acct ? pics.filter(m => m.kind === 'video' && !m.link) : [], one = useMemo(() => [d], [d])
  const when = new Date(d.date.length > 10 ? d.date : d.date + 'T12:00').toLocaleString(s.lang, d.date.length > 10 ? { dateStyle: 'long', timeStyle: 'short' } : { dateStyle: 'long' })
  return <Panel className="dive" line depth={d.maxDepth} floor={d.maxDepth ? `${t('floorDive')}: ${num(d.maxDepth)} m` : undefined} title={d.name || t('undated')} sub={<><p className="lead">{when}</p>{site && <p className="lead2">{placeLine(site, s.lang)}</p>}
    {site && <button className="link" onClick={() => s.select(site, false)}>{rest.length ? <ChevronLeft size={18} strokeWidth={3} /> : <MapPin size={18} strokeWidth={2.5} />}{t('back')}</button>}</>}>
    <Band k={2}>{facts.length > 0 && <dl className="facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
      {diff.length > 0 && <p>{diff.join(', ')}.</p>}
      <AdvancedFacts value={d.extra?.adv} />
      <div className="row">{trackOf(d) && <button className="btn primary" onClick={() => s.set({ replay: d.id })}><Play fill="currentColor" />{t('reliveOne')}</button>}<MediaButton siteId={d.siteId} diveId={d.id} primary={!trackOf(d)} /><button className="btn" onClick={() => setEdit(true)}>{t('edit')}</button></div></Band>
    {site && <Mission dive={d} site={site} />}
    <Band k={3} className="prof">{d.profile ? <Profile data={d.profile} /> : <p className="note">{t('noProfile')}</p>}</Band>
    {loose.length > 0 && <Band k={4} className="loose"><h3><Link2 aria-hidden="true" />{t('looseT')}</h3><p>{t(loose.some(m => m.full) ? 'looseHere' : 'looseAway')}</p><LinkForm siteId={d.siteId} diveId={d.id} /></Band>}
    {(pics.length > 0 || d.buddy || d.notes) && <Band k="note">{pics.length > 0 && <><h3>{t('reelT')}</h3><ReelPoster dives={one} /></>}<MediaGrid items={pics} site={site} /><WhoButton items={pics} />{d.buddy && <p>{t('buddy')}: <b>{d.buddy}</b></p>}{d.notes && <p className="notes">{d.notes}</p>}</Band>}
    <Band k="mine"><h3>{t('seenBy')} {d.species.length > 0 && <small>{d.species.length} {t(d.species.length === 1 ? 'speciesOne' : 'species')}</small>}</h3>
      {d.species.length ? <ul className="fauna">{d.species.map(n => { const sp = find(n), fresh = rest.length > 0 && !before.has(norm(sp.sci)); return <Animal key={n} sp={sp} note={fresh ? t('first') : undefined} /> })}</ul> : <button className="btn" onClick={() => setEdit(true)}>{t('iSaw')}</button>}</Band>
    {edit && <DiveForm initial={d} onClose={() => setEdit(false)} />}
  </Panel>
}
