import { useEffect } from 'react'
import { useStore } from '../store'
import { sync } from '../account'
import { rpc } from './cloud'

/** Alguien en el buscador o en una solicitud. `state`: amigos, pedida por ti, pedida a ti, o nada. */
export interface Person { id: string; name: string; color: string; photo?: string; dives: number; common: number; state: 'friend' | 'sent' | 'got' | null; at?: string }
export interface Asks { got: Person[]; sent: Person[] }

const st = () => useStore.getState()
export const findPeople = (q: string) => rpc<Person[]>('people_find', { q })

/** Las solicitudes de la cuenta. Si una que mandaste ya no espera, puede que la hayan aceptado: entonces se traen los amigos. */
export async function pullAsks() {
  try {
    const was = st().asks.sent.map(p => p.id), asks = await rpc<Asks>('asks_mine'); if (!st().acct) return
    st().set({ asks }); if (was.some(id => !asks.sent.some(p => p.id === id))) void sync()
  } catch (e) { console.warn('asks', e) }
}
export async function askFriend(id: string) { const r = await rpc<'sent' | 'friend'>('friend_ask', { who: id }); await pullAsks(); if (r === 'friend') await sync(); return r }
export async function answerAsk(id: string, yes: boolean) { await rpc('friend_answer', { who: id, yes }); await pullAsks(); if (yes) await sync() }
export async function unask(id: string) { await rpc('friend_unask', { who: id }); await pullAsks() }

/** Se miran al entrar, al volver a la pestaña y cada medio minuto. */
export function useAskWatch() {
  const acct = useStore(s => s.acct?.id)
  useEffect(() => {
    if (!acct) { st().set({ asks: { got: [], sent: [] } }); return }
    void pullAsks(); const h = setInterval(() => { if (document.visibilityState === 'visible') void pullAsks() }, 30000)
    const wake = () => { if (document.visibilityState === 'visible') void pullAsks() }; document.addEventListener('visibilitychange', wake); return () => { clearInterval(h); document.removeEventListener('visibilitychange', wake) }
  }, [acct])
}
export const useAskBadge = () => useStore(s => s.asks.got.length)
