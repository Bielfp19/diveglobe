import { useEffect } from 'react'
import { Crosshair, Globe2, Layers, Minus, Plus } from 'lucide-react'
import { useStore, useT, visible } from './store'
import { Globe } from './components/Globe'
import { TopBar } from './components/TopBar'
import { SitePanel } from './components/SitePanel'
import { LogPanel } from './components/LogPanel'
import { FiltersPanel } from './components/FiltersPanel'
import { AboutPanel } from './components/AboutPanel'
import { Gift } from './components/Gift'
import { DivePanel } from './components/DivePanel'
import { Dip } from './components/Dip'
import { Journey } from './components/Journey'
import { MediaReview } from './components/MediaBits'

const zoom = (k: number) => dispatchEvent(new CustomEvent('globe-zoom', { detail: k }))

export function App() {
  const s = useStore(), t = useT()
  useEffect(() => { void s.init() }, [])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return
      const st = useStore.getState(); if (st.picking) s.set({ picking: null }); else if (st.play !== null) s.set({ play: null }); else s.open(null)
    }
    addEventListener('keydown', key); return () => removeEventListener('keydown', key)
  }, [])
  const n = visible([...s.custom, ...s.sites], s.filters, new Set(s.dives.map(d => d.siteId!))).length
  const dive = s.panel === 'dive' ? s.dives.find(d => d.id === s.diveId) : undefined, quiet = !!s.picking || s.play !== null
  const baseLabel = s.base === 'chart' ? t('satellite') : t('chart')
  return <div className={`app ${s.base} ${s.panel && !quiet ? 'has-panel' : ''} ${s.play !== null ? 'playing' : ''}`}>
    <div className="stars" aria-hidden="true" />
    <Globe />
    {!quiet && <TopBar />}
    {s.status === 'loading' && <p className="toast" role="status">{t('loading')}</p>}
    {s.status === 'error' && <div className="toast" role="alert"><p>{t('loadError')}</p><button className="btn" onClick={() => s.init()}>{t('retry')}</button></div>}
    {s.saveError && <div className="toast warn" role="alert"><p>{t('saveFail')}</p><button className="btn" onClick={() => s.set({ saveError: false })}>{t('close')}</button></div>}
    {s.status === 'ready' && !s.panel && !quiet && <p className="count"><b>{n.toLocaleString(s.lang)}</b> {t('shown')}</p>}
    <div className="mapctl">
      <button onClick={() => zoom(1)} aria-label={t('zoomIn')} title={t('zoomIn')}><Plus /></button>
      <button onClick={() => zoom(-1)} aria-label={t('zoomOut')} title={t('zoomOut')}><Minus /></button>
      <button onClick={() => zoom(0)} aria-label={t('whole')} title={t('whole')}><Globe2 /></button>
      <button onClick={() => s.set({ base: s.base === 'chart' ? 'satellite' : 'chart' })} aria-label={baseLabel} title={baseLabel}><Layers /></button>
    </div>
    {s.picking
      ? <div className="picker">
          <Crosshair className="cross" strokeWidth={1.2} aria-hidden="true" />
          <div className="pickbar"><p>{t('pickMap')}</p>
            <button className="btn primary" onClick={() => { const [a, b] = s.center; s.picking!(a, ((b + 540) % 360) - 180) }}>{t('useHere')}</button>
            <button className="btn" onClick={() => s.set({ picking: null })}>{t('cancel')}</button>
          </div>
        </div>
      : s.play !== null ? <Journey /> : <>
          {s.panel === 'site' && s.site && <SitePanel key={s.site.id} site={s.site} />}
          {dive && <DivePanel key={dive.id} dive={dive} />}
          {s.panel === 'filters' && <FiltersPanel />}
          {s.panel === 'about' && <AboutPanel />}
        </>}
    <div hidden={s.panel !== 'log' || quiet}><LogPanel /></div>
    {s.dip && <Dip key={s.dip.site?.id ?? s.dip.start} />}
    {s.incoming && <MediaReview />}
    <Gift />
  </div>
}
