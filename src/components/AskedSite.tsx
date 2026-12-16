import { MapPin, MapPinPlus } from 'lucide-react'
import { useStore, useT } from '../store'
import { askSite, type How } from '../lib/wanted'
import { askLater } from '../account'
import type { Site } from '../types'

/** En la ficha de un punto propio: en qué ha quedado la petición, y moverlo al sitio bueno si se sabe. */
export function AskedSite({ site }: { site: Site }) {
  const s = useStore(), t = useT(), w = s.wanted[site.id]
  const ask = (x: Site, how: How) => { if (!s.acct) return; s.set({ wanted: { ...useStore.getState().wanted, [x.id]: { siteId: x.id, name: x.name, status: 'pending' } } }); void askSite(x, x.cc, how, askLater) }
  const move = () => {
    s.go(site.lat, site.lon, site.approx ? 9 : 13)
    s.set({ picking: (a, b) => {
      s.set({ picking: null })
      const x: Site = { ...site, lat: +a.toFixed(5), lon: +b.toFixed(5), approx: undefined }
      void s.addSite(x); s.select(x, false)
      const moved = s.dives.filter(d => d.siteId === site.id).map(d => ({ ...d, lat: x.lat, lon: x.lon })); if (moved.length) void s.saveDives(moved)
      if (w || site.approx) ask(x, 'pin')
    } })
  }
  return <div className="asked">
    {w && <p className="note">{t(w.status === 'alone' ? 'wantAlone' : 'wantPending')}</p>}
    {site.approx && <p className="note">{t('wantApprox')}</p>}
    <div className="row">
      <button className="btn" onClick={move}><MapPin aria-hidden="true" />{t('wantMove')}</button>
      {s.acct && !w && <button className="btn" onClick={() => ask(site, site.approx ? 'country' : 'pin')}><MapPinPlus aria-hidden="true" />{t('wantAsk')}</button>}
    </div>
  </div>
}
