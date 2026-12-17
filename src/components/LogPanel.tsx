import { useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent } from 'react'
import { Films } from './Films'
import type { Dive, Site } from '../types'
import { country, useStore, useT } from '../store'
import { stats, toCSV, toUDDF } from '../lib/logbook'
import { norm, validCoord } from '../lib/geo'
import { questOf } from './Card'
import { logged } from '../lib/cards'
import { useSpecies } from './Species'
import { ChevronDown, Clapperboard, FileUp, PenLine, Play, Plus, ScanText, Search, X } from 'lucide-react'
import { tripsOf } from '../lib/trips'
import { chronicle, diveWords, findDives, placeOf, placesLike, yearsOf } from '../lib/numbers'
import { regionIn } from '../lib/towns'
import { thumbUrl } from '../lib/media'
import { DiveForm } from './DiveForm'
import { MediaButton } from './MediaBits'
import { Band, Panel } from './Panel'
import { Drops } from './Drops'
import { LogNav, ReefFloor } from './Album'
import { AccountBand, GoogleButton, useGate } from './Account'
import { ImportReview } from './ImportReview'
import { drafts, type Draft } from '../lib/importing'

function saveFile(name: string, body: string, type: string) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], { type })); a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
const okDive = (d: any): d is Dive => typeof d?.id === 'string' && /^\d{4}-\d\d-\d\d/.test(d.date) && typeof d.name === 'string' && Array.isArray(d.species)
const okSite = (c: any) => typeof c?.id === 'string' && typeof c.name === 'string' && validCoord(c.lat, c.lon)
const newSite = (name: string, lat: number, lon: number, id = 'u' + crypto.randomUUID()): Site => ({ id, name, lat, lon, tier: 'custom', type: null, cc: '', depth: null, diff: 0, src: 'custom', alt: [], also: [] })

export function LogPanel() {
  const s = useStore(), t = useT(), gate = useGate(), { find, ready } = useSpecies()
  const [msg, setMsg] = useState<string[]>([]), [oops, setOops] = useState<string[] | null>(null), [addOpen, setAddOpen] = useState(false), [review, setReview] = useState<{ list: Draft[]; from: 'file' | 'screen'; warn?: string[] } | null>(null), [reading, setReading] = useState<{ done: number; seen: number; stop: AbortController } | null>(null), [edit, setEdit] = useState<Partial<Dive> | null>(null)
  const tools = useRef<HTMLDetailsElement>(null), [openTools, setOpenTools] = useState(false)
  const [busy, setBusy] = useState(false), [over, setOver] = useState(false), [adding, setAdding] = useState<[number, number] | null>(null)
  const st = useMemo(() => stats(s.dives, d => d.siteId ? s.byId.get(d.siteId)?.cc : undefined), [s.dives, s.byId])
  const trips = useMemo(() => tripsOf(s.dives, s.byId), [s.dives, s.byId])
  // el diario: buscador (región, país, punto, compañero, animal) y años plegables; abierto, el más reciente, o todos los que salen al buscar
  const [q, setQ] = useState(''), [flip, setFlip] = useState<Set<string>>(new Set()), [max, setMax] = useState(150), asking = q.trim().length > 0
  const cn = (c: string) => country(c, s.lang)
  const found = useMemo(() => {
    if (!asking) return s.dives
    const w = new Map(s.dives.map(d => [d.id, diveWords(d, s.byId, cn, d.species.flatMap(n => { const x = find(n); return [n, x.sci, x.ca, x.es, x.en].filter((v): v is string => !!v) }))]))
    return findDives(s.dives, q, d => w.get(d.id) ?? '', d => placeOf(d, s.byId, cn))
  }, [s.dives, s.byId, s.lang, q, ready])
  const years = useMemo(() => yearsOf(chronicle(found), s.byId), [found, s.byId]), hints = useMemo(() => placesLike(s.dives, s.byId, cn, q, r => regionIn(r, s.lang)), [s.dives, s.byId, s.lang, q])
  const ask = (v: string) => { setQ(v); setFlip(new Set()); setMax(150) }, finder = useRef<HTMLDivElement>(null)
  const isOpen = (y: string) => (asking || y === years[0]?.year) !== flip.has(y)
  const toggle = (y: string) => setFlip(f => { const n = new Set(f); if (!n.delete(y)) n.add(y); return n })

  async function take(files: File[]) {
    setBusy(true)
    const out: string[] = [], incoming: Dive[] = [], { parseFile } = await import('../lib/parsers')
    for (const f of files) {
      try {
        const b = new Uint8Array(await f.arrayBuffer())
        const j = /\.json$/i.test(f.name) ? (() => { try { return JSON.parse(new TextDecoder().decode(b)) } catch { return null } })() : null
        if (j?.app === 'diveglobe-amic' && typeof j.code === 'string') { s.set({ invite: j.code }); continue }
        if (j?.app === 'diveglobe') {
          if (!Array.isArray(j.dives)) throw new Error('format')
          for (const c of j.custom ?? []) if (okSite(c) && !useStore.getState().byId.has(c.id)) await s.addSite(newSite(c.name, c.lat, c.lon, c.id))
          incoming.push(...j.dives.filter(okDive))
        } else {
          let lost = 0; const d = await parseFile(f.name, b, () => lost++); if (lost) out.push(`${f.name} · ${t('noDateRows')}: ${lost}`); if (!d.length) throw new Error('empty'); incoming.push(...d)
        }
      } catch (e) { out.push(`${t('badFile')} ${f.name}${(e as Error).message === 'csv-date' ? `: ${t('badCsv')}` : ''}`) }
    }
    // nada entra directamente: todo pasa por la revisión, cada inmersión con su punto
    // lo que no se ha podido leer sale en un aviso encima, no al fondo del diario
    setMsg([]); setBusy(false); setAddOpen(false)
    if (incoming.length) { const now = useStore.getState(); setReview({ list: drafts(incoming, { ...now, sites: [...new Set(now.byId.values())] }), from: 'file', warn: out }) }
    else if (out.length) setOops(out)
  }
  // una grabación de la pantalla (o capturas) del diario de otra app: se lee aquí, en el propio aparato
  async function look(files: File[]) {
    const stop = new AbortController(); setReading({ done: 0, seen: 0, stop }); setMsg([])
    // el aviso de que está leyendo queda abajo, en «Herramientas»: se lleva a la vista para que se vea que algo pasa
    const show = () => requestAnimationFrame(() => tools.current?.querySelector('.reading, .msg')?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
    show()
    try {
      const [{ readScreens }, sl] = await Promise.all([import('../lib/ocr'), import('../lib/screenlog')])
      const pages = await readScreens(files, (done, seen) => setReading(r => r && { ...r, done, seen }), stop.signal)
      if (stop.signal.aborted) return
      const found = sl.merge(pages.map(sl.cardsOf), true, sl.countryOf), now = useStore.getState()
      if (!found.length) { setOops([t('screenNone')]); return }
      const name = (d: Dive) => d.name || now.byId.get(d.siteId ?? '')?.name || ''
      setReview({ from: 'screen', list: drafts(found.map(sl.toDive), { ...now, sites: [...new Set(now.byId.values())] }, { cc: i => found[i].cc, dup: (_, i) => sl.alreadyIn(found[i], now.dives, name) }) })
    } catch (e) { if (!stop.signal.aborted) setOops([t(e instanceof Error && e.message === 'video' ? 'screenVideo' : 'screenFail')]) }
    finally { setReading(null) }
  }
  const shots = <input className="sr" type="file" multiple accept="video/*,image/*" disabled={!!reading} onChange={e => { const l = [...e.target.files ?? []]; e.target.value = ''; if (l.length) void look(l) }} />
  const picker = <input className="sr" type="file" multiple accept=".fit,.uddf,.xml,.ssrf,.csv,.zip,.gz,.json" disabled={busy} onChange={e => { const l = [...e.target.files ?? []]; e.target.value = ''; if (l.length) void take(l) }} />
  const reviewed = (n: number) => { setReview(null); if (n) setMsg(m => [`${n} ${t(n === 1 ? 'imported1' : 'imported')}, ${t('savedN')}`, ...m]) }
  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); if (e.dataTransfer.files.length) void take([...e.dataTransfer.files]) }
  const pickPlace = () => s.set({ picking: (a, b) => { s.set({ picking: null }); setAdding([+a.toFixed(5), +b.toFixed(5)]) } })
  const addPlace = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const name = String(new FormData(e.currentTarget).get('n')).trim(); if (!name || !adding) return
    const x = newSite(name, ...adding); void s.addSite(x); setAdding(null); s.select(x)
  }
  const day = new Date().toISOString().slice(0, 10), m = st.minutes, time = m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`

  const month = (ym: string) => new Date(ym + '-15T12:00').toLocaleDateString(s.lang, { month: 'long' })
  // la misión de la inmersión, si se abrió aquí: cuántos de los seis se vieron
  const quest = (d: Dive) => { const q = questOf(d); if (!q) return null; const k = new Set(logged(d, s.media) ? d.species.map(n => norm(find(n).sci)) : []); return `${q.filter(n => k.has(norm(n))).length}/${q.length}` }
  const row = (d: Dive) => { const x = d.siteId ? s.byId.get(d.siteId) : undefined, qq = quest(d), pic = s.media.find(m => m.thumb && m.diveId === d.id) ?? s.media.find(m => m.thumb && m.siteId && m.siteId === d.siteId)
    return <li key={d.id}><button className="go" onClick={() => s.openDive(d.id)}>{pic?.thumb ? <img src={thumbUrl(pic.thumb)} alt="" loading="lazy" /> : <i className="snd">{d.maxDepth ? Math.round(d.maxDepth) : '–'}<small>m</small></i>}
      <span><b>{d.name || x?.name || t('undated')}</b><small>{[new Date(d.date.slice(0, 10) + 'T12:00').toLocaleDateString(s.lang, { day: 'numeric', month: 'short', year: 'numeric' }), pic && d.maxDepth && `${d.maxDepth.toLocaleString(s.lang)} m`, d.duration && `${d.duration} min`].filter(Boolean).join(', ')}</small></span>{qq && <em className="qb" title={t('questT')}>{qq}</em>}</button></li> }

  const deep = st.deep?.maxDepth
  // de lo más nuevo a lo más viejo; de los años abiertos, hasta `max` inmersiones (y un botón para el resto)
  let left = max; const cut = (l: Dive[]) => { const x = l.slice(0, Math.max(left, 0)); left -= l.length; return x }

  return <Panel title={t('logbook')} sub={<LogNav at="log" />} bed={<ReefFloor />} className="log" line={s.dives.length > 0} depth={deep} floor={deep ? `${t('floorLog')}: ${deep.toLocaleString(s.lang)} m` : undefined}>
    {gate && <AccountBand />}
    <Band k={1} className="sum">
      <p className="say big">{s.dives.length > 0 ? <><b>{st.count}</b>{'\u00a0'}{t(st.count === 1 ? 'dive1' : 'dives')}{m > 0 && <>, <b>{time}</b>{'\u00a0'}{t('hours')}</>}{st.countries > 1 && <>, <b>{st.countries}</b>{'\u00a0'}{t('countriesN')}</>}{st.species > 0 && <>, <b>{st.species}</b>{'\u00a0'}{t(st.species === 1 ? 'speciesOne' : 'species')}</>}{!!s.points?.ever.mine.all.points && <>, <button className="ptlink" onClick={() => s.open('stats')}><b>{s.points.ever.mine.all.points.toLocaleString(s.lang)}</b>{'\u00a0'}{t('pointsN')}</button></>}.</> : t(gate ? 'emptyIn' : 'emptyLog')}</p>
      {(!gate || trips.length > 0) && <div className="row">{trips.length > 0 && <button className="btn primary" onClick={() => s.set({ play: 0, site: null })}><Play fill="currentColor" />{t('relive')}</button>}{!gate && <><MediaButton primary={!trips.length} /><div className="adds"><button className="btn" aria-expanded={addOpen} onClick={() => setAddOpen(!addOpen)}><Plus />{t('addDive')}</button>
        {addOpen && <div className="addm-menu adddive">
          <div className="pick"><label className="btn"><FileUp />{busy ? t('loading') : t('fromFile')}{picker}</label><p className="note">{t('addFileP')}</p></div>
          <div className="pick"><label className="btn"><ScanText />{t('fromScreen')}{shots}</label><p className="note">{t('addScreenP')}</p></div>
          <div className="pick"><button className="btn" onClick={() => { setAddOpen(false); setEdit({}) }}><PenLine />{t('addManual')}</button><p className="note">{t('addHandP')}</p></div>
        </div>}</div></>}</div>}
    </Band>
    {!gate && <AccountBand />}
    {oops && <Oops lines={oops} onClose={() => setOops(null)} />}
    <Films />
    {!!deep && <Band k={3} className="hang"><Drops dives={s.dives} /></Band>}

    {s.dives.length > 0 && <Band k="note" className="trip chron">
      {s.dives.length > 5 && <div className="finder" ref={finder}>
        <div className="box"><Search aria-hidden="true" /><input type="search" value={q} onChange={e => ask(e.target.value)} placeholder={t('findDive')} aria-label={t('findDiveL')} enterKeyHint="search" />
          {q && <button className="clear" onClick={() => ask('')} aria-label={t('clearQ')} title={t('clearQ')}><X /></button>}</div>
        {hints.length > 0 && <div className="dhints">{hints.map(h => <button key={h.kind + h.name} onClick={() => { ask(h.name); requestAnimationFrame(() => finder.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })) }}><b>{h.name}</b><small>{t(h.kind === 'region' ? 'regionW' : 'country1')}, {h.n}</small></button>)}</div>}
        {asking && <p className="note found" role="status">{found.length ? <><b>{found.length.toLocaleString(s.lang)}</b> {t('foundOf')} {s.dives.length.toLocaleString(s.lang)} {t('dives')}</> : t('noFound')}</p>}
      </div>}
      {years.map(y => { const on = isOpen(y.year), list = on ? y.months.map(mo => ({ ...mo, dives: cut(mo.dives) })).filter(mo => mo.dives.length) : []
        return <section key={y.year} className={`yr ${on ? 'on' : ''}`}>
          <h3><button aria-expanded={on} onClick={() => toggle(y.year)}><span>{y.year}</span><small>{y.n.toLocaleString(s.lang)} {t(y.n === 1 ? 'dive1' : 'dives')}{y.countries > 0 && <>, {y.countries} {t(y.countries === 1 ? 'country1' : 'countriesN')}</>}</small><ChevronDown aria-hidden="true" /></button></h3>
          {list.map(mo => <div key={mo.month} className="mo">
            <h4>{month(mo.month)}</h4>
            {mo.dives.length > 1 && s.media.filter(m => m.thumb && mo.dives.some(d => d.id === m.diveId)).length > 2 && <button className="btn" onClick={() => s.set({ reel: { dives: [...mo.dives].reverse().map(d => d.id) } })}><Clapperboard />{t('reelTrip')}</button>}
            <ol className="dives">{mo.dives.map(row)}</ol></div>)}</section> })}
      {left < 0 && <button className="btn" onClick={() => setMax(max + 300)}>{t('more')}</button>}</Band>}

    <Band k={4} className="tools">
    <details ref={tools} open={openTools || !s.dives.length || !!reading || msg.length > 0} onToggle={e => setOpenTools(e.currentTarget.open)}><summary>{t('tools')}</summary>
    {msg.length > 0 && <div className="msg" role="status">{msg.map(x => <p key={x}>{x}</p>)}</div>}
    {reading && <div className="reading" role="status"><h3>{t('readingScr')}</h3>
      <p className="note">{reading.seen ? `${reading.done} / ${reading.seen}` : t('readingFirst')}</p>
      <progress max={reading.seen || 1} value={reading.done} />
      <button className="btn" onClick={() => { reading.stop.abort(); setReading(null) }}>{t('cancel')}</button></div>}
    {gate ? <div className="drop"><h3>{t('importTitle')}</h3><p>{t('importHint')} {t('importIn')}</p><GoogleButton /></div>
      : <div className={`drop ${over ? 'over' : ''}`} onDragOver={e => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={drop}>
          <h3>{t('importTitle')}</h3><p>{t('importHint')} {!s.acct && t('importStay')}</p>
          <div className="row">
            <label className="btn primary">{busy ? t('loading') : t('choose')}{picker}</label>
            <label className="btn"><ScanText />{t('fromScreen')}{shots}</label>
          </div><p className="note">{t('screenHint')}</p></div>}

    {s.dives.length > 0 && <>
      <label className="check"><input type="checkbox" checked={s.route} onChange={e => s.setRoute(e.target.checked)} /><span><b>{t('route')}</b></span></label>
      <h3>{t('exportT')}</h3><p className="note">{t(s.acct ? 'backupHintC' : 'backupHint')} {s.media.length > 0 && t('noMediaBackup')}</p>
      <div className="row">
        <button className="btn primary" onClick={() => saveFile(`diveglobe-${day}.json`, JSON.stringify({ app: 'diveglobe', v: 1, dives: s.dives, custom: s.custom }), 'application/json')}>{t('backup')}</button>
        <button className="btn" onClick={() => saveFile(`diveglobe-${day}.uddf`, toUDDF(s.dives), 'application/xml')}>UDDF</button>
        <button className="btn" onClick={() => saveFile(`diveglobe-${day}.csv`, '﻿' + toCSV(s.dives), 'text/csv')}>CSV</button>
      </div></>}
    </details>
    </Band>
    <Band k={5}>
    <div className="row"><button className="btn" onClick={pickPlace}>{t('addSite')}</button></div>
    {adding && <form className="review" onSubmit={addPlace}><label><span>{t('siteName')}</span><input className="field" name="n" required autoFocus maxLength={80} /></label>
      <div className="row"><button className="btn primary">{t('save')}</button><button type="button" className="btn" onClick={() => setAdding(null)}>{t('cancel')}</button></div></form>}
    <p className="note">{t(s.acct ? 'privacyC' : 'privacy')}</p></Band>
    {edit && <DiveForm initial={edit} onClose={() => setEdit(null)} />}
    {review && <ImportReview list={review.list} from={review.from} warn={review.warn} onClose={reviewed} />}
  </Panel>
}

/** Un archivo o una grabación que no se ha podido leer: se dice encima de todo, con qué hacer. */
function Oops({ lines, onClose }: { lines: string[]; onClose: () => void }) {
  const t = useT(), ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal() }, [])
  return <dialog ref={ref} className="hello oops" onClose={onClose} aria-labelledby="oo" role="alertdialog">
    <h2 id="oo">{t('oopsT')}</h2>{lines.map(x => <p key={x} className="say">{x}</p>)}<p className="note">{t('oopsP')}</p>
    <button className="btn primary" onClick={() => ref.current?.close()}>{t('gotIt')}</button>
  </dialog>
}
