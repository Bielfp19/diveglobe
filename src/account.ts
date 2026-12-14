import { useStore } from './store'
import type { Lang } from './i18n'
import type { Dive, Media } from './types'
import { client, cloudOn, currentUser, dropAllPhotos, errand, firstName, keepErrand, linkIn, linkOut, maybeIn, rpc, signIn, signOut, type Errand } from './lib/cloud'
import { enter, getKv, leave, ownerOf, putKv, whenWritten, wipe } from './lib/db'
import { photos, syncAll, type Profile } from './lib/sync'

export interface Sent { id: string; code: string; to: string; from: string; opensAt?: string; createdAt: string; openedAt?: string; claimedAt?: string; claimedBy?: string; told: boolean }
export interface Peek { to: string; from: string; color: string; opensAt?: string; locked: boolean; own: boolean; letter?: string; mine?: boolean; taken?: boolean; dives?: Dive[] }
export interface Hello { name: string; color: string; dives: number; self: boolean; friend: boolean }
const st = () => useStore.getState(), set = (p: Parameters<ReturnType<typeof st>['set']>[0]) => st().set(p)

let busy: Promise<void> | null = null, again = false, timer = 0
/** Sincroniza ahora. Si ya está en ello, da otra vuelta al acabar. */
export function sync(): Promise<void> {
  if (!st().acct) return Promise.resolve(); if (busy) { again = true; return busy }
  return busy = (async () => {
    set({ net: 'busy' })
    try {
      do {
        again = false; const id = st().acct!.id, r = await syncAll(id, false); if (st().acct?.id !== id) return
        await putKv('profile', r.profile); set({ acct: { ...st().acct!, ...r.profile } }); await st().reload(); set({ net: 'ok', syncedAt: Date.now() })
        await photos(id, (m: Media) => { if (st().acct?.id === id) set({ media: [...st().media.filter(x => x.id !== m.id), m] }) })
      } while (again)
      void gifts()
    } catch (e) { console.warn('sync', e); set({ net: navigator.onLine && (e as { code?: string }).code !== 'offline' ? 'fail' : 'offline' }) } finally { busy = null }
  })()
}
const soon = (ms = 1500) => { clearTimeout(timer); timer = window.setTimeout(() => void sync(), ms) }

async function settleIn() {
  const u = await currentUser(); if (!u) { if (await ownerOf() && navigator.onLine && !localStorage.getItem('dg-auth')) set({ acct: null, net: 'out' }); return }
  const p = await rpc<Profile | null>('profile_mine') ?? await rpc<Profile>('profile_save', { name: firstName(u), lang: st().lang }), job = errand()
  // el regalo o la amistad van primero: así las inmersiones regaladas ya están al unir diarios
  let won: { from: string; dives: string[] } | null = null, pal: string | null = null, sorry = false
  if (job) { try { if (job.kind === 'gift') won = await rpc('gift_claim', { code: job.code }); else pal = await rpc<string>('invite_accept', { code: job.code }) } catch (e) { console.warn('errand', e); sorry = true } keepErrand(null) }
  await enter(p.id); await putKv('profile', p); await st().reload(); set({ acct: { ...p, email: u.email }, errand: sorry ? job : null })
  if (won && st().dip) set({ dip: null })
  await sync()
  if (won) startGuide(won.from, won.dives); else if (pal) set({ friendId: pal, panel: 'friend', site: null }); else if (!p.guided && !st().dives.length) startGuide('', [])
}

/** Arranca lo de las cuentas. No estorba a la portada: si no hay sesión, no baja nada. */
export function boot() {
  if (!cloudOn) return () => {}
  set({ net: 'out' })
  const look = () => { const e = linkIn(location.hash); if (!e) return; history.replaceState(null, '', location.pathname + location.search); set({ errand: e }) }
  look(); addEventListener('hashchange', look); whenWritten(() => soon())
  const wake = () => { if (document.visibilityState === 'visible') soon(300) }, every = window.setInterval(() => { if (document.visibilityState === 'visible') void sync() }, 180000)
  document.addEventListener('visibilitychange', wake); addEventListener('online', wake)
  void (async () => {
    if (!maybeIn()) return; const p = await getKv<Profile>('profile'); if (p && await ownerOf() === p.id) set({ acct: p, net: 'busy' })
    try { await settleIn() } catch (e) { console.warn('boot', e); set({ net: st().acct ? 'offline' : 'out' }) }
  })()
  return () => { removeEventListener('hashchange', look); document.removeEventListener('visibilitychange', wake); removeEventListener('online', wake); clearInterval(every) }
}

/** Se va a Google; lo que hubiera a medias espera la vuelta. */
export async function login(job?: Errand) { keepErrand(job ?? null); await signIn() }
export async function logout() { await Promise.race([sync(), new Promise(r => setTimeout(r, 6000))]); await signOut(); leave(); set({ acct: null, net: 'out', guide: null, sent: [], panel: null, site: null }); await st().reload() }
export async function forget() { const id = st().acct!.id; await dropAllPhotos(id); await rpc('account_delete'); await signOut(); await wipe(id); set({ acct: null, net: 'out', guide: null, sent: [], panel: null, site: null }); await st().reload() }
export async function saveProfile(p: { name?: string; color?: string; guided?: boolean; lang?: Lang }) {
  const a = st().acct; if (!a) return; set({ acct: { ...a, ...p } }); const r = await rpc<Profile>('profile_save', { name: p.name ?? a.name, ...(p.color && { color: p.color }), ...(p.guided && { guided: true }), ...(p.lang && { lang: p.lang }) }); await putKv('profile', r); set({ acct: { ...st().acct!, ...r } })
}

// ───────────── amigos ─────────────
export const inviteLink = async (renew = false) => linkOut('friend', await rpc<string>('invite_mine', { renew }))
export async function accept(code: string) { const id = await rpc<string>('invite_accept', { code }); await sync(); set({ errand: null, friendId: id, panel: 'friend', site: null }) }

// ───────────── regalos ─────────────
export async function gifts() { if (!st().acct) return; set({ sent: await rpc<Sent[]>('gifts_mine') }) }
export async function makeGift(g: { to: string; from: string; letter: string; opensAt?: string; dives: string[] }) {
  await sync(); const r = await rpc<{ id: string; code: string }>('gift_make', { to_name: g.to, from_name: g.from, letter: g.letter, opens_at: g.opensAt ?? null, dives: g.dives }); await gifts(); return { ...r, url: linkOut('gift', r.code) }
}
export async function claim(code: string) { const r = await rpc<{ from: string; dives: string[] }>('gift_claim', { code }); set({ errand: null }); await sync(); startGuide(r.from, r.dives) }

// ───────────── guía ─────────────
export interface Guide { step: number; from: string; dives: string[]; site?: string }
const keepGuide = (g: Guide | null) => { try { g ? localStorage.setItem('guide', JSON.stringify(g)) : localStorage.removeItem('guide') } catch { /* modo privado */ } }
export function startGuide(from: string, dives: string[]) { const g = { step: 0, from, dives }; keepGuide(g); set({ guide: g, panel: null, site: null, boat: false }) }
export function guideTo(p: Partial<Guide> | null) { const g = p && st().guide ? { ...st().guide!, ...p } : null; keepGuide(g); set({ guide: g }); if (!g && st().acct && !st().acct!.guided) void saveProfile({ guided: true }).catch(() => {}) }
export const savedGuide = (): Guide | null => { try { const g = JSON.parse(localStorage.getItem('guide') ?? 'null'); return g && typeof g.step === 'number' && Array.isArray(g.dives) ? g : null } catch { return null } }
export { client }
