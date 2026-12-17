import { BookOpen, Compass, Earth, Layers2, Users } from 'lucide-react'
import { useStore, useT, type Panel } from '../store'
import { useAskBadge } from '../lib/pals'
import { useDuelBadge } from './Duel'

/** Qué destino de la barra está abierto, según el panel. */
const where = (p: Panel) => p === 'album' ? 'album' : p === 'explore' ? 'explore' : p === 'friends' || p === 'friend' || p === 'duels' ? 'friends' : p === 'log' || p === 'stats' || p === 'account' || p === 'gift' || p === 'dive' ? 'log' : 'globe'

/** La barra de abajo del móvil: es la navegación de la web en el teléfono. El diario va en medio, más alto y en coral. */
export function Dock() {
  const s = useStore(), t = useT(), asks = useAskBadge(), duels = useDuelBadge(), at = where(s.panel), ping = asks + duels
  const go = (p: 'log' | 'album' | 'friends' | 'explore') => s.open(at === p && s.panel === p ? null : p)
  return <nav className="dock" aria-label={t('logbook')}>
    <button data-go="globe" aria-current={at === 'globe' ? 'page' : undefined} onClick={() => s.open(null)}><Earth /><span>{t('globeT')}</span></button>
    <button data-go="explore" aria-current={at === 'explore' ? 'page' : undefined} onClick={() => go('explore')}><Compass /><span>{t('exploreT')}</span></button>
    <button data-go="log" className="mylog" aria-current={at === 'log' ? 'page' : undefined} onClick={() => go('log')}><BookOpen /><span>{t('tabLog')}</span>{s.net !== 'out' && s.dives.length > 0 && <i>{s.dives.length}</i>}</button>
    <button data-go="album" aria-current={at === 'album' ? 'page' : undefined} onClick={() => go('album')}><Layers2 /><span>{t('cards')}</span></button>
    <button data-go="friends" aria-current={at === 'friends' ? 'page' : undefined} onClick={() => go('friends')}><Users /><span>{t('friends')}</span>{s.net !== 'out' && ping > 0 && <i className="ping" aria-label={`${ping} ${t('asksN')}`}>{ping}</i>}</button>
  </nav>
}
