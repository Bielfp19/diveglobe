import { useEffect, useMemo, useRef, useState } from 'react'
import { BookOpen, Info, LogIn, MapPin, Search, SlidersHorizontal, Swords, X } from 'lucide-react'
import { useDuelBadge } from './Duel'
import { useAskBadge } from '../lib/pals'
import { country, placeLine, MINE, useStore, useT } from '../store'
import { commonName, loadSpecies, loadZones, searchSpecies, searchZones, zoneName, type Species, type Zone } from '../lib/data'
import { heart, norm } from '../lib/geo'
import { findPlaces, type Place } from '../lib/places'
import { useNarrow } from '../lib/narrow'
import type { Site } from '../types'
import type { Lang } from '../i18n'
import { FeedbackButton } from './Feedback'

export function TopBar() {
  const s = useStore(), t = useT(), box = useRef<HTMLDivElement>(null), news = useDuelBadge(), asks = useAskBadge(), narrow = useNarrow()
  const [q, setQ] = useState(''), [open, setOpen] = useState(false), [sp, setSp] = useState<Species[]>([]), [zones, setZones] = useState<Zone[]>([])
  const found = useMemo(() => s.search(q, 7), [q, s.search])
  const byCountry = useMemo(() => {
    const m = new Map<string, Site[]>()
    for (const x of s.sites) if (x.cc && x.tier !== 'feature') { const a = m.get(x.cc); if (a) a.push(x); else m.set(x.cc, [x]) }
    return m
  }, [s.sites])
  const lands = useMemo(() => {
    const n = norm(q); if (n.length < 2) return []
    return [...byCountry].filter(([c]) => (['ca', 'es', 'en'] as Lang[]).some(l => norm(country(c, l)).startsWith(n))).slice(0, 3)
  }, [q, byCountry])
  const animals = useMemo(() => searchSpecies(sp, q, s.lang), [sp, q, s.lang])
  const areas = useMemo(() => searchZones(zones, q), [zones, q])
  const focus = () => { setOpen(true); if (!zones.length) loadZones().then(setZones).catch(() => {}); if (!sp.length) loadSpecies().then(m => setSp([...m.values()])).catch(() => {}) }
  const done = () => { setOpen(false); setQ(''); (document.activeElement as HTMLElement)?.blur() }
  const [places, setPlaces] = useState<Place[]>([])
  useEffect(() => {
    setPlaces([]); if (norm(q).length < 3) return
    const c = new AbortController(), h = setTimeout(() => findPlaces(q.trim(), null, c.signal).then(setPlaces).catch(() => {}), 350); return () => { clearTimeout(h); c.abort() }
  }, [q])
  const known = new Set([...areas.flatMap(z => [z.ca, z.es, z.en, ...z.alt]), ...lands.flatMap(([c]) => [country(c, 'ca'), country(c, 'es'), country(c, 'en')])].filter(Boolean).map(x => norm(x!)))
  const spots = places.filter(p => !known.has(norm(p.name))), nearby = (p: Place) => s.sites.filter(x => x.tier !== 'feature' && Math.abs(x.lat - p.lat) < .14 && Math.abs(x.lon - p.lon) < .18).length
  // un lugar que se llama justo así pasa por delante de puntos solo parecidos
  const loose = found.length > 0 && !found.some(x => [x.name, ...x.alt].some(a => norm(a).includes(norm(q)))), first = spots.some(p => norm(p.name).startsWith(norm(q))) && (loose || spots.some(p => norm(p.name) === norm(q)) && !found.some(x => norm(x.name) === norm(q)))
  const toZone = (z: Zone) => { s.openZone(z); done() }
  const f = s.filters, active = !!(f.species || f.type || f.depth || f.mine || Object.values(f.tiers).some(x => !x))
  const on: [string, string, () => void][] = []
  if (f.species) on.push(['species', commonName(f.species, s.lang) ?? f.species.sci, () => void s.seek(null)])
  if (f.type) on.push(['type', t(f.type as Parameters<typeof t>[0]), () => s.patch({ type: null })])
  if (f.depth) on.push(['depth', `${t('upTo')} ${f.depth} m`, () => s.patch({ depth: 0 })])
  if (f.mine) on.push(['mine', t('onlyMine'), () => s.patch({ mine: false })])
  for (const x of Object.keys(f.tiers) as (keyof typeof f.tiers)[]) if (!f.tiers[x]) on.push([x, `${t('without')} ${t(`t_${x}`).toLocaleLowerCase(s.lang)}`, () => s.patch({ tiers: { ...f.tiers, [x]: true } })])
  const toggle = (p: 'filters' | 'log' | 'about' | 'duels' | 'account') => s.open(s.panel === p || (p === 'log' && MINE.includes(s.panel)) ? null : p)

  const exact = found.some(x => x.tier !== 'feature' && norm(x.name) === norm(q)), siteList = found.length > 0 && <><h3>{t('sites')}</h3>{found.map(x =>
    <button key={x.id} onClick={() => { s.select(x); done() }}><i className={`dot ${x.tier}`} /><b>{x.name}</b><small>{placeLine(x, s.lang)}</small></button>)}</>
  const placeList = spots.length > 0 && <><h3>{t('places')}</h3>{spots.map(p =>
    <button key={p.name + p.lat} onClick={() => { s.open(null); s.go(p.lat, p.lon, p.zoom); done() }}><MapPin /><span><b>{p.name}</b><small>{p.detail}</small></span>{nearby(p) > 0 && <small>{nearby(p)} {t('sitesNear')}</small>}</button>)}</>

  return <nav className="top">
    <h1 className="wm" data-t="DiveGlobe">DiveGlobe</h1>
    <div className="search" ref={box} onBlur={e => { if (!box.current?.contains(e.relatedTarget)) setOpen(false) }}>
      <Search aria-hidden="true" />
      <input type="search" value={q} placeholder={t('search')} aria-label={t('search')} onFocus={focus}
        onChange={e => { setQ(e.target.value); focus() }}
        onKeyDown={e => {
          if (e.key === 'Enter') box.current?.querySelector<HTMLElement>('.results button')?.click()
          if (e.key === 'ArrowDown') { e.preventDefault(); box.current?.querySelector<HTMLElement>('.results button')?.focus() }
        }} />
      {open && norm(q).length > 1 && <div className="results" tabIndex={-1}>
        {exact && siteList}
        {lands.length > 0 && <><h3>{t('countries')}</h3>{lands.map(([c, l]) =>
          <button key={c} onClick={() => { s.open(null); const h = heart(l); s.go(h.lat, h.lon, 6); done() }}><b>{country(c, s.lang)}</b><small>{l.length} {t('sites').toLowerCase()}</small></button>)}</>}
        {areas.length > 0 && <><h3>{t('zones')}</h3>{areas.map(z =>
          <button key={z.q} onClick={() => toZone(z)}><b>{zoneName(z, s.lang)}</b></button>)}</>}
        {first && placeList}
        {!exact && !(loose && first) && siteList}
        {!first && placeList}
        {animals.length > 0 && <><h3>{t('animals')}</h3>{animals.map(x =>
          <button key={x.id} onClick={() => { s.seek(x).catch(() => {}); s.open('filters'); done() }}>{x.photo ? <img src={x.photo} alt="" /> : <i className="noimg" />}<b>{commonName(x, s.lang) ?? x.sci}</b><small><em>{x.sci}</em></small></button>)}</>}
        {!lands.length && !areas.length && !spots.length && !found.length && !animals.length && <p>{t('noResults')}</p>}
      </div>}
    </div>
    <div className="acts">
      <button className={s.panel === 'filters' || active ? 'on' : ''} onClick={() => toggle('filters')} aria-label={t('filters')}><SlidersHorizontal /><span>{t('filters')}</span></button>
      {s.net !== 'off' && !narrow && <button className={`duelbtn ${s.panel === 'duels' ? 'on' : ''}`} onClick={() => toggle('duels')} aria-label={news ? `${t('duelT')}: ${t('duelYours')} (${news})` : t('duelT')} title={t('duelT')}><Swords /><span>{t('duelT')}</span>{news > 0 && <i className="ping" aria-hidden="true">{news}</i>}</button>}
      {s.net === 'out' && <button className={`inbtn ${s.panel === 'account' ? 'on' : ''}`} onClick={() => toggle('account')} aria-label={t('signInGo')} title={t('acctT')}><LogIn /><span>{t('signInGo')}</span></button>}
      {!narrow && <button className={`mylog ${MINE.includes(s.panel) ? 'on' : ''}`} onClick={() => toggle('log')} aria-label={t('logbook')}><BookOpen /><span>{t('logbook')}</span>{s.net !== 'out' && s.dives.length > 0 && <i>{s.dives.length}</i>}{s.net !== 'out' && asks > 0 && <i className="ping" aria-label={`${asks} ${t('asksN')}`}>{asks}</i>}</button>}
      {!narrow && s.acct && <FeedbackButton top />}
      <button className={s.panel === 'about' ? 'on' : ''} onClick={() => toggle('about')} aria-label={t('about')} title={t('about')}><Info /></button>
      <select value={s.lang} onChange={e => s.setLang(e.target.value as Lang)} aria-label="Idioma / Language"><option value="ca">CA</option><option value="es">ES</option><option value="en">EN</option></select>
    </div>
    {/* lo que está filtrando el globo, a la vista y cada uno con su × (en la ficha de filtros ya se ve) */}
    {active && s.panel !== 'filters' && <ul className="sifts" aria-label={t('filters')}>{on.map(([key, label, off]) =>
      <li key={key}><button className="chip" onClick={off} aria-label={`${t('unsift')}: ${label}`}>{label}<X size={15} aria-hidden="true" /></button></li>)}</ul>}
  </nav>
}
