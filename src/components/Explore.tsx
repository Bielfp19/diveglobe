import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Sailboat, Shuffle, Users } from 'lucide-react'
import { useNarrow } from '../lib/narrow'
import { country, placeLine, useStore, useT } from '../store'
import { loadZones, zoneName, type Zone } from '../lib/data'
import { anyZone, discover, spots } from '../lib/zones'
import { Band, Panel } from './Panel'
import { Hand } from './Gear'
import { Pal } from './Friends'
import type { Site } from '../types'

/** Explorar: una zona al azar, zonas conocidas de países nuevos (cada una con sus mejores puntos) y los sitios de los amigos. */
export function ExplorePanel() {
  const s = useStore(), t = useT(), [turn, setTurn] = useState(0), narrow = useNarrow()
  const been = useMemo(() => new Set(s.net === 'out' ? [] : s.dives.flatMap(d => { const x = d.siteId ? s.byId.get(d.siteId) : undefined; return x?.cc ? [x.cc] : [] })), [s.dives, s.byId, s.net])
  const [zones, setZones] = useState<Zone[]>([]); useEffect(() => { loadZones().then(setZones).catch(() => {}) }, [])
  const all = useMemo(() => spots(zones, s.sites), [zones, s.sites])
  const pick = useMemo(() => discover(all, been, 5), [all, been, turn])
  const pals = useMemo(() => {
    const m = new Map<string, { site: Site; who: Map<string, string>; n: number }>()
    for (const f of s.net !== 'out' ? s.friends : []) if (f.shown) for (const d of f.dives) {
      const x = d.siteId ? s.byId.get(d.siteId) : undefined; if (!x) continue
      const e = m.get(x.id) ?? { site: x, who: new Map(), n: 0 }; e.who.set(f.name, f.color); e.n++; m.set(x.id, e)
    }
    return [...m.values()].sort((a, b) => b.who.size - a.who.size || b.n - a.n).slice(0, 12)
  }, [s.friends, s.byId, s.net])
  const random = () => { const z = anyZone(all); if (z) s.openZone(z.z) }
  const row = (x: Site, extra?: ReactNode) => <li key={x.id}><button className="go" onClick={() => s.select(x)}>{extra}<span><b>{x.name}</b><small>{placeLine(x, s.lang)}</small></span></button></li>
  return <Panel title={t('exploreT')} className="explore" sub={<p>{t('exploreP')}</p>}>
    {narrow && <Band k={1}><button className="btn boatgo" onClick={() => s.set({ boat: true })}><Sailboat /><span>{t('boatGo')}<small>{t('boatLine')}</small></span></button></Band>}
    <Band k={2}><button className="btn primary" onClick={random} disabled={!all.length}><Hand sign="down" />{t('takeZone')}</button></Band>
    {pick.length > 0 && <Band k={3}>
      <h3>{t('discoverT')}</h3><p>{t('discoverP')}</p>
      <ul className="spots areas">{pick.map(x => <li key={x.z.q}><button className="go" onClick={() => s.openZone(x.z)}><span><b>{zoneName(x.z, s.lang)}</b><small>{country(x.cc, s.lang)}, {x.sites.length} {t('zoneSites')}</small><small className="best">{x.sites.slice(0, 3).map(y => y.name).join(' · ')}</small></span></button></li>)}</ul>
      <button className="btn" onClick={() => setTurn(turn + 1)}><Shuffle />{t('otherOnes')}</button>
    </Band>}
    <Band k={4}>
      <h3>{t('palsPlaces')}</h3>
      {pals.length ? <ul className="spots">{pals.map(e => row(e.site, <span className="who" aria-label={[...e.who.keys()].join(', ')}>{[...e.who.values()].slice(0, 3).map((c, i) => <Pal key={i} color={c} size={34} />)}</span>))}</ul>
        : <><p>{t('palsNone')}</p><button className="btn" onClick={() => s.open('friends')}><Users />{t('seeFriends')}</button></>}
    </Band>
  </Panel>
}
