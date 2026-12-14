import { useEffect, useState } from 'react'
import { country, useStore, useT } from '../store'
import { commonName, faunaFor, loadSpecies, seaNow, type Fauna, type Species } from '../lib/data'
import { chartCoords } from '../lib/geo'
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
  diveboard: ['Diveboard', 'https://www.gbif.org/dataset/66f6192f-6cc0-45fd-a2d1-e76f5ae3eab2'],
}
const Out = ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>

function Animal({ sp, n }: { sp: Species; n: number }) {
  const l = useStore(s => s.lang), c = commonName(sp, l)
  const href = sp.id ? `https://www.inaturalist.org/taxa/${sp.id}` : `https://www.inaturalist.org/taxa/search?q=${encodeURIComponent(sp.sci)}`
  return <li><Out href={href}>{sp.photo ? <img src={sp.photo} alt="" loading="lazy" title={sp.by} /> : <i className="noimg" />}
    <span><b>{c ?? sp.sci}</b>{c && <em>{sp.sci}</em>}</span><small>{n.toLocaleString(l)}</small></Out></li>
}

const wikiUrl = (w: string) => { const m = w.match(/^([a-z-]{2,12}):(.+)$/); return `https://${m?.[1] ?? 'en'}.wikipedia.org/wiki/${encodeURIComponent(m?.[2] ?? w)}` }

export function SitePanel({ site }: { site: Site }) {
  const s = useStore(), t = useT()
  const [fauna, setFauna] = useState<Fauna | null>(null), [fail, setFail] = useState(false), [seen, setSeen] = useState<Fauna['list']>([])
  const [sea, setSea] = useState<Awaited<ReturnType<typeof seaNow>>>(null)
  const [group, setGroup] = useState<string | null>(null), [max, setMax] = useState(12), [form, setForm] = useState(false)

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

  const mine = s.dives.filter(d => d.siteId === site.id)
  const groups = ORDER.filter(g => fauna?.list.some(x => x.sp.group === g)), list = fauna?.list.filter(x => !group || x.sp.group === group) ?? []
  const dec = (x: number) => x.toLocaleString(s.lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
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
    <p className="tier"><i className={`dot ${site.tier}`} /><span><b>{t(`t_${site.tier}`)}</b> {[t(`d_${site.tier}`), ...extra].join(' · ')}</span></p>
    {facts.length > 0 && <dl className="facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
    <button className="btn primary" onClick={() => setForm(true)}>{t('logHere')}</button>
    {form && <DiveForm initial={{ name: site.name, siteId: site.id, lat: site.lat, lon: site.lon }} onClose={() => setForm(false)} />}

    {mine.length > 0 && <><h3>{t('yourDives')}</h3><ul className="mine">{mine.map(d => <li key={d.id}>
      <b>{new Date(d.date.slice(0, 10) + 'T12:00').toLocaleDateString(s.lang, { dateStyle: 'medium' })}</b> {[d.maxDepth && `${d.maxDepth} m`, d.duration && `${d.duration} min`].filter(Boolean).join(' · ')}</li>)}</ul></>}

    {seen.length > 0 && <><h3>{t('wildlifeSeen')}</h3><ul className="fauna">{seen.slice(0, 8).map(x => <Animal key={x.sp.sci} {...x} />)}</ul></>}

    <h3>{t('wildlife')} {fauna && fauna.total > 0 && <small>{fauna.total.toLocaleString(s.lang)} {t(fauna.total === 1 ? 'speciesOne' : 'species')}</small>}</h3>
    {fail ? <p className="note">{t('wildlifeFail')}</p>
      : !fauna ? <p className="note" role="status">{t('wildlifeLoading')}</p>
      : !fauna.list.length ? <p className="note">{t('wildlifeNone')}</p>
      : <>
          <p className="note">{t('wildlifeNote')}</p>
          <div className="pills"><button aria-pressed={!group} onClick={() => setGroup(null)}>{t('any')}</button>
            {groups.map(g => <button key={g} aria-pressed={group === g} onClick={() => { setGroup(group === g ? null : g); setMax(12) }}>{t(`g_${g}` as 'g_fish')}</button>)}</div>
          <ul className="fauna">{list.slice(0, max).map(x => <Animal key={x.sp.id} {...x} />)}</ul>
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
