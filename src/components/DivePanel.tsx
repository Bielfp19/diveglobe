import { useState } from 'react'
import { ChevronLeft, MapPin } from 'lucide-react'
import { country, useStore, useT } from '../store'
import { siteStats } from '../lib/trips'
import { norm } from '../lib/geo'
import { Panel } from './Panel'
import { DiveForm } from './DiveForm'
import { MediaButton, MediaGrid } from './MediaBits'
import { Animal, useSpecies } from './Species'
import { Profile } from './Profile'
import type { Dive } from '../types'

export function DivePanel({ dive: d }: { dive: Dive }) {
  const s = useStore(), t = useT(), [edit, setEdit] = useState(false), { find } = useSpecies()
  const site = d.siteId ? s.byId.get(d.siteId) : undefined, here = site ? s.dives.filter(x => x.siteId === site.id) : [d], rest = here.filter(x => x.id !== d.id), avg = siteStats(rest)
  const num = (x: number) => x.toLocaleString(s.lang, { maximumFractionDigits: 1 }), facts: [string, string][] = []
  if (d.maxDepth) facts.push([t('depth'), `${num(d.maxDepth)} m`]); if (d.duration) facts.push([t('hours'), `${d.duration} min`]); if (d.temp !== undefined) facts.push([t('water'), `${num(d.temp)} °C`])
  const diff: string[] = []
  if (d.maxDepth && avg.avgDepth) { const x = d.maxDepth - avg.avgDepth; if (Math.abs(x) >= 1) diff.push(`${num(Math.abs(x))} ${t(x > 0 ? 'vsDeeper' : 'vsShallower')}`) }
  if (d.duration && avg.avgMin) { const x = Math.round(d.duration - avg.avgMin); if (Math.abs(x) >= 2) diff.push(`${Math.abs(x)} ${t(x > 0 ? 'vsLonger' : 'vsShorter')}`) }
  const before = new Set(rest.filter(x => x.date < d.date).flatMap(x => x.species.map(n => norm(find(n).sci)))), pics = s.media.filter(m => m.diveId === d.id)
  const when = new Date(d.date.length > 10 ? d.date : d.date + 'T12:00').toLocaleString(s.lang, d.date.length > 10 ? { dateStyle: 'long', timeStyle: 'short' } : { dateStyle: 'long' })
  return <Panel className="dive" title={d.name || t('undated')} sub={<><p className="lead">{when}</p>{site && <p className="lead2">{country(site.cc, s.lang)}</p>}</>}>
    {site && <button className="link" onClick={() => s.select(site, false)}>{rest.length ? <ChevronLeft size={17} /> : <MapPin size={17} />}{t('back')}</button>}
    {facts.length > 0 && <dl className="facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
    {diff.length > 0 && <p className="note">{diff.join(', ')}.</p>}
    {d.profile ? <Profile data={d.profile} /> : null}
    <MediaGrid items={pics} site={site} />
    <div className="row"><MediaButton siteId={d.siteId} diveId={d.id} /><button className="btn" onClick={() => setEdit(true)}>{t('edit')}</button></div>
    <h3>{t('seenBy')} {d.species.length > 0 && <small>{d.species.length} {t(d.species.length === 1 ? 'speciesOne' : 'species')}</small>}</h3>
    {d.species.length ? <ul className="fauna">{d.species.map(n => { const sp = find(n); return <Animal key={n} sp={sp} note={rest.length && !before.has(norm(sp.sci)) ? '★' : undefined} /> })}</ul> : <button className="btn" onClick={() => setEdit(true)}>{t('iSaw')}</button>}
    {d.species.some(n => rest.length && !before.has(norm(find(n).sci))) && <p className="note">★ {t('firstSeen')}</p>}
    {(d.buddy || d.notes) && <footer>{d.buddy && <p>{t('buddy')}: {d.buddy}</p>}{d.notes && <p className="notes">{d.notes}</p>}</footer>}
    {!d.profile && <p className="note">{t('noProfile')}</p>}
    {edit && <DiveForm initial={d} onClose={() => setEdit(false)} />}
  </Panel>
}
