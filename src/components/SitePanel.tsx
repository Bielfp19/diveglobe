import { useEffect, useState } from 'react'
import { ChevronRight, Images } from 'lucide-react'
import { country, mediaOf, useStore, useT } from '../store'
import { photosNear, type Photo } from '../lib/photos'
import { siteStats } from '../lib/trips'
import { thumbUrl } from '../lib/media'
import { MediaButton, MediaGrid } from './MediaBits'
import { Animal, useSpecies } from './Species'
import { commonName, faunaFor, loadSpecies, seaNow, type Fauna, type Species } from '../lib/data'
import { chartCoords, norm } from '../lib/geo'
import { has } from '../i18n'
import { Panel } from './Panel'
import { DiveForm } from './DiveForm'
import type { Site } from '../types'

const ORDER = ['shark', 'ray', 'turtle', 'mammal', 'seahorse', 'octopus', 'fish', 'slug', 'coral', 'crab', 'star', 'jelly', 'snake', 'bird', 'mollusc', 'sponge', 'tunicate', 'worm', 'other']
const SRC: Record<string, [string, string]> = {
  openstreetmap: ['OpenStreetMap', 'https://www.openstreetmap.org/copyright'],
  thermocline: ['OpenStreetMap · Thermocline', 'https://github.com/616fun/thermocline-site-data'],
  wikidata: ['Wikidata', 'https://www.wikidata.org'],
  'noaa-florida-keys': ['NOAA Florida Keys', 'https://floridakeys.noaa.gov'],
  'noaa-thunder-bay': ['NOAA Thunder Bay', 'https://thunderbay.noaa.gov'],
  fwc: ['Florida FWC', 'https://myfwc.com'],
  commons: ['OpenDiving Commons', 'https://github.com/opendiving/opendiving-commons'],
  'reef-life-survey': ['Reef Life Survey', 'https://reeflifesurvey.com'],
  seasearch: ['Seasearch', 'https://www.seasearch.org.uk'],
  wikivoyage: ['Wikivoyage', 'https://en.wikivoyage.org/wiki/Scuba_diving'],
  bermuda: ['Government of Bermuda', 'https://environment.bm/shipwrecks'],
  'isla-coco': ['Área de Conservación Marina Coco', 'https://www.sinac.go.cr'],
  bc: ['Province of British Columbia', 'https://www2.gov.bc.ca/gov/content/data/open-data'],
  diveboard: ['Diveboard', 'https://www.gbif.org/dataset/66f6192f-6cc0-45fd-a2d1-e76f5ae3eab2'],
}
const Out = ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>

const wikiUrl = (w: string) => { const m = w.match(/^([a-z-]{2,12}):(.+)$/); return `https://${m?.[1] ?? 'en'}.wikipedia.org/wiki/${encodeURIComponent(m?.[2] ?? w)}` }

export function SitePanel({ site }: { site: Site }) {
  const s = useStore(), t = useT()
  const [fauna, setFauna] = useState<Fauna | null>(null), [fail, setFail] = useState(false), [seen, setSeen] = useState<Fauna['list']>([])
  const [sea, setSea] = useState<Awaited<ReturnType<typeof seaNow>>>(null)
  const [group, setGroup] = useState<string | null>(null), [max, setMax] = useState(12), [form, setForm] = useState<string[] | null>(null), [photo, setPhoto] = useState<Photo | null>(null), [markId, setMarkId] = useState(''), { find } = useSpecies()

  useEffect(() => {
    const c = new AbortController(); setFail(false); setFauna(null)
    faunaFor(site, s.lang, c.signal).then(setFauna).catch(() => { if (!c.signal.aborted) setFail(true) })
    return () => c.abort()
  }, [site, s.lang])
  useEffect(() => {
    const c = new AbortController()
    if (site.type !== 'lake') seaNow(site, c.signal).then(setSea).catch(() => {})
    return () => c.abort()
  }, [site])
  useEffect(() => {
    if (!site.sp?.length) return
    let ok = true; const raw = site.sp
    loadSpecies().catch(() => new Map<number, Species>()).then(m => {
      const by = new Map([...m.values()].map(x => [x.sci, x]))
      if (ok) setSeen(raw.map(([n, c]) => ({ n: c, sp: by.get(n) ?? { id: 0, sci: n, group: 'other' } })))
    })
    return () => { ok = false }
  }, [site])

  const dec = (x: number) => x.toLocaleString(s.lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  useEffect(() => { const c = new AbortController(); setPhoto(null); photosNear(site, c.signal).then(p => setPhoto(p[0] ?? null)).catch(() => {}); return () => c.abort() }, [site])

  const mine = s.dives.filter(d => d.siteId === site.id).sort((a, b) => b.date.localeCompare(a.date)), st = siteStats(mine), shots = mediaOf(s.media, s.dives, site.id)
  const day = (d: string) => new Date(d.slice(0, 10) + 'T12:00').toLocaleDateString(s.lang, { dateStyle: 'medium' })
  const beast = [...seen, ...fauna?.list ?? []].find(x => x.sp.photo)?.sp, cover = shots.find(m => m.thumb), markDive = mine.find(d => d.id === markId) ?? mine[0], marked = new Set(markDive?.species.map(n => norm(find(n).sci))), ever = new Map<string, number>()
  for (const [n, c] of st.seen) { const k = norm(find(n).sci); ever.set(k, (ever.get(k) ?? 0) + c) }
  const mark = (sp: Species) => { if (!markDive) return setForm([sp.sci]); const k = norm(sp.sci); void s.saveDives([{ ...markDive, species: marked.has(k) ? markDive.species.filter(n => norm(find(n).sci) !== k) : [...markDive.species, sp.sci] }]) }
  const groups = ORDER.filter(g => fauna?.list.some(x => x.sp.group === g)), list = fauna?.list.filter(x => !group || x.sp.group === group) ?? []
  const facts: [string, string][] = []
  if (site.depth) facts.push([t('depth'), `${site.depth} m`])
  if (sea?.temp !== undefined) facts.push([t('seaNow'), `${dec(sea.temp)} °C`])
  if (sea?.wave !== undefined) facts.push([t('waves'), `${dec(sea.wave)} m`])
  if (site.diff) facts.push([t('level'), t(`l${site.diff}` as 'l1')])
  const [srcName, srcUrl] = SRC[site.src] ?? [t('t_custom'), '']
  const extra = [site.days && `${site.days} ${t(site.days === 1 ? 'loggedDay1' : 'loggedDays')}`, site.surveys && `${site.surveys} ${t(site.surveys === 1 ? 'survey1' : 'surveys')}`, site.approx && t('approx')].filter(Boolean)

  return <Panel className="site" title={site.name} sub={<>
    <p className="lead">{[country(site.cc, s.lang), site.type && has(site.type) ? t(site.type) : ''].filter(Boolean).join(' · ')}</p>
    <p className="coords">{chartCoords(site.lat, site.lon)}</p></>}>
    <button className="cover" onClick={() => s.set({ dip: { site, start: 0 } })}>{cover?.thumb ? <img src={thumbUrl(cover.thumb)} alt="" /> : photo ? <img src={photo.src} alt={photo.title} /> : beast ? <img src={beast.photo!.replace(/square\./, 'medium.')} alt={commonName(beast, s.lang) ?? beast.sci} /> : <i className="deep" />}<span><Images />{t('dipIn')}</span>{!cover && photo && <small>{photo.by} · {photo.lic}</small>}{!cover && !photo && beast && <small>{commonName(beast, s.lang) ?? beast.sci} · {t('seenNear')}</small>}</button>
    <p className="tier"><i className={`dot ${site.tier}`} /><span><b>{t(`t_${site.tier}`)}</b> {[t(`d_${site.tier}`), ...extra].join(' · ')}</span></p>
    {facts.length > 0 && <dl className="facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
    <div className="row"><button className="btn primary" onClick={() => setForm([])}>{t('logHere')}</button><MediaButton siteId={site.id} /></div>
    {form && <DiveForm initial={{ name: site.name, siteId: site.id, lat: site.lat, lon: site.lon, species: form }} onClose={() => setForm(null)} />}

    {mine.length > 0 && <section className="story"><h3>{t('yourStory')}</h3>
      <div className="stats"><p><b>{st.count}</b> {t(st.count === 1 ? 'dive1' : 'dives')}</p>{st.minutes > 0 && <p><b>{st.minutes} min</b> {t('hours')}</p>}{st.deepest !== undefined && <p><b>{st.deepest.toLocaleString(s.lang)} m</b> {t('deepest')}</p>}
        {st.temps && <p><b>{st.temps[0] === st.temps[1] ? dec(st.temps[0]) : `${st.temps[0].toLocaleString(s.lang)}–${st.temps[1].toLocaleString(s.lang)}`} °C</b> {t('water').toLowerCase()}</p>}{ever.size > 0 && <p><b>{ever.size}</b> {t(ever.size === 1 ? 'speciesOne' : 'species')}</p>}</div>
      <ol className="mine">{mine.map(d => <li key={d.id}><button onClick={() => s.openDive(d.id)}><span><b>{day(d.date)}</b> {[d.maxDepth && `${d.maxDepth.toLocaleString(s.lang)} m`, d.duration && `${d.duration} min`, d.species.length && `${d.species.length} ${t(d.species.length === 1 ? 'speciesOne' : 'species')}`].filter(Boolean).join(' · ')}</span><ChevronRight aria-label={t('diveDetail')} /></button></li>)}</ol>
      {ever.size > 0 && <><h4>{t('seenBy')}</h4><ul className="fauna">{[...ever].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, c]) => <Animal key={k} sp={find(st.seen.find(([n]) => norm(find(n).sci) === k)![0])} note={mine.length > 1 ? `${c} / ${mine.length}` : undefined} />)}</ul></>}
    </section>}
    {shots.length > 0 && <><h3>{t('mediaT')}</h3><MediaGrid items={shots} site={site} /></>}

    {seen.length > 0 && <><h3>{t('wildlifeSeen')}</h3><ul className="fauna">{seen.slice(0, 8).map(x => <Animal key={x.sp.sci} sp={x.sp} note={x.n.toLocaleString(s.lang)} seen={marked.has(norm(x.sp.sci))} onMark={() => mark(x.sp)} />)}</ul></>}

    <h3>{t('wildlife')} {fauna && fauna.total > 0 && <small>{fauna.total.toLocaleString(s.lang)} {t(fauna.total === 1 ? 'speciesOne' : 'species')}</small>}</h3>
    {fail ? <p className="note">{t('wildlifeFail')}</p>
      : !fauna ? <p className="note" role="status">{t('wildlifeLoading')}</p>
      : !fauna.list.length ? <p className="note">{t('wildlifeNone')}</p>
      : <>
          <p className="note">{t('wildlifeNote')}</p>
          {mine.length > 0 && <label className="markin">{t('markIn')} <select value={markDive.id} onChange={e => setMarkId(e.target.value)}>{mine.map(d => <option key={d.id} value={d.id}>{day(d.date)}</option>)}</select></label>}
          <div className="pills"><button aria-pressed={!group} onClick={() => setGroup(null)}>{t('any')}</button>
            {groups.map(g => <button key={g} aria-pressed={group === g} onClick={() => { setGroup(group === g ? null : g); setMax(12) }}>{t(`g_${g}` as 'g_fish')}</button>)}</div>
          <ul className="fauna">{list.slice(0, max).map(x => <Animal key={x.sp.id} sp={x.sp} note={x.n.toLocaleString(s.lang)} seen={marked.has(norm(x.sp.sci))} onMark={() => mark(x.sp)} />)}</ul>
          {list.length > max && <button className="btn" onClick={() => setMax(max + 24)}>{t('more')}</button>}
        </>}

    <footer>
      {site.alt.length > 0 && <p>{t('alsoNamed')}: {site.alt.join(', ')}</p>}
      <p>{t('source')}: {srcUrl ? <Out href={srcUrl}>{srcName}</Out> : srcName}{site.also.filter(x => SRC[x] && x !== site.src).map(x => <span key={x}>, <Out href={SRC[x][1]}>{SRC[x][0]}</Out></span>)}. Fauna: <Out href="https://www.inaturalist.org">iNaturalist</Out>.</p>
      <p>{site.web && /^https?:/.test(site.web) && <><Out href={site.web}>{t('website')}</Out> · </>}{site.wiki && <><Out href={wikiUrl(site.wiki)}>Wikipedia</Out> · </>}<Out href={`https://www.google.com/maps/search/?api=1&query=${site.lat},${site.lon}`}>{t('openMap')}</Out></p>
      <p>{t('safety')}</p>
    </footer>
  </Panel>
}
