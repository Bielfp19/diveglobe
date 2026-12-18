import { useStore } from './store'
import type { Lang } from './i18n'
import type { Dive, Media } from './types'
import { client, cloudOn, currentUser, dropAllPhotos, errand, firstName, hold, keepErrand, linkIn, linkOut, maybeIn, pendingGift, release, rpc, signIn, signOut, type Errand } from './lib/cloud'
import { enter, getKv, leave, ownerOf, putKv, whenWritten, wipe } from './lib/db'
import { mergeProfile, photos, syncAll, type Profile } from './lib/sync'
import { missionList, type Pack } from './lib/numbers'
import type { Board, Mine, Pal, Points, World } from './lib/points'
import { loadFound, settle, type Ask, type Wanted } from './lib/wanted'

export interface Sent { id: string; code: string; to: string; from: string; opensAt?: string; createdAt: string; openedAt?: string; claimedAt?: string; claimedBy?: string; told: boolean }
export interface Peek { to: string; from: string; color: string; opensAt?: string; locked: boolean; own: boolean; letter?: string; mine?: boolean; taken?: boolean; dives?: Dive[]; /** Foto de quienes bucearon juntos. */ photo?: string; /** Animales que quien regala tiene verificados en esas inmersiones. */ proof?: string[] }
interface Won { giver: string; from: string; dives: string[] }
export interface Hello { name: string; color: string; photo?: string; dives: number; self: boolean; friend: boolean }
const st = () => useStore.getState(), set = (p: Parameters<ReturnType<typeof st>['set']>[0]) => st().set(p)

let cut = new AbortController(), busy: Promise<void> | null = null, starting: Promise<void> | null = null, again = false, shut = false, timer = 0
/** Para del todo antes de salir: una vuelta que acabase tarde escribiría el diario de esta cuenta donde ya no toca. */
async function still<T>(f: () => Promise<T>): Promise<T> {
  shut = true; again = false; clearTimeout(timer); hold(); cut.abort(); await Promise.allSettled([busy, starting]); release(); cut = new AbortController(); try { return await f() } finally { shut = false }
}
/** Sincroniza ahora. Si ya está en ello, da otra vuelta al acabar. */
export function sync(): Promise<void> {
  if (!st().acct || shut) return Promise.resolve(); if (busy) { again = true; return busy }
  return busy = (async () => {
    set({ net: 'busy' })
    try {
      do {
        again = false; const id = st().acct!.id, r = await syncAll(id, false); if (st().acct?.id !== id) return
        await putKv('profile', r.profile); set({ acct: mergeProfile(st().acct!, r.profile) }); await st().reload(); set({ net: 'ok', syncedAt: Date.now() })
        await score(id)
        await photos(id, (l: Media[]) => { if (st().acct?.id !== id) return; const k = new Set(l.map(m => m.id)); set({ media: [...st().media.filter(x => !k.has(x.id)), ...l] }) }, cut.signal, (sp, full) => { if (st().acct?.id === id) set({ space: { ...sp, full } }) })
      } while (again)
      void gifts(); void lentProof(st().acct!.id); void wantedSync(st().acct!.id)
    } catch (e) {
      if (shut) return; console.warn('sync', e)
      // la cuenta se borró desde otro aparato: aquí se sale, sin tocar lo que hay guardado
      if ((e as Error).message === 'no-profile') { await signOut(); leave(); set({ acct: null, net: 'out', guide: null, sent: [], panel: null, site: null, space: null, points: null, lent: {}, wanted: {} }); await st().reload(); return }
      set({ net: navigator.onLine && (e as { code?: string }).code !== 'offline' ? 'fail' : 'offline' }) } finally { busy = null }
  })()
}
const soon = (ms = 1500) => { clearTimeout(timer); timer = window.setTimeout(() => void sync(), ms) }

// ───────────── misiones y puntos ─────────────
const stored = (): [string, string | null][] => { try { return Object.keys(localStorage).filter(k => k.startsWith('mission:')).map(k => [k, localStorage.getItem(k)]) } catch { return [] } }
/** Sube los sobres abiertos en este aparato y trae los de los otros. El sobre ya abierto no cambia: gana el primero. */
async function missions() {
  const back = await rpc<Pack[]>('missions_sync', { list: missionList(st().dives, stored()).slice(-2000) })
  let fresh = false
  try { for (const m of back) { const k = `mission:${m.key}`; if (!localStorage.getItem(k)) { localStorage.setItem(k, JSON.stringify(m.species)); fresh = true } } } catch { /* modo privado */ }
  // los sobres que llegan avisan a las fichas, pero no vuelven a pedir los puntos
  if (fresh) { echo = true; try { dispatchEvent(new Event('dg-pack')) } finally { echo = false } }
}
const board = async (season: number | null): Promise<Board> => { const [mine, friends, world] = await Promise.all([rpc<Mine>('score_mine', { season }), rpc<Pal[]>('score_friends', { season }), rpc<World>('score_world', { season })]); return { mine, friends, world } }
/** Las misiones primero (cuentan para los puntos) y después los puntos del año y de siempre. Si falla, se queda lo último que se supo. */
async function score(id: string) {
  try {
    await missions(); const year = new Date().getFullYear(), [now, ever] = await Promise.all([board(year), board(null)]); if (st().acct?.id !== id) return
    const p: Points = { year, now, ever, at: Date.now() }; set({ points: p }); await putKv('points', p)
  } catch (e) { console.warn('points', e) }
}
let packTimer = 0, echo = false
/** Al abrir un sobre: se guarda en la nube enseguida, sin esperar a la vuelta grande. */
const packed = () => { if (echo) return; clearTimeout(packTimer); packTimer = window.setTimeout(() => { const a = st().acct; if (a && navigator.onLine && !shut) void score(a.id) }, 800) }
/** Salir o no en la clasificación mundial. */
export async function showInWorld(on: boolean) {
  const r = await rpc<Profile>('profile_ranking', { shown: on }); await putKv('profile', r); set({ acct: mergeProfile(st().acct!, r) }); await score(r.id)
}

async function settleIn() {
  const u = await currentUser(), job = errand(); if (!u) { keepErrand(null); set({ errand: job }); if (navigator.onLine || !st().acct) set({ acct: null, net: 'out' }); return }
  let p = await rpc<Profile | null>('profile_mine')
  // la primera vez, con la puerta cerrada, solo entra quien trae un regalo; si no, se le ofrece la lista de espera
  if (!p) { const gift = job?.kind === 'gift' ? job.code : pendingGift(); try { p = await rpc<Profile>('profile_save', { name: firstName(u), lang: st().lang, ...(gift && { gift }) }) } catch (e) { if ((e as Error).message !== 'closed') throw e; keepErrand(null); set({ shut: firstName(u), net: 'out', acct: null, errand: null }); return } }
  // el regalo o la amistad van primero: así las inmersiones regaladas ya están al unir diarios
  let won: Won | null = null, pal: string | null = null, sorry = false
  if (job) { try { if (job.kind === 'gift') { won = await rpc('gift_claim', { code: job.code }); pendingGift(null) } else pal = await rpc<string>('invite_accept', { code: job.code }) } catch (e) { console.warn('errand', e); sorry = true } keepErrand(null) }
  await enter(p.id); await putKv('profile', p); await st().reload()
  // El enlace de la dirección puede haber abierto un regalo mientras se restablecía la sesión.
  set({ acct: { ...p, email: u.email }, ...(job && { errand: sorry ? job : null }) })
  if (won && st().dip) set({ dip: null })
  await sync()
  if (won) startGuide(won.from, won.dives, won.giver); else if (pal) set({ friendId: pal, panel: 'friend', site: null }); else if (savedGuide()) set({ guide: savedGuide() }); else if (!p.guided && !st().dives.length) startGuide('', [])
}

/** Lo que trae la dirección o espera la vuelta de Google. Va antes que los puntos: un regalo no puede quedarse mirando cómo carga el mapa. */
export function arrive() {
  if (!cloudOn) return () => {}
  const look = () => { const e = linkIn(location.hash); if (!e) return; history.replaceState(null, '', location.pathname + location.search); if (e.kind === 'gift') pendingGift(e.code); set({ errand: e }) }, job = maybeIn() && errand()
  if (job) set({ errand: { ...job, wait: true } }); look()
  // un regalo sin abrir no deja ver la web: al volver a entrar, sale otra vez
  const left = pendingGift(); if (!st().errand && left) set({ errand: { kind: 'gift', code: left } }); addEventListener('hashchange', look); return () => removeEventListener('hashchange', look)
}

/** Arranca lo de las cuentas. No estorba a la portada: si no hay sesión, no baja nada. */
export function boot() {
  if (!cloudOn) return () => {}
  set({ net: 'out' })
  whenWritten(() => soon())
  const wake = () => { if (document.visibilityState === 'visible') soon(300) }, every = window.setInterval(() => { if (document.visibilityState === 'visible') void sync() }, 180000)
  document.addEventListener('visibilitychange', wake); addEventListener('online', wake); addEventListener('dg-pack', packed)
  starting = (async () => {
    if (!maybeIn()) return; const job = errand(), p = await getKv<Profile>('profile'); if (p && await ownerOf() === p.id) set({ acct: p, net: 'busy', points: await getKv<Points>('points') ?? null, lent: await getKv<Record<string, string[]>>('lent') ?? {}, wanted: await getKv<Record<string, Wanted>>('wanted') ?? {} })
    try { await settleIn() } catch (e) { console.warn('boot', e); set({ net: st().acct ? 'offline' : 'out', ...(st().errand?.wait && { errand: job }) }) }
  })()
  return () => { document.removeEventListener('visibilitychange', wake); removeEventListener('online', wake); removeEventListener('dg-pack', packed); clearInterval(every) }
}

/** Se va a Google; lo que hubiera a medias espera la vuelta. */
export async function login(job?: Errand) { keepErrand(job ?? null); await signIn() }
/** Quien quiso entrar sin regalo: a la lista de espera (o no) y fuera. */
export async function waitlist(join: boolean) { try { if (join) await rpc('waitlist_join', { name: st().shut ?? '', lang: st().lang }) } finally { await signOut(); set({ net: 'out' }) } }
/** ¿Se puede crear cuenta sin regalo? Se mira una vez, para avisar antes de ir a Google. */
export function doors() { if (cloudOn && st().doors === null) void rpc<boolean>('doors_open').then(o => set({ doors: o }), () => {}) }
export async function logout() { await Promise.race([sync(), new Promise(r => setTimeout(r, 6000))]); await still(async () => { await signOut(); leave(); set({ acct: null, net: 'out', guide: null, sent: [], panel: null, site: null, space: null, points: null, lent: {}, wanted: {} }); await st().reload() }) }
export async function forget() { const id = st().acct!.id; await still(async () => { await dropAllPhotos(id); await rpc('account_delete'); await signOut(); await wipe(id); set({ acct: null, net: 'out', guide: null, sent: [], panel: null, site: null, space: null, points: null, lent: {}, wanted: {} }); await st().reload() }) }
export async function saveProfile(p: { name?: string; color?: string; guided?: boolean; lang?: Lang; photo?: string }) {
  const a = st().acct; if (!a) return; set({ acct: { ...a, ...p } }); const r = await rpc<Profile>('profile_save', { name: p.name ?? a.name, ...(p.color && { color: p.color }), ...(p.guided && { guided: true }), ...(p.lang && { lang: p.lang }) }); await putKv('profile', r); set({ acct: mergeProfile(st().acct!, r) })
}
export async function savePhoto(photo: string) {
  const a = st().acct; if (!a) return
  const old = a.photo; set({ acct: { ...a, photo: photo || undefined } })
  try { const r = await rpc<Profile>('profile_photo', { photo }); await putKv('profile', r); set({ acct: mergeProfile(st().acct!, r) }) }
  catch (e) { set({ acct: { ...st().acct!, photo: old } }); throw e }
}

// ───────────── amigos ─────────────
export const inviteLink = async (renew = false) => linkOut('friend', await rpc<string>('invite_mine', { renew }))
export async function accept(code: string) { const id = await rpc<string>('invite_accept', { code }); await sync(); set({ errand: null, friendId: id, panel: 'friend', site: null }) }

// ───────────── regalos ─────────────
/** Los cromos de los regalos abiertos salen verificados si quien los regaló los tiene verificados. */
/** Una petición de punto que no salió (sin red): se manda en la próxima sincronización. */
export async function askLater(x: Ask) { await putKv('wantLater', [...(await getKv<Ask[]>('wantLater') ?? []).filter(y => y.site_id !== x.site_id), x]) }
/** Las peticiones de punto: manda las pendientes, trae las respuestas y aplica las que ya tienen punto bueno. */
async function wantedSync(id: string) {
  try {
    const left: Ask[] = []
    for (const x of await getKv<Ask[]>('wantLater') ?? []) { try { await rpc('site_request', x as unknown as Record<string, unknown>) } catch { left.push(x) } }
    await putKv('wantLater', left)
    const l = await rpc<Wanted[]>('site_requests_mine'); if (st().acct?.id !== id) return
    const map = Object.fromEntries((l ?? []).map(w => [w.siteId, w])); set({ wanted: map }); await putKv('wanted', map)
    if ((l ?? []).some(w => w.result?.id && !st().byId.has(w.result.id))) st().addFound(await loadFound())
    const r = settle(l ?? [], st().dives, st().byId, st().custom)
    if (r.dives.length) await st().saveDives(r.dives)
    for (const x of r.drop) await st().removeSite(x)
    for (const x of r.moved) await st().addSite(x)
  } catch (e) { console.warn('wanted', e) }
}
async function lentProof(id: string) { try { const l = await rpc<Record<string, string[]>>('gifted_proof'); if (st().acct?.id !== id) return; set({ lent: l ?? {} }); await putKv('lent', l ?? {}) } catch (e) { console.warn('lent', e) } }
export async function gifts() { if (!st().acct) return; set({ sent: await rpc<Sent[]>('gifts_mine') }) }
export async function makeGift(g: { to: string; from: string; letter: string; opensAt?: string; dives: string[] }) {
  await sync(); const r = await rpc<{ id: string; code: string }>('gift_make', { to_name: g.to, from_name: g.from, letter: g.letter, opens_at: g.opensAt ?? null, dives: g.dives }); await gifts(); return { ...r, url: linkOut('gift', r.code) }
}
export async function claim(code: string) { const r = await rpc<Won>('gift_claim', { code }); pendingGift(null); await sync(); set({ errand: null }); startGuide(r.from, r.dives, r.giver) }

// ───────────── guía ─────────────
/** `by`: quien lo regaló, que ya es amigo. */
export interface Guide { step: number; from: string; by?: string; dives: string[] }
const keepGuide = (g: Guide | null) => { try { g ? localStorage.setItem('guide', JSON.stringify(g)) : localStorage.removeItem('guide') } catch { /* modo privado */ } }
export function startGuide(from: string, dives: string[], by?: string) { const g = { step: 0, from, by, dives }; keepGuide(g); set({ guide: g, panel: null, site: null, boat: false }) }
export function guideTo(p: Partial<Guide> | null) { const g = p && st().guide ? { ...st().guide!, ...p } : null; keepGuide(g); set({ guide: g }); if (!g) set({ dives: st().dives.filter(d => !d.id.startsWith('demo-')) }); if (!g && st().acct && !st().acct!.guided) void saveProfile({ guided: true }).catch(() => {}) }
export const savedGuide = (): Guide | null => { try { const g = JSON.parse(localStorage.getItem('guide') ?? 'null'); return g && typeof g.step === 'number' && Array.isArray(g.dives) ? g : null } catch { return null } }
export { client }
