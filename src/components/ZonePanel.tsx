import { useEffect, useMemo, useState } from 'react'
import { Shuffle } from 'lucide-react'
import { country, useStore, useT } from '../store'
import { commonName, loadSpecies, loadZones, zoneName, type Species, type Zone } from '../lib/data'
import { anyZone, spots, zoneCc, zoneSites } from '../lib/zones'
import { inkDate } from './Gear'
import { Band, Panel } from './Panel'

/** Ficha de zona: una isla, un cabo o un mar con nombre, sus mejores puntos, lo que se ve allí y lo que has buceado. */
export function ZonePanel({ zone }: { zone: Zone }) {
  const s = useStore(), t = useT(), [sp, setSp] = useState<Map<string, Species>>()
  const list = useMemo(() => zoneSites(zone, s.sites), [zone, s.sites]), cc = zoneCc(list)
  const ids = useMemo(() => new Set(list.map(x => x.id)), [list])
  const mine = s.net === 'out' ? [] : s.dives.filter(d => d.siteId && ids.has(d.siteId)).sort((a, b) => b.date.localeCompare(a.date))
  useEffect(() => { loadSpecies().then(m => setSp(new Map([...m.values()].map(x => [x.sci, x])))).catch(() => {}) }, [])
  // lo que más se ve, sumando los registros de todos los puntos de la zona
  const seen = useMemo(() => {
    const n = new Map<string, number>(); for (const x of list) for (const [sci, c] of x.sp ?? []) n.set(sci, (n.get(sci) ?? 0) + c)
    return [...n].sort((a, b) => b[1] - a[1]).flatMap(([sci]) => sp?.get(sci) ?? []).filter(x => x.photo).slice(0, 6)
  }, [list, sp])
  const other = async () => { const z = anyZone(spots(await loadZones(), s.sites), zone.q); if (z) s.openZone(z.z) }

  return <Panel title={zoneName(zone, s.lang)} className="zone" sub={<p className="lead">{cc && <>{country(cc, s.lang)}, </>}<b>{list.length.toLocaleString(s.lang)}</b> {t('zoneSites')}</p>}>
    {list.length > 0 && <Band k={2}><h3>{t('zoneBest')}</h3>
      <ul className="spots">{list.slice(0, 8).map(x => <li key={x.id}><button className="go" onClick={() => s.select(x)}><i className={`dot ${x.tier}`} aria-hidden="true" /><span><b>{x.name}</b><small>{[x.town, x.depth && `${x.depth} m`].filter(Boolean).join(', ')}</small></span></button></li>)}</ul></Band>}
    {seen.length > 0 && <Band k={3}><h3>{t('zoneSeen')}</h3>
      <div className="animals">{seen.map(x => <button key={x.id} onClick={() => { void s.seek(x).catch(() => {}); s.open('filters') }}><img src={x.photo} alt="" loading="lazy" title={x.by} /><span>{commonName(x, s.lang) ?? x.sci}</span></button>)}</div></Band>}
    {mine.length > 0 && <Band k={4}><h3>{t('zoneMine')} ({mine.length})</h3>
      <ul className="spots">{mine.slice(0, 6).map(d => <li key={d.id}><button className="go" onClick={() => s.openDive(d.id)}><span><b>{d.name || s.byId.get(d.siteId!)?.name}</b><small>{inkDate(d.date, s.lang)}</small></span></button></li>)}</ul></Band>}
    <Band k="note"><button className="btn" onClick={() => void other()}><Shuffle />{t('otherZone')}</button></Band>
  </Panel>
}
