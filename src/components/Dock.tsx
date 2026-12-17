import { BookOpen, Earth, Layers2, Users } from 'lucide-react'
import { useStore, useT, type Panel } from '../store'
import { useAskBadge } from '../lib/pals'

/** Qué destino de la barra está abierto, según el panel. */
const where = (p: Panel) => p === 'album' ? 'album' : p === 'friends' || p === 'friend' ? 'friends' : p === 'log' || p === 'stats' || p === 'account' || p === 'gift' || p === 'dive' ? 'log' : 'globe'

/** La barra de abajo del móvil: los cuatro sitios a los que se vuelve siempre, al alcance del pulgar. */
export function Dock() {
  const s = useStore(), t = useT(), asks = useAskBadge(), at = where(s.panel)
  const go = (p: 'log' | 'album' | 'friends') => s.open(at === p && s.panel === p ? null : p)
  return <nav className="dock" aria-label={t('logbook')}>
    <button data-go="globe" aria-current={at === 'globe' ? 'page' : undefined} onClick={() => s.open(null)}><Earth /><span>{t('globeT')}</span></button>
    <button data-go="log" className="mylog" aria-current={at === 'log' ? 'page' : undefined} onClick={() => go('log')}><BookOpen /><span>{t('tabLog')}</span>{s.dives.length > 0 && <i>{s.dives.length}</i>}</button>
    <button data-go="album" aria-current={at === 'album' ? 'page' : undefined} onClick={() => go('album')}><Layers2 /><span>{t('cards')}</span></button>
    <button data-go="friends" aria-current={at === 'friends' ? 'page' : undefined} onClick={() => go('friends')}><Users /><span>{t('friends')}</span>{asks > 0 && <i className="ping" aria-label={`${asks} ${t('asksN')}`}>{asks}</i>}</button>
  </nav>
}
