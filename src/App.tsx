import { useEffect } from 'react'
import { useState } from 'react'
import { BookOpen, Compass, Crosshair, Layers, LocateFixed, Minus, Plus, Route, Sailboat } from 'lucide-react'
import { signedOut, useStore, useT, visible } from './store'
import { Globe } from './components/Globe'
import { TopBar } from './components/TopBar'
import { SitePanel } from './components/SitePanel'
import { LogPanel } from './components/LogPanel'
import { FiltersPanel } from './components/FiltersPanel'
import { ZonePanel } from './components/ZonePanel'
import { AboutPanel } from './components/AboutPanel'
import { Gift } from './components/Gift'
import { DivePanel } from './components/DivePanel'
import { Dip } from './components/Dip'
import { Journey } from './components/Journey'
import { Hand } from './components/Gear'
import { MediaReview } from './components/MediaBits'
import { CardView, NewCards } from './components/Card'
import { AlbumPanel } from './components/Album'
import { StatsPanel } from './components/Stats'
import { FriendPanel, FriendsPanel, Incoming } from './components/Friends'
import { ReefView } from './components/MyReef'
import { Replay } from './components/Replay'
import { Boat } from './components/Boat'
import { inviteIn } from './lib/friends'
import { arrive, boot } from './account'
import { AccountPanel, Closed, HelloLive, SpaceNews } from './components/Account'
import { GiftNews, GiftPanel } from './components/GiftPanel'
import { Present } from './components/Present'
import { Guide } from './components/Guide'
import { Reel } from './components/Reel'
import { Who } from './components/Who'
import { DuelBox, DuelNews, DuelsPanel, useDuelLink, useDuelWatch } from './components/Duel'
import { useAskWatch } from './lib/pals'
import { useNarrow } from './lib/narrow'
import { Dock } from './components/Dock'
import { ExplorePanel } from './components/Explore'

const zoom = (k: number) => dispatchEvent(new CustomEvent('globe-zoom', { detail: k }))

export function App() {
  const s = useStore(), t = useT(), narrow = useNarrow(), [near, setNear] = useState<'' | 'busy' | 'fail'>(''); useDuelWatch(); useDuelLink(); useAskWatch()
  useEffect(() => { let off = () => {}; const gone = arrive(); void s.init().then(() => { off = boot() }); return () => { off(); gone() } }, [])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return
      const st = useStore.getState(); if (st.picking) s.set({ picking: null }); else if (st.play !== null) s.set({ play: null }); else s.open(null)
    }
    addEventListener('keydown', key); return () => removeEventListener('keydown', key)
  }, [])
  // un enlace de amigo: se lee cuando ya están los puntos y se quita de la dirección, para que recargar no lo repita
  useEffect(() => { if (s.status !== 'ready') return; const look = () => { const invite = inviteIn(location.hash); if (!invite) return; history.replaceState(null, '', location.pathname + location.search); s.set({ invite }) }; look(); addEventListener('hashchange', look); return () => removeEventListener('hashchange', look) }, [s.status])
  const out = signedOut(s.net), dives = out ? [] : s.dives
  const n = visible([...s.custom, ...s.sites], out ? { ...s.filters, mine: false } : s.filters, new Set(dives.map(d => d.siteId!))).length
  const dive = !out && s.panel === 'dive' ? s.dives.find(d => d.id === s.diveId) : undefined, quiet = !!s.picking || (!out && s.play !== null), friend = !out && s.panel === 'friend' ? s.friends.find(f => f.id === s.friendId) : undefined, again = !out && s.replay ? s.dives.find(d => d.id === s.replay) : undefined
  // con inmersiones, el número grande es tuyo: los sitios donde has bajado, de todos los que hay
  const been = new Set(dives.flatMap(d => d.siteId ? [d.siteId] : [])).size
  const f = s.filters, sifted = !!(f.species || f.type || f.depth || f.mine || Object.values(f.tiers).some(x => !x))
  useEffect(() => { if (!s.ok) return; const h = setTimeout(() => s.set({ ok: 0 }), 1900); return () => clearTimeout(h) }, [s.ok])
  /** Cerca de mí: la ubicación se pide solo al tocar, y el globo baja a los puntos de alrededor. */
  const nearMe = () => {
    if (!navigator.geolocation) return setNear('fail'); setNear('busy')
    navigator.geolocation.getCurrentPosition(p => { setNear(''); s.set({ here: { lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy } }); s.go(p.coords.latitude, p.coords.longitude, 9.5) }, () => setNear('fail'), { timeout: 15000, maximumAge: 300000 })
  }
  const baseLabel = s.base === 'chart' ? t('satellite') : t('chart')
  return <div className={`app ${s.base} ${s.panel && !quiet ? 'has-panel' : ''} ${s.play !== null ? 'playing' : ''} ${s.guide ? 'guided' : ''}`}>
    <div className="stars" aria-hidden="true" />
    <Globe />
    {!quiet && <TopBar />}
    {s.status === 'loading' && <p className="toast" role="status">{t('loading')}</p>}
    {s.status === 'error' && <div className="toast" role="alert"><p>{t('loadError')}</p><button className="btn" onClick={() => s.init()}>{t('retry')}</button></div>}
    {s.saveError && <div className="toast warn" role="alert"><p>{t('saveFail')}</p><button className="btn" onClick={() => s.set({ saveError: false })}>{t('close')}</button></div>}
    {s.status === 'ready' && !s.panel && !quiet && !s.guide && <div className="count"><p>{!out && been && !sifted ? <><b>{been.toLocaleString(s.lang)}<small> / {n.toLocaleString(s.lang)}</small></b> {t('visitedOf')}</> : <><b>{n.toLocaleString(s.lang)}</b> {t(sifted ? 'shown' : 'toDive')}</>}</p>
      {/* en el móvil el globo va despejado: diario y Explorar están en la barra de abajo, cerca de mí en los botones del mapa */}
      {!narrow && <div className="row">
        <button className="btn primary" onClick={() => s.open('log')}><BookOpen />{t(s.dives.length ? 'logbook' : 'logFirst')}</button>
        <button className="btn" onClick={nearMe} disabled={near === 'busy'}><LocateFixed />{t(near === 'busy' ? 'finding' : 'nearMe')}</button>
      </div>}{near === 'fail' && <p className="nearfail" role="status">{t('nearFail')}</p>}{!narrow && <button className="explink" onClick={() => s.open('explore')}><Compass />{t('exploreT')}</button>}</div>}
    {s.ok > 0 && <p className="okay" key={s.ok} role="status"><Hand sign="ok" size={132} />{t('okSaved')}</p>}
    <div className="mapctl">
      {!narrow && <button onClick={() => zoom(1)} aria-label={t('zoomIn')} title={t('zoomIn')}><Plus strokeWidth={3} /></button>}
      {!narrow && <button onClick={() => zoom(-1)} aria-label={t('zoomOut')} title={t('zoomOut')}><Minus strokeWidth={3} /></button>}
      <button onClick={() => zoom(0)} aria-label={t('ascend')} title={t('ascend')}><Hand sign="up" size={narrow ? 27 : 32} /></button>
      {narrow && <button className="near" onClick={nearMe} disabled={near === 'busy'} aria-label={t(near === 'busy' ? 'finding' : 'nearMe')} title={t('nearMe')}><LocateFixed /></button>}
      {narrow && <button className="boat-home" onClick={() => s.set({ boat: true })} aria-label={`${t('boatGo')}: ${t('boatLine')}`} title={`${t('boatGo')}: ${t('boatLine')}`}><Sailboat /></button>}
      <button onClick={() => s.set({ base: s.base === 'chart' ? 'satellite' : 'chart' })} aria-label={baseLabel} title={baseLabel}><Layers /></button>
      {!out && s.dives.length > 1 && !narrow && <button className={s.route ? 'on' : ''} aria-pressed={s.route} onClick={() => s.setRoute(!s.route)} aria-label={t('route')} title={t('route')}><Route /></button>}
    </div>
    {s.picking
      ? <div className="picker">
          <Crosshair className="cross" strokeWidth={1.2} aria-hidden="true" />
          <div className="pickbar"><p>{t('pickMap')}</p>
            <button className="btn primary" onClick={() => { const [a, b] = s.center; s.picking!(a, ((b + 540) % 360) - 180) }}><Hand sign="ok" />{t('useHere')}</button>
            <button className="btn" onClick={() => s.set({ picking: null })}>{t('cancel')}</button>
          </div>
        </div>
      : s.play !== null ? <Journey /> : <>
          {s.panel === 'site' && s.site && <SitePanel key={s.site.id} site={s.site} />}
          {dive && <DivePanel key={dive.id} dive={dive} />}
          {s.panel === 'filters' && <FiltersPanel />}
          {s.panel === 'about' && <AboutPanel />}
          {!out && s.panel === 'album' && <AlbumPanel />}
          {!out && s.panel === 'stats' && <StatsPanel />}
          {!out && s.panel === 'friends' && <FriendsPanel />}
          {s.panel === 'account' && <AccountPanel />}
          {!out && s.panel === 'gift' && <GiftPanel />}
          {!out && s.panel === 'duels' && <DuelsPanel />}
          {s.panel === 'explore' && <ExplorePanel />}
          {s.panel === 'zone' && s.zone && <ZonePanel key={s.zone.q} zone={s.zone} />}
          {friend && <FriendPanel key={friend.id} friend={friend} />}
        </>}
    {!out && <div hidden={s.panel !== 'log' || quiet}><LogPanel /></div>}
    {narrow && !quiet && s.status === 'ready' && <Dock />}
    {s.dip && <Dip key={s.dip.site?.id ?? s.dip.start} />}
    {s.incoming && <MediaReview />}
    <Gift />
    {s.boat && <Boat />}
    {s.reef && <ReefView key={s.reef.title} />}
    {again && <Replay key={again.id} dive={again} />}
    {s.reel && <Reel key={JSON.stringify(s.reel)} of={s.reel} />}
    {s.duel && <DuelBox key={s.duel.id ?? s.duel.rival ?? 'new'} />}
    {s.who && <Who key={s.who[0]?.id} items={s.who} />}
    {s.card && <CardView key={s.card.sp.sci} />}
    {s.fresh.length > 0 && !s.replay && <NewCards key={s.fresh.map(x => x.sp.id + (x.up ? 'v' : '')).join()} />}
    {s.errand?.kind === 'gift' && <Present key={s.errand.code} job={s.errand} />}
    {s.errand?.kind === 'friend' && <HelloLive key={s.errand.code} job={s.errand} />}
    {s.guide && !s.errand && s.status === 'ready' && <Guide />}
    {!s.guide && !s.errand && <GiftNews />}
    {s.acct && <DuelNews />}
    {s.acct && <SpaceNews />}
    {s.invite !== null && s.status === 'ready' && <Incoming key={s.invite.length} />}
    {s.shut && <Closed />}
  </div>
}
