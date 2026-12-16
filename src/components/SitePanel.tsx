import { useEffect, useState } from 'react'
import { ChevronRight, Clapperboard } from 'lucide-react'
import { country, placeLine, mediaOf, useStore, useT } from '../store'
import { photosNear, type Photo } from '../lib/photos'
import { siteStats } from '../lib/trips'
import { thumbUrl } from '../lib/media'
import { MediaButton, MediaGrid } from './MediaBits'
import { Animal, Reef, useSpecies } from './Species'
import { Hand, Mask, Stamp, inkDate } from './Gear'
import { commonName, faunaFor, loadSpecies, seaNow, type Fauna, type Species } from '../lib/data'
import { chartCoords, norm } from '../lib/geo'
import { has } from '../i18n'
import { Band, Panel } from './Panel'
import { DiveForm } from './DiveForm'
import { WhoButton } from './Who'
import { Envelope, Tip } from './Card'
import { hash, QUEST, questy, rarity } from '../lib/cards'
import { useGate } from './Account'
import { Pal } from './Friends'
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
  boe: ['BOE · reservas marinas', 'https://www.boe.es/buscar/act.php?id=BOE-A-2005-1498'],
  diveboard: ['Diveboard', 'https://www.gbif.org/dataset/66f6192f-6cc0-45fd-a2d1-e76f5ae3eab2'],
}
const Out = ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>

const wikiUrl = (w: string) => { const m = w.match(/^([a-z-]{2,12}):(.+)$/); return `https://${m?.[1] ?? 'en'}.wikipedia.org/wiki/${encodeURIComponent(m?.[2] ?? w)}` }

const localDay = () => { const d = new Date(), p = (n: number) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` }

export function SitePanel({ site }: { site: Site }) {
  const s = useStore(), t = useT(), gate = useGate()
  const [fauna, setFauna] = useState<Fauna | null>(null), [fail, setFail] = useState(false), [seen, setSeen] = useState<Fauna['list']>([])
  const [sea, setSea] = useState<Awaited<ReturnType<typeof seaNow>>>(null)
  const [group, setGroup] = useState<string | null>(null), [max, setMax] = useState(12), [form, setForm] = useState<string[] | null>(null), [photo, setPhoto] = useState<Photo | null>(null), [markId, setMarkId] = useState(''), [cmax, setCmax] = useState(8), { find } = useSpecies()

  useEffect(() => {
    const c = new AbortController(); setFail(false); setFauna(null); setCmax(8)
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

  const mine = s.dives.filter(d => d.siteId === site.id).sort((a, b) => b.date.localeCompare(a.date)), day0 = localDay(), todayDive = mine.find(d => d.date.slice(0, 10) === day0), rare = fauna?.list.filter(x => rarity(x.sp) >= 3).length ?? 0
  // la inmersión de hoy aquí, con su sobre: se crea vacía y luego se completa (sin cuenta, primero entrar, como al apuntar una)
  const diveHere = () => { if (todayDive) return s.openDive(todayDive.id); if (gate) return setForm([]); const id = crypto.randomUUID(); void s.saveDives([{ id, date: day0, name: site.name, siteId: site.id, lat: site.lat, lon: site.lon, species: [], source: 'manual' }]).then(() => s.openDive(id)) }
  const st = siteStats(mine), shots = mediaOf(s.media, s.dives, site.id)
  const day = (d: string) => new Date(d.slice(0, 10) + 'T12:00').toLocaleDateString(s.lang, { dateStyle: 'medium' })
  const beast = [...seen, ...fauna?.list ?? []].find(x => x.sp.photo)?.sp, cover = shots.find(m => m.thumb), markDive = mine.find(d => d.id === markId) ?? mine[0], marked = new Set(markDive?.species.map(n => norm(find(n).sci))), ever = new Map<string, number>()
  for (const [n, c] of st.seen) { const k = norm(find(n).sci); ever.set(k, (ever.get(k) ?? 0) + c) }
  const mark = (sp: Species) => { if (!markDive) return setForm([sp.sci]); const k = norm(sp.sci); void s.saveDives([{ ...markDive, species: marked.has(k) ? markDive.species.filter(n => norm(find(n).sci) !== k) : [...markDive.species, sp.sci] }]) }
  const groups = ORDER.filter(g => fauna?.list.some(x => x.sp.group === g)), list = fauna?.list.filter(x => !group || x.sp.group === group) ?? []
  const pals = s.friends.map(f => ({ f, l: f.dives.filter(d => d.siteId === site.id).sort((a, b) => b.date.localeCompare(a.date)) })).filter(x => x.l.length)
  const facts: [string, string][] = []
  if (site.depth) facts.push([t('depth'), `${site.depth} m`])
  if (sea?.temp !== undefined) facts.push([t('seaNow'), `${dec(sea.temp)} °C`])
  if (sea?.wave !== undefined) facts.push([t('waves'), `${dec(sea.wave)} m`])
  if (site.diff) facts.push([t('level'), t(`l${site.diff}` as 'l1')])
  const span = ([a, b]: [number, number]) => a === b ? `${a.toLocaleString(s.lang)} m` : `${a.toLocaleString(s.lang)}–${b.toLocaleString(s.lang)} m`
  if (fauna?.census?.depth && !site.depth) facts.push([t('censusDepth'), span(fauna.census.depth)])
  if (fauna?.census?.vis) facts.push([t('censusVis'), span(fauna.census.vis)])
  const [srcName, srcUrl] = SRC[site.src] ?? [t('t_custom'), '']
  const extra = [site.days && `${site.days} ${t(site.days === 1 ? 'loggedDay1' : 'loggedDays')}`, site.surveys && `${site.surveys} ${t(site.surveys === 1 ? 'survey1' : 'surveys')}`, site.approx && t('approx')].filter(Boolean)

  // sin cobertura: la foto grande puede no estar guardada; se prueba con la del animal, luego con su miniatura y, si no, queda el agua
  const [lost, setLost] = useState<string[]>([]), wide = photo && !lost.includes(photo.src) ? photo : null
  const coverSrc = cover?.thumb ? thumbUrl(cover.thumb) : wide?.src ?? [beast?.photo?.replace(/square\./, 'medium.'), beast?.photo?.replace(/square\./, 'small.'), beast?.photo].find(u => u && !lost.includes(u)), coverBy = cover || !coverSrc ? '' : wide ? `${wide.by}, ${wide.lic}` : beast ? `${commonName(beast, s.lang) ?? beast.sci}, ${t('seenNear')}` : ''

  return <Panel className="site" line depth={site.depth} floor={site.depth ? `${t('floorAt')} ${site.depth.toLocaleString(s.lang)} m` : t('floorNo')} title={site.name} sub={<>
    <p className="lead">{[site.type && has(site.type) ? t(site.type) : '', placeLine(site, s.lang)].filter(Boolean).join(', ')}</p>
    <p className="coords">{chartCoords(site.lat, site.lon)}</p></>}>
    <Band k={2} className="look">
      <button className="cover" onClick={() => s.set({ dip: { site, start: 0 } })}><Mask src={coverSrc} onBad={() => coverSrc && setLost(l => [...l, coverSrc])} /><span><Hand sign="down" />{t('dipIn')}</span></button>
      {coverBy && <small className="by">{coverBy}</small>}
      {facts.length > 0 && <dl className="facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
      <div className="row"><button className="btn primary" onClick={() => setForm([])}>{t('logHere')}</button><MediaButton siteId={site.id} /></div>
      <p className="tier"><i className={`dot ${site.tier}`} /><span><b>{t(`t_${site.tier}`)}.</b> {[t(`d_${site.tier}`), ...extra].join('. ')}.</span></p>
    </Band>
    {form && <DiveForm initial={{ name: site.name, siteId: site.id, lat: site.lat, lon: site.lon, species: form }} onClose={() => setForm(null)} />}

    {mine.length > 0 && <Band k="mine" className="story">
      <div className="hist"><h3>{t('yourStory')}</h3><Stamp key={mine.length} name={site.name} place={country(site.cc, s.lang)} date={inkDate(mine[0].date, s.lang)} depth={st.deepest !== undefined ? `${st.deepest.toLocaleString(s.lang)} m` : undefined} type={site.type} /></div>
      <p className="say"><b>{st.count}</b>{'\u00a0'}{t(st.count === 1 ? 'dive1' : 'dives')}{st.minutes > 0 && <>, <b>{st.minutes} min</b>{'\u00a0'}{t('hours')}</>}{st.temps && <>, {t('water').toLowerCase()} <b>{st.temps[0] === st.temps[1] ? dec(st.temps[0]) : `${st.temps[0].toLocaleString(s.lang)}–${st.temps[1].toLocaleString(s.lang)}`} °C</b></>}{ever.size > 0 && <>, <b>{ever.size}</b>{'\u00a0'}{t(ever.size === 1 ? 'speciesOne' : 'species')}</>}.</p>
      <ol className="mine">{mine.map(d => <li key={d.id}><button onClick={() => s.openDive(d.id)}><b className="deep">{d.maxDepth ? `${Math.round(d.maxDepth)} m` : '–'}</b><span><b>{day(d.date)}</b>{[d.duration && `${d.duration} min`, d.species.length && `${d.species.length} ${t(d.species.length === 1 ? 'speciesOne' : 'species')}`].filter(Boolean).map(x => `, ${x}`).join('')}</span><ChevronRight strokeWidth={3} aria-label={t('diveDetail')} /></button></li>)}</ol>
      {shots.length > 0 && <><h4>{t('mediaT')}</h4><MediaGrid items={shots} site={site} /><div className="row"><WhoButton items={shots} />{shots.length > 1 && <button className="btn" onClick={() => s.set({ reel: { dives: mine.map(d => d.id), loose: [site.id], title: site.name } })}><Clapperboard />{t('filmSite')}</button>}</div></>}
      {ever.size > 0 && <><h4>{t('seenBy')}</h4><ul className="fauna">{[...ever].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, c]) => <Animal key={k} sp={find(st.seen.find(([n]) => norm(find(n).sci) === k)![0])} note={mine.length > 1 ? `${c} / ${mine.length}` : undefined} />)}</ul></>}
    </Band>}
    {pals.length > 0 && <Band k="note" className="also"><h3>{t('friendsHere')}</h3><ul className="pals">{pals.map(({ f, l }) => <li key={f.id}><button className="go" onClick={() => s.set({ friendId: f.id, panel: 'friend', site: null })}><Pal color={f.color} size={46} /><span><b>{f.name}</b><small>{[day(l[0].date), l.length > 1 && `${l.length} ${t('dives')}`, l[0].maxDepth && `${dec(l[0].maxDepth)} m`].filter(Boolean).join(', ')}</small></span><ChevronRight strokeWidth={3} /></button></li>)}</ul></Band>}
    {!mine.length && shots.length > 0 && <Band k="mine"><h3>{t('mediaT')}</h3><MediaGrid items={shots} site={site} /><WhoButton items={shots} /></Band>}

    {seen.length > 0 && <Band k={3}><h3>{t('wildlifeSeen')}</h3><ul className="fauna">{seen.slice(0, 8).map(x => <Animal key={x.sp.sci} sp={x.sp} note={x.n.toLocaleString(s.lang)} seen={marked.has(norm(x.sp.sci))} onMark={() => mark(x.sp)} />)}</ul></Band>}

    {fauna?.census && fauna.census.list.length > 0 && <Band k={3} className="census"><h3>{t((fauna.census.src & 3) === 2 ? 'censusT2' : 'censusT')}</h3>
      <p className="note">{t((fauna.census.src & 3) === 2 ? 'censusHint2' : (fauna.census.src & 3) === 3 ? 'censusHint3' : 'censusHint')}{fauna.census.src & 4 ? ` ${t('censusNear')}` : ''}{fauna.census.days > 0 && <> <b>{fauna.census.days.toLocaleString(s.lang)}</b> {t((fauna.census.src & 3) === 2 ? (fauna.census.days === 1 ? 'ssDay' : 'ssDays') : fauna.census.days === 1 ? 'censusDay' : 'censusDays')}.</>}</p>
      <ul className="fauna">{fauna.census.list.slice(0, cmax).map(x => <Animal key={x.sp.id} sp={x.sp} note={`${x.n.toLocaleString(s.lang)}/${fauna.census!.surveys.toLocaleString(s.lang)}`} seen={marked.has(norm(x.sp.sci)) || ever.has(norm(x.sp.sci))} marked={marked.has(norm(x.sp.sci))} onMark={() => mark(x.sp)} />)}</ul>
      {fauna.census.list.length > cmax && <button className="btn" onClick={() => setCmax(cmax + 24)}>{t('more')}</button>}
      <p className="note">{fauna.census.src & 1 ? <Out href="https://reeflifesurvey.com">Reef Life Survey</Out> : null}{(fauna.census.src & 3) === 3 && ', '}{fauna.census.src & 2 ? <Out href="https://www.seasearch.org.uk">Seasearch</Out> : null} · <Out href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</Out></p>
    </Band>}

    {fauna && questy(site) && fauna.list.filter(x => x.sp.photo).length >= QUEST && <Band k={3} className="packb gohere">
      <div className="gh"><Envelope name={site.name} /><div><h3>{t('hereT')}</h3><p>{t('hereHint')}</p>
        <p className="note"><b>{fauna.total.toLocaleString(s.lang)}</b> {t('species')} {t('hereSeen')}{rare > 0 && <>, <b>{rare.toLocaleString(s.lang)}</b> {t('hereRare')}</>}.</p>
        <button className="btn primary" onClick={diveHere}>{t(todayDive ? 'hereOpen' : 'hereGo')}</button></div></div>
      <Tip seed={hash(site.id + day0)} kind="r" />
    </Band>}

    <Band k={4} className="life">
      <h3>{t('wildlife')} {fauna && fauna.total > 0 && <small>{fauna.total.toLocaleString(s.lang)} {t(fauna.total === 1 ? 'speciesOne' : 'species')}</small>}</h3>
      {fail ? <p className="note">{t('wildlifeFail')}</p>
        : !fauna ? <p className="note" role="status">{t('wildlifeLoading')}</p>
        : !fauna.list.length ? <p className="note">{t('wildlifeNone')}</p>
        : <>
            <p className="note">{t('torch')}</p>
            {mine.length > 0 && <label className="markin">{t('markIn')} <select value={markDive.id} onChange={e => setMarkId(e.target.value)}>{mine.map(d => <option key={d.id} value={d.id}>{day(d.date)}</option>)}</select></label>}
            <div className="pills"><button aria-pressed={!group} onClick={() => setGroup(null)}>{t('any')}</button>
              {groups.map(g => <button key={g} aria-pressed={group === g} onClick={() => { setGroup(group === g ? null : g); setMax(12) }}>{t(`g_${g}` as 'g_fish')}</button>)}</div>
            <Reef key={group ?? ''}>{list.slice(0, max).map(x => <Animal big key={x.sp.id} sp={x.sp} note={x.n.toLocaleString(s.lang)} seen={marked.has(norm(x.sp.sci)) || ever.has(norm(x.sp.sci))} marked={marked.has(norm(x.sp.sci))} onMark={() => mark(x.sp)} />)}</Reef>
            {list.length > max && <button className="btn" onClick={() => setMax(max + 24)}>{t('more')}</button>}
            <p className="note">{t('wildlifeNote')}</p>
          </>}
    </Band>

    <Band k={5} className="foot">
      {site.alt.length > 0 && <p>{t('alsoNamed')}: {site.alt.join(', ')}</p>}
      <p>{t('source')}: {srcUrl ? <Out href={srcUrl}>{srcName}</Out> : srcName}{site.also.filter(x => SRC[x] && x !== site.src).map(x => <span key={x}>, <Out href={SRC[x][1]}>{SRC[x][0]}</Out></span>)}. Fauna: <Out href="https://www.inaturalist.org">iNaturalist</Out>{fauna?.census && fauna.census.src & 1 ? <>, <Out href="https://reeflifesurvey.com">Reef Life Survey</Out></> : null}{fauna?.census && fauna.census.src & 2 ? <>, <Out href="https://www.seasearch.org.uk">Seasearch</Out></> : null}.</p>
      <p>{site.web && /^https?:/.test(site.web) && <><Out href={site.web}>{t('website')}</Out>, </>}{site.wiki && <><Out href={wikiUrl(site.wiki)}>Wikipedia</Out>, </>}<Out href={`https://www.google.com/maps/search/?api=1&query=${site.lat},${site.lon}`}>{t('openMap')}</Out></p>
      <p>{t('safety')}</p>
    </Band>
  </Panel>
}
