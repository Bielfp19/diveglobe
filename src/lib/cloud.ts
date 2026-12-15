import type { SupabaseClient, User } from '@supabase/supabase-js'
/* Sin estas dos variables la web funciona igual que siempre, toda en el dispositivo, y no enseña nada de cuentas. */
const URL_ = import.meta.env?.VITE_SUPABASE_URL as string | undefined, KEY = import.meta.env?.VITE_SUPABASE_KEY as string | undefined
export const cloudOn = !!URL_ && !!KEY
export const cloudBase = URL_ ?? '', cloudKey = KEY ?? ''
/** El token de la sesión abierta, o null. */
export const sessionToken = async () => (await (await client()).auth.getSession()).data.session?.access_token ?? null
const SLOT = 'dg-auth'

let c: Promise<SupabaseClient> | undefined, cord = new AbortController()
/** Corta lo que esté bajando o subiendo, y lo que se pida después, hasta `release`. La sesión va aparte: perder su respuesta la rompería. */
export const hold = () => cord.abort(), release = () => { cord = new AbortController() }
const wire: typeof fetch = (u, o) => String(u instanceof Request ? u.url : u).includes('/auth/v1/') ? fetch(u, o) : fetch(u, { ...o, signal: o?.signal ? AbortSignal.any([o.signal, cord.signal]) : cord.signal })
/** La librería solo se baja cuando hace falta: quien no tiene cuenta no la carga. */
export const client = () => c ??= import('@supabase/supabase-js').then(m => m.createClient(URL_!, KEY!, { global: { fetch: wire }, auth: { flowType: 'pkce', storageKey: SLOT, detectSessionInUrl: true, persistSession: true, autoRefreshToken: true } }))

export class CloudError extends Error { constructor(public code: string, message: string) { super(message) } }
/** Llama a una función de la base. `offline` si no hay red; si no, el código de Postgres. */
export async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error, status } = await (await client()).rpc(fn, args)
  if (error) throw new CloudError(status === 0 || !error.code ? 'offline' : error.code, error.message)
  return data as T
}

/** ¿Merece la pena arrancar la sesión? Sí, si ya había una o si volvemos de Google. */
export const maybeIn = () => { if (!cloudOn) return false; try { return !!localStorage.getItem(SLOT) || /[?&](code|error)=/.test(location.search) } catch { return false } }
export async function currentUser(): Promise<User | null> {
  const { data } = await (await client()).auth.getSession()
  if (/[?&](code|error|error_description)=/.test(location.search)) history.replaceState(null, '', location.pathname + location.hash)
  return data.session?.user ?? null
}
export async function signIn() {
  const { error } = await (await client()).auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } } }); if (error) throw error
}
export const signOut = async () => { await (await client()).auth.signOut({ scope: 'local' }).catch(() => {}) }
export const firstName = (u: User) => String(u.user_metadata?.given_name ?? u.user_metadata?.full_name ?? u.user_metadata?.name ?? u.email?.split('@')[0] ?? 'Bus').trim().split(/\s+/)[0].slice(0, 40)

const folder = async () => (await client()).storage.from('media')
export const putPhoto = async (uid: string, id: string, b: Blob) => { const { error } = await (await folder()).upload(`${uid}/${id}.jpg`, b, { contentType: 'image/jpeg', upsert: true, cacheControl: '31536000' }); if (error) throw error }
export const getPhoto = async (uid: string, id: string) => { const { data, error } = await (await folder()).download(`${uid}/${id}.jpg`); if (error) throw error; return data }
export const dropPhotos = async (uid: string, ids: string[]) => { if (ids.length) await (await folder()).remove(ids.map(i => `${uid}/${i}.jpg`)) }
export async function dropAllPhotos(uid: string) { const f = await folder(); for (let k = 0; k < 60; k++) { const { data, error } = await f.list(uid, { limit: 100 }); if (error) throw error; if (!data?.length) return; const r = await f.remove(data.map(x => `${uid}/${x.name}`)); if (r.error) throw r.error } }

/* Lo que se estaba haciendo antes de ir a Google (abrir un regalo, aceptar a un amigo) espera aquí la vuelta. */
/** `wait`: ya se ha vuelto de Google y se está resolviendo. */
export interface Errand { kind: 'gift' | 'friend'; code: string; wait?: boolean }
export const keepErrand = (e: Errand | null) => { try { e ? localStorage.setItem('errand', JSON.stringify({ ...e, at: Date.now() })) : localStorage.removeItem('errand') } catch { /* modo privado */ } }
export const errand = (): Errand | null => { try { const e = JSON.parse(localStorage.getItem('errand') ?? 'null'); return e && Date.now() - e.at < 36e5 && /^[0-9a-f]{32}$/.test(e.code) ? { kind: e.kind, code: e.code } : null } catch { return null } }
export const linkIn = (hash: string): Errand | null => { const m = /^#(obre|hola)=([0-9a-f]{32})$/.exec(hash); return m && { kind: m[1] === 'obre' ? 'gift' : 'friend', code: m[2] } }
export const linkOut = (kind: Errand['kind'], code: string) => `${location.origin}${location.pathname}#${kind === 'gift' ? 'obre' : 'hola'}=${code}`
