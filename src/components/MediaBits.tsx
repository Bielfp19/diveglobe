import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Camera, Link2, MapPin, Play, Smartphone, Trash2, X } from 'lucide-react'
import { placeLine, useStore, useT } from '../store'
import { isPhoto, isVideo, readMeta, type Meta } from '../lib/mediaMeta'
import { nearest, placeAll, sessions, suggest, tripSites, type Why } from '../lib/placeMedia'
import { linkMeta, linkPreview, linksOn, readShare, storeLink, type Item, type Shared } from '../lib/remote'
import { loadZones, zoneName, type Zone } from '../lib/data'
import { zoneKm, zoneSites } from '../lib/zones'
import { km } from '../lib/geo'
import { CloudError } from '../lib/cloud'
import { storeFile, thumbUrl } from '../lib/media'
import { twinOf } from '../lib/twins'
import { askSite } from '../lib/wanted'
import { askLater } from '../account'
import { GoogleButton, useGate } from './Account'
import type { Dive, Media, Site } from '../types'

/** Añadir fotos y vídeos: del aparato o de un enlace compartido. Sea desde donde sea, luego se elige (o se reconoce) la inmersión. */
export function MediaButton({ siteId, diveId, primary }: { siteId?: string; diveId?: string; primary?: boolean }) {
  const s = useStore(), t = useT(), [open, setOpen] = useState(false), gate = useGate(), cloud = linksOn && s.net !== 'off'
  const device = <label className="btn"><Smartphone />{t('fromDevice')}<input className="sr" type="file" multiple accept="image/*,video/*,.lrv,.360,.heic" onChange={e => { const files = [...e.target.files ?? []]; e.target.value = ''; if (files.length) { setOpen(false); s.set({ incoming: { files, siteId, diveId } }) } }} /></label>
  return <div className="addm">
    <button className={`btn ${primary ? 'primary' : ''}`} aria-expanded={open} onClick={() => setOpen(!open)} title={t('addMedia')}><Camera />{t('mediaS')}</button>
    {open && <div className="addm-menu">
      {gate ? <><p className="note">{t('mediaIn')}</p><GoogleButton /></>
        : !cloud ? device
        : <><div className="pick best"><h4><Link2 aria-hidden="true" />{t('linkBtn')}<em className="rec">{t('recT')}</em></h4><p className="note">{t('linkBest')}</p><LinkForm siteId={siteId} diveId={diveId} onDone={() => setOpen(false)} /></div>
          <div className="pick">{device}<p className="note">{t('deviceOnly')}</p></div></>}
    </div>}
  </div>
}

/** Cómo sacar el enlace en cada app: lo justo para no tener que buscarlo. */
const LinkHow = () => { const t = useT(); return <details className="linkhow"><summary>{t('linkHow')}</summary><p>{t('linkHowGp')}</p><p>{t('linkHowGg')}</p></details> }

/** Pegar el enlace compartido de un álbum de Google Fotos o de GoPro. Lo que traiga se revisa como cualquier otra foto. */
export function LinkForm({ siteId, diveId, onDone }: { siteId?: string; diveId?: string; onDone?: () => void }) {
  const s = useStore(), t = useT(), [u, setU] = useState('')
  const go = (e: FormEvent) => { e.preventDefault(); const x = u.trim(); if (!x) return; setU(''); onDone?.(); s.set({ incoming: { files: [], urls: [x], siteId, diveId } }) }
  return <form className="linkin" onSubmit={go}><input className="field" type="url" inputMode="url" value={u} onChange={e => setU(e.target.value)} placeholder="https://gopro.com/v/…" aria-label={t('linkAsk')} required /><button className="btn primary">{t('linkGo')}</button><LinkHow /></form>
}

export function MediaGrid({ items, site }: { items: Media[]; site?: Site }) {
  const s = useStore(), t = useT(), [sure, setSure] = useState('')
  if (!items.length) return null
  return <ul className="shots">{items.map((m, i) => <li key={m.id}>
    <button type="button" className="shot" onClick={() => s.set({ dip: { site, media: items, start: i } })} aria-label={`${m.kind === 'video' ? 'Vídeo' : 'Foto'} ${m.taken?.slice(0, 10) ?? ''}`}>{m.thumb ? <img src={thumbUrl(m.thumb)} alt="" loading="lazy" /> : <i className="noimg" />}{m.kind === 'video' && <Play className="pl" />}</button>
    <button type="button" className={`kill ${sure === m.id ? 'sure' : ''}`} onBlur={() => setSure('')} onClick={() => sure === m.id ? void s.removeMedia(m.id) : setSure(m.id)} aria-label={t(sure === m.id ? 'removeSure' : 'remove')}><Trash2 size={15} />{sure === m.id && t('removeSure')}</button></li>)}</ul>
}

function SitePick({ near, reason, onPick, onWant, canWant }: { near: Site[]; reason: (site: Site) => string; onPick: (s: Site) => void; onWant: (name: string, lat?: number, lon?: number) => void; canWant: boolean }) {
  const s = useStore(), t = useT(), [q, setQ] = useState(''), [lat, setLat] = useState(''), [lon, setLon] = useState(''), list = q.trim().length > 1 ? s.search(q, 30) : near
  return <div className="sitepick"><input className="field" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={t('pickSite')} aria-label={t('pickSite')} />
    {list.length > 0 && <div className="hints">{list.map(x => <button type="button" key={x.id} onClick={() => onPick(x)}><i className={`dot ${x.tier}`} />{x.name}<small>{q.trim().length > 1 ? placeLine(x, s.lang) : reason(x)}</small></button>)}</div>}{!list.length && q.trim().length <= 1 && <p className="note">{t('photoNoSites')}</p>}{!canWant && <div><label>{t('photoLat')}<input className="field" type="number" min="-90" max="90" value={lat} onChange={e => setLat(e.target.value)} /></label><label>{t('photoLon')}<input className="field" type="number" min="-180" max="180" value={lon} onChange={e => setLon(e.target.value)} /></label></div>}<button type="button" className="btn" disabled={q.trim().length < 2 || (!canWant && (!lat || !lon || Math.abs(Number(lat)) > 90 || Math.abs(Number(lon)) > 180))} onClick={() => onWant(q.trim(), canWant ? undefined : Number(lat), canWant ? undefined : Number(lon))}>{t('wantBtn')}</button></div>
}

/** Un rato de archivos que van juntos: el mismo día, sin huecos de más de una hora y, si hay GPS, del mismo punto.
 *  `diveId`: la inmersión a la que van; si no hay, `make` la crea al guardar en `siteId`. `rec`: la que propone el sistema. */
interface Group { key: string; idx: number[]; day?: string; from?: string; to?: string; lat?: number; lon?: number; siteId?: string; diveId?: string; make: boolean; skip: boolean; why: Why | 'set'; rec?: string; gps: boolean }
/** Lo que llega: un archivo del aparato o un elemento de un enlace compartido. */
type Entry = { f: File; video: boolean } | { s: Shared; it: Item; video: boolean }
const later = (t: string, sec: number) => sec && t.length > 10 ? new Date(Date.parse(t.slice(0, 19) + 'Z') + sec * 1000).toISOString().slice(0, 19) : t

/** Revisión antes de guardar: cada rato de archivos con la inmersión que le toca (propuesta, y se puede cambiar) o una nueva. */
export function MediaReview() {
  const s = useStore(), t = useT(), inc = s.incoming!, ref = useRef<HTMLDialogElement>(null)
  const files = useMemo(() => inc.files.filter(f => isVideo(f) || isPhoto(f)), [inc]), [entries, setEntries] = useState<Entry[] | null>(inc.urls?.length ? null : files.map(f => ({ f, video: isVideo(f) })))
  const [metas, setMetas] = useState<Meta[]>([]), [groups, setGroups] = useState<Group[]>([]), [read, setRead] = useState(0), [done, setDone] = useState<number | null>(null), [edit, setEdit] = useState(''), [bad, setBad] = useState<string[]>([]), [fail, setFail] = useState(''), [had, setHad] = useState(0), [joined, setJoined] = useState(0), [shift, setShift] = useState(0)
  const [zones, setZones] = useState<Zone[]>([])
  useEffect(() => { void loadZones().then(setZones).catch(() => {}) }, [])
  const urls = useMemo(() => (entries ?? []).map(e => 'f' in e ? e.video ? '' : URL.createObjectURL(e.f) : linkPreview(e.s.from, e.it)), [entries])
  useEffect(() => { ref.current?.showModal() }, [])
  useEffect(() => () => urls.forEach(u => u.startsWith('blob:') && URL.revokeObjectURL(u)), [urls])
  // primero se leen los enlaces; lo que ya estaba guardado no se repite
  useEffect(() => {
    if (entries) return; let ok = true
    void (async () => {
      const mine = useStore.getState().media, out: Entry[] = files.map(f => ({ f, video: isVideo(f) })), have = new Set(mine.flatMap(m => m.link ? [m.link.share + ' ' + m.link.item] : [])), joins: Media[] = []; let old = 0
      for (const u of inc.urls ?? []) try {
        const sh = await readShare(u)
        for (const it of sh.items) {
          if (have.has(sh.share + ' ' + it.id)) { old++; continue }
          // ya subido desde el aparato: se le pone el enlace y desde ahora se ve en todas partes
          const twin = twinOf(mine.filter(m => !joins.includes(m)), it); if (twin) { joins.push(twin); const l = await storeLink(sh, it, twin.taken, {}); await useStore.getState().saveMedia([{ ...twin, link: l.link, thumb: twin.thumb ?? l.thumb }]); continue }
          out.push({ s: sh, it, video: it.kind === 'video' })
        }
      } catch (e) { if (ok) setFail(e instanceof CloudError ? e.code === 'signed-out' ? 'linkOut' : e.code === 'link' ? 'linkBad' : 'linkFail' : 'linkFail'); return }
      if (ok) { setHad(old); setJoined(joins.length); setEntries(out) }
    })()
    return () => { ok = false }
  }, [])
  useEffect(() => {
    if (!entries) return; let ok = true
    void (async () => {
      let ms: Meta[] = new Array(entries.length), n = 0
      // de cuatro en cuatro: los de GoPro leen su lugar del original, en la nube
      for (let i = 0; i < entries.length; i += 4) await Promise.all(entries.slice(i, i + 4).map(async (e, j) => { ms[i + j] = 'f' in e ? await readMeta(e.f) : await linkMeta(e.s, e.it); if (ok) setRead(++n) }))
      if (!ok) return
      const st = useStore.getState(), all = [...st.custom, ...st.sites], fixed = inc.diveId ? st.dives.find(d => d.id === inc.diveId) : undefined
      setShift(0)
      const dur = (i: number) => { const e = entries[i]; return 'it' in e ? e.it.dur ?? 0 : 0 }
      let list: Group[]
      if (fixed) list = [{ key: 'set', idx: entries.map((_, i) => i), day: fixed.date.slice(0, 10), siteId: fixed.siteId, diveId: fixed.id, make: false, skip: false, why: 'set', gps: false }]
      else {
        const placed = placeAll(ms, st.dives, all), part = sessions(ms.map(m => m.taken)), g = new Map<string, Group>()
        ms.forEach((m, i) => {
          const p = placed[i], day = m.taken?.slice(0, 10), gps = p.how === 'gps' || p.how === 'near' ? p.siteId : undefined
          const k = [day ?? '', part[i], p.how === 'time' ? p.diveId : '', gps ?? ''].join('|'), o = g.get(k), end = m.taken && later(m.taken, dur(i))
          if (!o) { g.set(k, { key: k, idx: [i], day, from: m.taken, to: end, lat: m.lat, lon: m.lon, siteId: gps ?? inc.siteId, make: false, skip: false, why: 'new', gps: !!gps }); return }
          o.idx.push(i); if (m.taken && (!o.from || m.taken < o.from)) o.from = m.taken; if (end && (!o.to || end > o.to)) o.to = end; if (o.lat === undefined && m.lat !== undefined) { o.lat = m.lat; o.lon = m.lon }
        })
        list = [...g.values()].sort((a, b) => (a.from ?? '~').localeCompare(b.from ?? '~'))
        for (const x of list) { const r = suggest(x.from, x.to, x.siteId, st.dives); x.why = r.why; x.rec = r.dive?.id; if (r.dive) { x.diveId = r.dive.id; x.siteId = r.dive.siteId ?? x.siteId } else x.make = !!x.day }
      }
      setMetas(ms); setGroups(list)
    })()
    return () => { ok = false }
  }, [entries])
  const up = (k: string, p: Partial<Group>) => setGroups(gs => gs.map(g => g.key === k ? { ...g, ...p } : g))
  const want = async (g: Group, name: string, lat = g.lat, lon = g.lon) => {
    if (lat === undefined || lon === undefined) return
    const site: Site = { id: 'u' + crypto.randomUUID(), name: name.slice(0, 120), lat: +lat.toFixed(5), lon: +lon.toFixed(5), tier: 'custom', type: null, cc: '', depth: null, diff: 0, src: 'custom', alt: [], also: [], approx: true }
    await s.addSite(site)
    if (s.acct) { s.set({ wanted: { ...useStore.getState().wanted, [site.id]: { siteId: site.id, name: site.name, status: 'pending' } } }); void askSite(site, '', 'pin', askLater) }
    up(g.key, { siteId: site.id }); setEdit('')
  }
  const pickDive = (g: Group, id: string) => { const d = s.dives.find(x => x.id === id); if (d) up(g.key, { diveId: d.id, siteId: d.siteId ?? g.siteId, make: false }) }
  async function save() {
    let n = 0; setDone(0); const fail: string[] = [], keep: Media[] = [], made: string[] = []
    for (const g of groups) {
      if (g.skip) continue
      let diveId = g.diveId; const site = g.siteId ? s.byId.get(g.siteId) : undefined
      const existing = diveId && s.dives.find(d => d.id === diveId)
      if (existing && site && existing.siteId !== site.id) await s.saveDives([{ ...existing, siteId: site.id, lat: site.lat, lon: site.lon }])
      if (!diveId && g.make) { if (!site || !g.day) continue; const d: Dive = { id: crypto.randomUUID(), date: (g.from ?? g.day).slice(0, 16), name: site.name, siteId: site.id, lat: site.lat, lon: site.lon, species: [], source: 'manual' }; await s.saveDives([d]); diveId = d.id; made.push(d.id) }
      if (!diveId && !site) continue
      for (const i of g.idx) { const e = entries![i]; try { const m = 'f' in e ? await storeFile(e.f, metas[i], { siteId: g.siteId, diveId }) : await storeLink(e.s, e.it, metas[i].taken, { siteId: g.siteId, diveId }); keep.push(m); await useStore.getState().saveMedia([m]) } catch { fail.push('f' in e ? e.f.name : e.s.title || e.it.id) } setDone(++n) }
    }
    if (fail.length) return setBad(fail)
    // inmersión nueva: se abre para completarla (profundidad, compañero…)
    if (made.length) { s.set({ ok: Date.now() }); close(); return s.openDive(made[0], true) }
    // con dos tomas o un vídeo ya hay película: se monta sola
    const film = [...new Set(keep.map(m => m.diveId))].filter((x): x is string => !!x).slice(0, 20); if (film.length && !s.guide && keep.filter(m => m.diveId).length + keep.filter(m => m.diveId && m.kind === 'video').length > 1) { close(); s.openDive(film[0]); return s.set({ reel: { dives: film } }) }
    s.set({ ok: Date.now() }); close(); if (!inc.siteId && !inc.diveId) { const n = new Map<string, number>(); for (const m of keep) if (m.siteId) n.set(m.siteId, (n.get(m.siteId) ?? 0) + 1); const x = s.byId.get([...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ''); if (x) s.select(x) }
  }
  const close = () => ref.current?.close(), live = groups.filter(g => !g.skip), total = live.filter(g => g.diveId || g.siteId).reduce((a, g) => a + g.idx.length, 0), waiting = live.some(g => !g.diveId && !g.siteId)
  const proposals = (g: Group) => {
    if (g.lat === undefined || g.lon === undefined) return { sites: [] as Site[], zone: undefined as Zone | undefined }
    const all = [...s.custom, ...s.sites], close = nearest(g.lat, g.lon, all, new Set()).sort((a, b) => a.k - b.k).slice(0, 5).map(x => x.s)
    if (close.length) return { sites: close, zone: undefined }
    const zone = zones.filter(z => km(g.lat!, g.lon!, z.lat, z.lon) <= zoneKm(z)).sort((a, b) => zoneKm(a) - zoneKm(b))[0]
    return { sites: zone ? zoneSites(zone, all).sort((a, b) => km(g.lat!, g.lon!, a.lat, a.lon) - km(g.lat!, g.lon!, b.lat, b.lon)).slice(0, 5) : [], zone }
  }
  const day = (d: string) => new Date(d.slice(0, 10) + 'T12:00').toLocaleDateString(s.lang, { dateStyle: 'medium' }), hm = (x?: string) => x && x.length > 10 ? x.slice(11, 16) : ''
  const note = (g: Group) => g.diveId ? g.diveId === g.rec ? t(`why_${g.why}` as 'why_time') : '' : !g.day ? t('why_nodate') : !g.make ? '' : !g.siteId ? t('why_pick') : g.gps ? t('why_gps') : t('why_new')
  return <dialog ref={ref} className="modal slate" onClose={() => s.set({ incoming: null })} aria-label={t('addMedia')}><div className="review2">
    <header className="mh"><h2>{t('addMedia')}</h2><button className="icon" onClick={close} aria-label={t('close')}><X /></button></header>
    {bad.length > 0 ? <div className="msg"><p>{t('badMedia')}:</p><p>{bad.join(', ')}</p></div>
      : fail ? <p className="msg">{t(fail as 'linkBad')}</p>
      : !entries ? <p role="status">{t('linkReading')}</p>
      : !entries.length ? <p className="msg">{joined ? `${joined} ${t('linkJoined')}` : t(had ? 'linkAll' : 'badMedia')}</p>
      : !groups.length ? <p role="status">{t('reading')} {read} / {entries.length}</p>
      : done !== null ? <p role="status">{t('saving')} {done} / {total}<progress max={total} value={done} /></p>
      : <>{(shift !== 0 || had > 0 || joined > 0) && <p className="note">{[shift ? `${t('clockFix')} (${shift > 0 ? '+' : ''}${shift} h)` : '', had ? `${had} ${t('skipped')}` : '', joined ? `${joined} ${t('linkJoined')}` : ''].filter(Boolean).join('. ')}</p>}{groups.map(g => {
        const x = g.siteId ? s.byId.get(g.siteId) : undefined, same = g.day ? s.dives.filter(v => v.date.slice(0, 10) === g.day).sort((a, b) => a.date.localeCompare(b.date)) : []
        const d = g.diveId ? s.dives.find(v => v.id === g.diveId) : undefined, shown = d && !same.includes(d) ? [...same, d] : same, others = s.dives.filter(v => !shown.includes(v)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 300), why = note(g)
        return <section key={g.key} className={g.skip ? 'off' : ''}>
          <div className="strip">{g.idx.slice(0, 6).map(i => urls[i] ? <span key={i} className={entries![i].video ? 'vid2' : undefined}><img src={urls[i]} alt="" referrerPolicy="no-referrer" />{entries![i].video && <Play />}</span> : <i key={i} className="vid"><Play /></i>)}{g.idx.length > 6 && <b>+{g.idx.length - 6}</b>}</div>
          <p><b>{g.day ? day(g.day) : t('noDate')}</b> <span>{[g.idx.length + ' ' + t(g.idx.length === 1 ? 'file1' : 'files'), hm(g.from) && (hm(g.to) && hm(g.to) !== hm(g.from) ? `${hm(g.from)}–${hm(g.to)}` : hm(g.from))].filter(Boolean).join(', ')}</span></p>
          {g.why === 'set' ? <p className="note">{t('why_set')} <b>{d?.name}</b></p> : !g.skip && <fieldset className="pickdive"><legend>{t('whichDive')}</legend>
            {shown.map(v => <label key={v.id} className="check"><input type="radio" name={'d' + g.key} checked={g.diveId === v.id} onChange={() => pickDive(g, v.id)} /><span><b>{v.name || t('undated')}</b>{[same.includes(v) ? '' : day(v.date), hm(v.date)].filter(Boolean).map(y => ` · ${y}`).join('')}{g.rec === v.id && <em className="rec">{t('suggested')}</em>}</span></label>)}
            {g.day ? <label className="check"><input type="radio" name={'d' + g.key} checked={!g.diveId && g.make} onChange={() => up(g.key, { diveId: undefined, make: true })} /><span><b>{t('newDive')}</b>{!g.rec && <em className="rec">{t('suggested')}</em>}</span></label>
              : <label className="check"><input type="radio" name={'d' + g.key} checked={!g.diveId} onChange={() => up(g.key, { diveId: undefined, make: false })} /><span><b>{t('onlySite')}</b></span></label>}
            {others.length > 0 && <select className="field" value="" onChange={e => e.target.value && pickDive(g, e.target.value)} aria-label={t('otherDive')}><option value="">{t('otherDive')}</option>{others.map(v => <option key={v.id} value={v.id}>{day(v.date)} · {v.name}</option>)}</select>}
          </fieldset>}
          {why && <p className="note">{why}</p>}
          {!g.skip && (x && edit !== g.key ? <p className="where"><MapPin aria-hidden="true" /><b>{x.name}</b><span>{placeLine(x, s.lang)}</span><button className="link" onClick={() => setEdit(g.key)}>{t('impOther')}</button></p> : <SitePick near={proposals(g).sites} canWant={g.lat !== undefined && g.lon !== undefined} onWant={(name, lat, lon) => void want(g, name, lat, lon)} reason={site => { const z = proposals(g).zone; if (z) return `${t('photoZone')} ${zoneName(z, s.lang)}`; const m = Math.round(km(g.lat!, g.lon!, site.lat, site.lon) * 1000); return t('photoDistance').replace('{m}', m.toLocaleString(s.lang)) }} onPick={p => { setEdit(''); up(g.key, { siteId: p.id }) }} />)}
          {g.why !== 'set' && <label className="check"><input type="checkbox" checked={g.skip} onChange={e => up(g.key, { skip: e.target.checked })} /><span>{t('skip')}</span></label>}
        </section> })}
        <div className="row stick"><button className="btn primary" disabled={!total || waiting} onClick={save}>{t('keepN')} ({total})</button><button className="btn" onClick={close}>{t('cancel')}</button></div></>}
  </div></dialog>
}
