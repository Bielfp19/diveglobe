import { useMemo, useState, type ReactNode } from 'react'
import { Sailboat, Shuffle, Users } from 'lucide-react'
import { useNarrow } from '../lib/narrow'
import { placeLine, useStore, useT, visible } from '../store'
import { Band, Panel } from './Panel'
import { Hand } from './Gear'
import { Pal } from './Friends'
import type { Site } from '../types'

/** Lo conocido de un punto: con artículo, con muchos días en Diveboard o con censos. */
const fame = (x: Site) => (x.wiki ? 3 : 0) + Math.log2(1 + (x.days ?? 0)) + (x.surveys ? 1 : 0)

/** Elige `n` de la lista, más a menudo los de delante, sin repetir y sin dos del mismo país. */
function draw(l: Site[], n: number) {
  const out: Site[] = [], cc = new Set<string>(), pool = [...l]
  while (out.length < n && pool.length) {
    const i = Math.floor(Math.random() ** 2 * pool.length), x = pool.splice(i, 1)[0]
    if (!cc.has(x.cc)) { cc.add(x.cc); out.push(x) }
  }
  return out
}

/** Explorar: bajar al azar, puntos conocidos de países nuevos y los sitios de los amigos. */
export function ExplorePanel() {
  const s = useStore(), t = useT(), [turn, setTurn] = useState(0), narrow = useNarrow()
  const been = useMemo(() => new Set(s.dives.flatMap(d => { const x = d.siteId ? s.byId.get(d.siteId) : undefined; return x?.cc ? [x.cc] : [] })), [s.dives, s.byId])
  const known = useMemo(() => s.sites.filter(x => x.tier !== 'feature' && x.cc && !been.has(x.cc) && fame(x) >= 3).sort((a, b) => fame(b) - fame(a)).slice(0, 400), [s.sites, been])
  const pick = useMemo(() => draw(known, 6), [known, turn])
  const pals = useMemo(() => {
    const m = new Map<string, { site: Site; who: Map<string, string>; n: number }>()
    for (const f of s.friends) if (f.shown) for (const d of f.dives) {
      const x = d.siteId ? s.byId.get(d.siteId) : undefined; if (!x) continue
      const e = m.get(x.id) ?? { site: x, who: new Map(), n: 0 }; e.who.set(f.name, f.color); e.n++; m.set(x.id, e)
    }
    return [...m.values()].sort((a, b) => b.who.size - a.who.size || b.n - a.n).slice(0, 12)
  }, [s.friends, s.byId])
  /** Bajar a un sitio cualquiera: puntos confirmados y con algo que contar, si los hay. */
  const random = () => { const l = visible(s.sites, s.filters, new Set()), good = l.filter(x => x.tier === 'dive' && (x.depth || x.type || x.wiki)), from = good.length ? good : l; if (from.length) s.select(from[Math.floor(Math.random() * from.length)]) }
  const row = (x: Site, extra?: ReactNode) => <li key={x.id}><button className="go" onClick={() => s.select(x)}>{extra}<span><b>{x.name}</b><small>{placeLine(x, s.lang)}</small></span></button></li>
  return <Panel title={t('exploreT')} className="explore" sub={<p>{t('exploreP')}</p>}>
    {narrow && <Band k={1}><button className="btn boatgo" onClick={() => s.set({ boat: true })}><Sailboat /><span>{t('boatGo')}<small>{t('boatLine')}</small></span></button></Band>}
    <Band k={2}><button className="btn primary" onClick={random}><Hand sign="down" />{t('random')}</button></Band>
    {pick.length > 0 && <Band k={3}>
      <h3>{t('discoverT')}</h3><p>{t('discoverP')}</p>
      <ul className="spots">{pick.map(x => row(x))}</ul>
      <button className="btn" onClick={() => setTurn(turn + 1)}><Shuffle />{t('otherOnes')}</button>
    </Band>}
    <Band k={4}>
      <h3>{t('palsPlaces')}</h3>
      {pals.length ? <ul className="spots">{pals.map(e => row(e.site, <span className="who" aria-label={[...e.who.keys()].join(', ')}>{[...e.who.values()].slice(0, 3).map((c, i) => <Pal key={i} color={c} size={34} />)}</span>))}</ul>
        : <><p>{t('palsNone')}</p><button className="btn" onClick={() => s.open('friends')}><Users />{t('seeFriends')}</button></>}
    </Band>
  </Panel>
}
