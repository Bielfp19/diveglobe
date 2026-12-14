import { useEffect, useMemo, useRef, useState } from 'react'
import { Camera, Play, Trash2, X } from 'lucide-react'
import { useStore, useT } from '../store'
import { isPhoto, isVideo, readMeta, type Meta } from '../lib/mediaMeta'
import { nearest, placeAll, type How } from '../lib/placeMedia'
import { storeFile, thumbUrl } from '../lib/media'
import { km } from '../lib/geo'
import type { Dive, Media, Site } from '../types'

export function MediaButton({ siteId, diveId, primary }: { siteId?: string; diveId?: string; primary?: boolean }) {
  const t = useT(), set = useStore(s => s.set)
  return <label className={`btn ${primary ? 'primary' : ''}`} title={t('addMedia')}><Camera />{t('mediaS')}<input className="sr" type="file" multiple accept="image/*,video/*,.lrv,.360,.heic" onChange={e => { const files = [...e.target.files ?? []]; e.target.value = ''; if (files.length) set({ incoming: { files, siteId, diveId } }) }} /></label>
}

export function MediaGrid({ items, site }: { items: Media[]; site?: Site }) {
  const s = useStore(), t = useT(), [sure, setSure] = useState('')
  if (!items.length) return null
  return <ul className="shots">{items.map((m, i) => <li key={m.id}>
    <button className="shot" onClick={() => s.set({ dip: { site, media: items, start: i } })} aria-label={`${m.kind === 'video' ? 'Vídeo' : 'Foto'} ${m.taken?.slice(0, 10) ?? ''}`}>{m.thumb ? <img src={thumbUrl(m.thumb)} alt="" loading="lazy" /> : <i className="noimg" />}{m.kind === 'video' && <Play className="pl" />}</button>
    <button className={`kill ${sure === m.id ? 'sure' : ''}`} onBlur={() => setSure('')} onClick={() => sure === m.id ? void s.removeMedia(m.id) : setSure(m.id)} aria-label={t(sure === m.id ? 'removeSure' : 'remove')}><Trash2 size={15} />{sure === m.id && t('removeSure')}</button></li>)}</ul>
}

function SitePick({ near, onPick }: { near: Site[]; onPick: (s: Site) => void }) {
  const s = useStore(), t = useT(), [q, setQ] = useState(''), list = q.trim().length > 1 ? s.search(q, 6) : near
  return <div className="sitepick"><input className="field" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={t('pickSite')} aria-label={t('pickSite')} />
    {list.length > 0 && <div className="hints">{list.map(x => <button type="button" key={x.id} onClick={() => onPick(x)}><i className={`dot ${x.tier}`} />{x.name}</button>)}</div>}</div>
}

interface Group { key: string; siteId?: string; diveId?: string; how: How | 'set'; day?: string; idx: number[]; lat?: number; lon?: number; make: boolean; skip: boolean }

/** Revisión antes de guardar: muestra dónde cree que se hizo cada foto y por qué. Nada se asigna a ciegas. */
export function MediaReview() {
  const s = useStore(), t = useT(), inc = s.incoming!, ref = useRef<HTMLDialogElement>(null)
  const files = useMemo(() => inc.files.filter(f => isVideo(f) || isPhoto(f)), [inc]), [metas, setMetas] = useState<Meta[]>([]), [groups, setGroups] = useState<Group[]>([]), [read, setRead] = useState(0), [done, setDone] = useState<number | null>(null), [edit, setEdit] = useState(''), [bad, setBad] = useState<string[]>([])
  const urls = useMemo(() => files.map(f => isVideo(f) ? '' : URL.createObjectURL(f)), [files])
  useEffect(() => { ref.current?.showModal(); return () => urls.forEach(u => u && URL.revokeObjectURL(u)) }, [])
  useEffect(() => {
    let ok = true
    void (async () => {
      const ms: Meta[] = []; for (const f of files) { ms.push(await readMeta(f)); if (!ok) return; setRead(ms.length) }
      const st = useStore.getState(), all = [...st.custom, ...st.sites], g = new Map<string, Group>()
      const placed = inc.siteId || inc.diveId ? ms.map(() => ({ siteId: inc.siteId, diveId: inc.diveId, how: 'set' as const })) : placeAll(ms, st.dives, all)
      placed.forEach((p, i) => {
        const m = ms[i], day = m.taken?.slice(0, 10), spot = p.siteId || p.diveId ? '' : m.lat !== undefined ? `${m.lat.toFixed(2)},${m.lon!.toFixed(2)}` : '', k = [p.siteId, p.diveId, inc.siteId || inc.diveId ? '' : day, spot].join('|'), o = g.get(k)
        if (o) o.idx.push(i); else g.set(k, { key: k, ...p, day, idx: [i], lat: m.lat, lon: m.lon, make: false, skip: false })
      })
      const list = [...g.values()].sort((a, b) => (a.how === 'none' ? 0 : 1) - (b.how === 'none' ? 0 : 1) || (a.day ?? '').localeCompare(b.day ?? ''))
      for (const x of list) x.make = !!x.siteId && !x.diveId && !!x.day && !st.dives.some(d => d.siteId === x.siteId && d.date.slice(0, 10) === x.day)
      setMetas(ms); setGroups(list)
    })()
    return () => { ok = false }
  }, [files])
  const up = (k: string, p: Partial<Group>) => setGroups(groups.map(g => g.key === k ? { ...g, ...p } : g))
  const choose = (g: Group, x: Site) => { setEdit(''); const d = s.dives.filter(d => d.siteId === x.id && d.date.slice(0, 10) === g.day); up(g.key, { siteId: x.id, diveId: d.length === 1 ? d[0].id : undefined, make: !!g.day && !d.length }) }
  async function save() {
    let n = 0; setDone(0); const fail: string[] = [], keep: Media[] = []
    for (const g of groups) {
      if (g.skip || (!g.siteId && !g.diveId)) continue
      let diveId = g.diveId; const site = g.siteId ? s.byId.get(g.siteId) : undefined
      if (g.make && site && g.day) { const first = g.idx.map(i => metas[i].taken).filter(Boolean).sort()[0], d: Dive = { id: crypto.randomUUID(), date: first!.slice(0, 16), name: site.name, siteId: site.id, lat: site.lat, lon: site.lon, species: [], source: 'manual' }; await s.saveDives([d]); diveId = d.id }
      for (const i of g.idx) { try { const m = await storeFile(files[i], metas[i], { siteId: g.siteId, diveId }); keep.push(m); await useStore.getState().saveMedia([m]) } catch { fail.push(files[i].name) } setDone(++n) }
    }
    if (fail.length) return setBad(fail)
    // con dos tomas o un vídeo ya hay película: se monta sola
    const film = [...new Set(keep.map(m => m.diveId))].filter((x): x is string => !!x).slice(0, 20); if (film.length && !s.guide && keep.filter(m => m.diveId).length + keep.filter(m => m.diveId && m.kind === 'video').length > 1) { close(); s.openDive(film[0]); return s.set({ reel: film }) }
    s.set({ ok: Date.now() }); close(); if (!inc.siteId && !inc.diveId) { const n = new Map<string, number>(); for (const m of keep) if (m.siteId) n.set(m.siteId, (n.get(m.siteId) ?? 0) + 1); const x = s.byId.get([...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ''); if (x) s.select(x) }
  }
  const close = () => ref.current?.close(), total = groups.filter(g => !g.skip && (g.siteId || g.diveId)).reduce((a, g) => a + g.idx.length, 0), waiting = groups.some(g => !g.skip && !g.siteId && !g.diveId)
  const nearTo = (g: Group) => g.lat === undefined ? [] : nearest(g.lat, g.lon!, [...s.custom, ...s.sites], new Set(), 25).slice(0, 5).map(x => x.s)
  return <dialog ref={ref} className="modal slate" onClose={() => s.set({ incoming: null })} aria-label={t('addMedia')}><div className="review2">
    <header className="mh"><h2>{t('addMedia')}</h2><button className="icon" onClick={close} aria-label={t('close')}><X /></button></header>
    {bad.length > 0 ? <div className="msg"><p>{t('badMedia')}:</p><p>{bad.join(', ')}</p></div>
      : !files.length ? <p className="msg">{t('badMedia')}</p>
      : !groups.length ? <p role="status">{t('reading')} {read} / {files.length}</p>
      : done !== null ? <p role="status">{t('saving')} {done} / {total}<progress max={total} value={done} /></p>
      : <>{groups.map(g => { const d = g.diveId ? s.dives.find(x => x.id === g.diveId) : undefined, x = g.siteId ? s.byId.get(g.siteId) : undefined, place = x?.name ?? d?.name
        return <section key={g.key} className={g.skip ? 'off' : ''}>
          <div className="strip">{g.idx.slice(0, 6).map(i => urls[i] ? <img key={i} src={urls[i]} alt="" /> : <i key={i} className="vid"><Play /></i>)}{g.idx.length > 6 && <b>+{g.idx.length - 6}</b>}</div>
          <p><b>{place ?? t('whereT')}</b> <span>{[g.idx.length + ' ' + t(g.idx.length === 1 ? 'file1' : 'files'), g.day ? new Date(g.day + 'T12:00').toLocaleDateString(s.lang, { dateStyle: 'medium' }) : t('noDate')].join(', ')}</span></p>
          <p className="note">{t(`how_${g.siteId && g.how === 'none' ? 'set' : g.how}`)}{x && g.lat !== undefined && g.how === 'gps' ? ` (${Math.round(km(g.lat, g.lon!, x.lat, x.lon) * 1000)} m)` : ''}</p>
          {!g.skip && (!place || edit === g.key) && <SitePick near={nearTo(g)} onPick={p => choose(g, p)} />}
          {!g.skip && x && !g.diveId && g.day && !s.dives.some(d => d.siteId === x.id && d.date.slice(0, 10) === g.day) && <label className="check"><input type="checkbox" checked={g.make} onChange={e => up(g.key, { make: e.target.checked })} /><span>{t('alsoDive')}</span></label>}
          {g.how !== 'set' && <div className="row">{place && edit !== g.key && <button className="link" onClick={() => setEdit(g.key)}>{t('change')}</button>}<label className="check"><input type="checkbox" checked={g.skip} onChange={e => up(g.key, { skip: e.target.checked })} /><span>{t('skip')}</span></label></div>}
        </section> })}
        <div className="row"><button className="btn primary" disabled={!total || waiting} onClick={save}>{t('keepN')} ({total})</button><button className="btn" onClick={close}>{t('cancel')}</button></div></>}
  </div></dialog>
}
