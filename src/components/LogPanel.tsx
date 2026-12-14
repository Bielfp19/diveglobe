import { useMemo, useState, type DragEvent, type FormEvent } from 'react'
import type { Dive, Site } from '../types'
import { country, useStore, useT } from '../store'
import { matchDive, splitNew, stats, toCSV, toUDDF } from '../lib/logbook'
import { validCoord } from '../lib/geo'
import { DiveForm } from './DiveForm'
import { Panel } from './Panel'

function saveFile(name: string, body: string, type: string) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], { type })); a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
const okDive = (d: any): d is Dive => typeof d?.id === 'string' && /^\d{4}-\d\d-\d\d/.test(d.date) && typeof d.name === 'string' && Array.isArray(d.species)
const okSite = (c: any) => typeof c?.id === 'string' && typeof c.name === 'string' && validCoord(c.lat, c.lon)
const newSite = (name: string, lat: number, lon: number, id = 'u' + crypto.randomUUID()): Site => ({ id, name, lat, lon, tier: 'custom', type: null, cc: '', depth: null, diff: 0, src: 'custom', alt: [], also: [] })
interface Doubt { d: Dive; c: Site[]; pick: string }

export function LogPanel() {
  const s = useStore(), t = useT()
  const [msg, setMsg] = useState<string[]>([]), [review, setReview] = useState<Doubt[]>([]), [edit, setEdit] = useState<Partial<Dive> | null>(null)
  const [busy, setBusy] = useState(false), [over, setOver] = useState(false), [adding, setAdding] = useState<[number, number] | null>(null)
  const st = useMemo(() => stats(s.dives, d => d.siteId ? s.byId.get(d.siteId)?.cc : undefined), [s.dives, s.byId])
  const sorted = useMemo(() => [...s.dives].sort((a, b) => b.date.localeCompare(a.date)), [s.dives])

  async function take(files: File[]) {
    setBusy(true)
    const out: string[] = [], incoming: Dive[] = [], { parseFile } = await import('../lib/parsers')
    for (const f of files) {
      try {
        const b = new Uint8Array(await f.arrayBuffer())
        if (/\.json$/i.test(f.name)) {
          const j = JSON.parse(new TextDecoder().decode(b)); if (j?.app !== 'diveglobe' || !Array.isArray(j.dives)) throw new Error('format')
          for (const c of j.custom ?? []) if (okSite(c) && !useStore.getState().byId.has(c.id)) await s.addSite(newSite(c.name, c.lat, c.lon, c.id))
          incoming.push(...j.dives.filter(okDive))
        } else {
          let lost = 0; const d = await parseFile(f.name, b, () => lost++); if (lost) out.push(`${f.name} · ${t('noDateRows')}: ${lost}`); if (!d.length) throw new Error('empty'); incoming.push(...d)
        }
      } catch (e) { out.push(`${t('badFile')} ${f.name}${(e as Error).message === 'csv-date' ? `: ${t('badCsv')}` : ''}`) }
    }
    const now = useStore.getState(), { added, duplicates } = splitNew(now.dives, incoming), all = [...now.byId.values()], direct: Dive[] = [], ask: Doubt[] = []
    for (const d of added) {
      if (d.siteId && now.byId.has(d.siteId)) { direct.push(d); continue }
      const m = matchDive(d, all)
      if (d.lat !== undefined) direct.push({ ...d, siteId: m.site?.id, name: d.name || m.site?.name || '' })
      else if (m.candidates.length) ask.push({ d, c: m.candidates, pick: m.candidates.length === 1 ? m.candidates[0].id : '' })
      else direct.push(d)
    }
    if (direct.length) await s.saveDives(direct)
    if (incoming.length) out.unshift(`${added.length} ${t('imported')}${duplicates ? `, ${duplicates} ${t('skipped')}` : ''}`)
    setMsg(out); setReview(r => [...r, ...ask]); setBusy(false)
  }
  async function saveReview() {
    await s.saveDives(review.map(({ d, pick }) => { const x = s.byId.get(pick); return x ? { ...d, siteId: x.id, lat: x.lat, lon: x.lon } : d })); setReview([])
  }
  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); if (e.dataTransfer.files.length) void take([...e.dataTransfer.files]) }
  const pickPlace = () => s.set({ picking: (a, b) => { s.set({ picking: null }); setAdding([+a.toFixed(5), +b.toFixed(5)]) } })
  const addPlace = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const name = String(new FormData(e.currentTarget).get('n')).trim(); if (!name || !adding) return
    const x = newSite(name, ...adding); void s.addSite(x); setAdding(null); s.select(x)
  }
  const day = new Date().toISOString().slice(0, 10), m = st.minutes, time = m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`

  return <Panel title={t('logbook')}>
    {s.dives.length > 0 && <div className="stats">
      <p><b>{st.count}</b> {t(st.count === 1 ? 'dive1' : 'dives')}</p>
      {m > 0 && <p><b>{time}</b> {t('hours')}</p>}
      {st.deep?.maxDepth ? <p><b>{st.deep.maxDepth.toLocaleString(s.lang)} m</b> {t('deepest')}</p> : null}
      {st.countries > 1 && <p><b>{st.countries}</b> {t('countriesN')}</p>}
      {st.species > 0 && <p><b>{st.species}</b> {t(st.species === 1 ? 'speciesOne' : 'species')}</p>}
    </div>}

    {msg.length > 0 && <div className="msg" role="status">{msg.map(x => <p key={x}>{x}</p>)}</div>}
    {review.length > 0
      ? <div className="review"><h3>{t('reviewTitle')}</h3><p className="note">{t('reviewHint')}</p>
          {review.map((r, i) => <label key={r.d.id}><span><b>{r.d.name || t('undated')}</b> {r.d.date.slice(0, 10)}</span>
            <select className="field" value={r.pick} onChange={e => setReview(review.map((x, j) => j === i ? { ...x, pick: e.target.value } : x))}>
              <option value="">{t('notPlaced')}</option>{r.c.map(c => <option key={c.id} value={c.id}>{[c.name, country(c.cc, s.lang), t(`t_${c.tier}`)].filter(Boolean).join(' · ')}</option>)}</select></label>)}
          <button className="btn primary" onClick={saveReview}>{t('saveN')}</button></div>
      : <div className={`drop ${over ? 'over' : ''}`} onDragOver={e => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={drop}>
          <h3>{t('importTitle')}</h3><p>{t('importHint')}</p>
          <div className="row">
            <label className="btn primary">{busy ? t('loading') : t('choose')}<input className="sr" type="file" multiple accept=".fit,.uddf,.xml,.ssrf,.csv,.zip,.gz,.json" disabled={busy}
              onChange={e => { const l = [...e.target.files ?? []]; e.target.value = ''; if (l.length) void take(l) }} /></label>
            <button className="btn" onClick={() => setEdit({})}>{t('addManual')}</button>
          </div></div>}

    {sorted.length > 0 && <>
      <label className="check"><input type="checkbox" checked={s.route} onChange={e => s.set({ route: e.target.checked })} /><span><b>{t('route')}</b></span></label>
      <ol className="dives">{sorted.map(d => {
        const x = d.siteId ? s.byId.get(d.siteId) : undefined, lat = d.lat ?? x?.lat, lon = d.lon ?? x?.lon, placed = validCoord(lat, lon)
        return <li key={d.id}>
          <button className="go" onClick={() => placed ? s.go(lat!, lon!, 11) : setEdit(d)}>
            <time dateTime={d.date}>{new Date(d.date.slice(0, 10) + 'T12:00').toLocaleDateString(s.lang, { day: 'numeric', month: 'short', year: 'numeric' })}</time>
            <b>{d.name || t('undated')}</b><small>{[x ? country(x.cc, s.lang) : placed ? '' : t('notPlaced'), d.duration && `${d.duration} min`].filter(Boolean).join(' · ')}</small>
            <i className="snd">{d.maxDepth?.toLocaleString(s.lang)}</i></button>
          <button className="icon" onClick={() => setEdit(d)} aria-label={`${t('editDive')}: ${d.name}`}>⋯</button></li>
      })}</ol>
      <h3>{t('exportT')}</h3><p className="note">{t('backupHint')}</p>
      <div className="row">
        <button className="btn primary" onClick={() => saveFile(`diveglobe-${day}.json`, JSON.stringify({ app: 'diveglobe', v: 1, dives: s.dives, custom: s.custom }), 'application/json')}>{t('backup')}</button>
        <button className="btn" onClick={() => saveFile(`diveglobe-${day}.uddf`, toUDDF(s.dives), 'application/xml')}>UDDF</button>
        <button className="btn" onClick={() => saveFile(`diveglobe-${day}.csv`, '﻿' + toCSV(s.dives), 'text/csv')}>CSV</button>
      </div></>}

    <div className="row"><button className="btn" onClick={pickPlace}>{t('addSite')}</button></div>
    {adding && <form className="review" onSubmit={addPlace}><label><span>{t('siteName')}</span><input className="field" name="n" required autoFocus maxLength={80} /></label>
      <div className="row"><button className="btn primary">{t('save')}</button><button type="button" className="btn" onClick={() => setAdding(null)}>{t('cancel')}</button></div></form>}
    <p className="note">{t('privacy')}</p>
    {edit && <DiveForm initial={edit} onClose={() => setEdit(null)} />}
  </Panel>
}
