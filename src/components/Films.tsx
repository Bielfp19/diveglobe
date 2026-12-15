import { useEffect, useMemo, useState } from 'react'
import { Clapperboard } from 'lucide-react'
import { country, useStore, useT } from '../store'
import { commonName, loadZones, zoneName, type Zone } from '../lib/data'
import { areas, areaZone, gather, type Cut } from '../lib/cuts'
import { byRarity } from '../lib/cards'
import { useSpecies } from './Species'
import { Band } from './Panel'

interface Place { key: string; label: string; cut: Cut; n: number }

/** Pelis a la carta: de todo, de un país, de una zona o de un punto; y, si se quiere, solo con un animal (todas las veces que salió el tiburón ballena). */
export function Films() {
  const s = useStore(), t = useT(), { ready, find } = useSpecies(), [zones, setZones] = useState<Zone[]>([]), [where, setWhere] = useState('all'), [sp, setSp] = useState('')
  useEffect(() => { loadZones().then(setZones).catch(() => {}) }, [])
  const places = useMemo(() => {
    const ids = (l: { id: string }[]) => l.map(d => d.id), loose = (ok: (cc: string, id: string) => boolean) => [...new Set(s.media.flatMap(m => m.siteId && !m.diveId && ok(s.byId.get(m.siteId)?.cc ?? '', m.siteId) ? [m.siteId] : []))]
    const ccOf = (siteId?: string) => siteId ? s.byId.get(siteId)?.cc ?? '' : '', count = (c: Cut) => gather(c, s.dives, s.media, s.byId).media.length, top = (l: Place[], max: number) => l.filter(p => p.n > 1).sort((a, b) => b.n - a.n).slice(0, max)
    const all: Place = { key: 'all', label: t('filmsAll'), cut: { dives: ids(s.dives), loose: true }, n: 0 }; all.n = count(all.cut)
    const ccs = [...new Set(s.dives.map(d => ccOf(d.siteId)).filter(Boolean))], byCc = ccs.length > 1 ? top(ccs.map(cc => { const name = country(cc, s.lang) || cc, cut: Cut = { dives: ids(s.dives.filter(d => ccOf(d.siteId) === cc)), loose: loose(x => x === cc), title: name }; return { key: 'cc' + cc, label: name, cut, n: count(cut) } }), 8) : []
    const zs = top(areas(s.dives, s.byId).filter(a => a.sites.length > 1).map(a => { const z = areaZone(a, zones), name = z ? zoneName(z, s.lang) : s.byId.get(a.sites[0])?.name ?? '', cut: Cut = { dives: ids(a.dives), loose: a.sites, title: name }; return { key: 'z' + a.key, label: name, cut, n: count(cut) } }), 8)
    const sites = [...new Set(s.dives.flatMap(d => d.siteId ? [d.siteId] : []))], spots = top(sites.map(id => { const name = s.byId.get(id)?.name ?? '', cut: Cut = { dives: ids(s.dives.filter(d => d.siteId === id)), loose: [id], title: name }; return { key: 'p' + id, label: name, cut, n: count(cut) } }), 10)
    // una zona con el mismo nombre que su país o que un punto no aporta nada
    const seen = new Set([...byCc, ...spots].map(p => p.label)); return [all, ...byCc, ...zs.filter(z => z.label && !seen.has(z.label)), ...spots]
  }, [s.dives, s.media, s.byId, zones, s.lang])
  const place = places.find(p => p.key === where) ?? places[0]
  const beasts = useMemo(() => {
    if (!ready) return []; const n = new Map<string, number>(); for (const m of gather(place.cut, s.dives, s.media, s.byId).media) for (const x of new Set(m.seen ?? [])) n.set(x, (n.get(x) ?? 0) + 1)
    return [...n].map(([sci, k]) => ({ sci, k, sp: find(sci) })).sort((a, b) => byRarity(a.sp, b.sp) || b.k - a.k).slice(0, 18)
  }, [place, ready, s.media])
  const cut: Cut = { ...place.cut, sp: beasts.some(b => b.sci === sp) ? sp : undefined }, n = useMemo(() => gather(cut, s.dives, s.media, s.byId).media.length, [place, sp, beasts])
  if (place.n < 2) return null
  return <Band k={2} className="films"><h3>{t('filmsT')}</h3><p className="note">{t('filmsHint')}</p>
    <div className="pills" role="group" aria-label={t('filmsWhere')}>{places.map(p => <button key={p.key} aria-pressed={p.key === place.key} onClick={() => setWhere(p.key)}>{p.label}<small>{p.n}</small></button>)}</div>
    {beasts.length > 0 && <div className="pills" role="group" aria-label={t('filmsWith')}><button aria-pressed={!cut.sp} onClick={() => setSp('')}>{t('filmsAny')}</button>{beasts.map(b => <button key={b.sci} aria-pressed={cut.sp === b.sci} onClick={() => setSp(b.sci)}>{commonName(b.sp, s.lang) ?? b.sci}<small>{b.k}</small></button>)}</div>}
    <button className="btn primary" disabled={!n} onClick={() => s.set({ reel: cut })}><Clapperboard />{t('filmsGo')} <small>{n} {t('filmsN')}</small></button>
  </Band>
}
