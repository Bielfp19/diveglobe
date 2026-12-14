import { deleteDB, openDB, type IDBPDatabase } from 'idb'
import type { Dive, Media, Site } from '../types'
import type { Friend, Me } from './friends'
export type Store = 'dives' | 'custom' | 'media' | 'friends'
/** Cambio pendiente de subir. `blob/…` es una foto cuya copia ligera falta en la nube. */
export interface Out { key: string; at: number; gone?: boolean }
const SYNCED = new Set<Store>(['dives', 'custom', 'media'])

const ls = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const setLs = (k: string, v: string | null) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v) } catch { /* modo privado */ } }

/* Cada persona que entra en este navegador tiene su propia base, para no mezclar diarios en un ordenador compartido. */
let name = ls('db') ?? 'diveglobe', owned: boolean | undefined
const open = new Map<string, Promise<IDBPDatabase>>()
const db = (n = name) => {
  let p = open.get(n); if (p) return p
  const drop = () => { if (open.get(n) === p) open.delete(n) }
  p = openDB(n, 4, {
    upgrade(d, from) {
      if (from < 1) { d.createObjectStore('dives', { keyPath: 'id' }); d.createObjectStore('custom', { keyPath: 'id' }); d.createObjectStore('kv') }
      if (from < 2) { d.createObjectStore('media', { keyPath: 'id' }); d.createObjectStore('blobs') }
      if (from < 3) d.createObjectStore('friends', { keyPath: 'id' })
      if (from < 4) d.createObjectStore('outbox', { keyPath: 'key' })
    },
    blocking(_c, _b, e) { (e.target as IDBDatabase).close(); drop() }, terminated: drop,
  })
  open.set(n, p); p.catch(drop); return p
}
let onWrite = () => {}
/** Avisa de que hay algo nuevo que subir. */
export const whenWritten = (f: () => void) => { onWrite = f }
const isOwned = async () => owned ??= !!await (await db()).get('kv', 'owner')

/* Reloj que nunca va por detrás de lo último visto en la nube: si otro dispositivo adelanta, lo que se edita aquí después sigue ganando. */
let seen = 0
export const tick = (remote?: number) => { if (remote) { seen = Math.max(seen, remote); return seen } return seen = Math.max(Date.now(), seen + 1) }

export const loadAll = async () => { const d = await db(); return { dives: await d.getAll('dives') as Dive[], custom: await d.getAll('custom') as Site[], media: await d.getAll('media') as Media[], friends: await d.getAll('friends') as Friend[], me: await d.get('kv', 'me') as Me | undefined ?? null } }
export const getKv = async <T>(k: string) => await (await db()).get('kv', k) as T | undefined
export const putKv = async (k: string, v: unknown) => { await (await db()).put('kv', v, k) }
export const putMe = (me: Me) => putKv('me', me)

/** Guarda y, si el diario es de alguien con cuenta, lo apunta en la cola en la misma transacción. `quiet`: viene de la nube. */
export async function putAll(store: Store, items: (Dive | Site | Media | Friend)[], quiet = false) {
  if (!items.length) return; const d = await db(), queue = !quiet && SYNCED.has(store) && await isOwned(), t = d.transaction([store, 'outbox'], 'readwrite')
  for (const i of items) { void t.objectStore(store).put(i); if (!queue) continue; void t.objectStore('outbox').put({ key: `${store}/${i.id}`, at: tick() }); if (store === 'media' && !(i as Media).small && (i as Media).thumb) void t.objectStore('outbox').put({ key: `blob/${i.id}`, at: tick() }) }
  await t.done; if (queue) onWrite()
}
export async function del(store: Store, id: string, quiet = false) {
  const d = await db(), queue = !quiet && SYNCED.has(store) && await isOwned(), media = store === 'media', t = d.transaction([store, 'outbox', 'blobs'], 'readwrite')
  void t.objectStore(store).delete(id); if (media) { void t.objectStore('blobs').delete(id); void t.objectStore('outbox').delete('blob/' + id) } if (queue) void t.objectStore('outbox').put({ key: `${store}/${id}`, at: tick(), gone: true })
  await t.done; if (queue) onWrite()
}
export const putBlob = async (id: string, b: Blob) => { await (await db()).put('blobs', b, id) }
export const getBlob = async (id: string) => await (await db()).get('blobs', id) as Blob | undefined

export const outbox = async () => await (await db()).getAll('outbox') as Out[]
export async function enqueue(keys: string[]) { const t = (await db()).transaction('outbox', 'readwrite'); for (const key of keys) void t.store.put({ key, at: tick() }); await t.done }
/** Quita de la cola lo ya subido, salvo lo que se haya vuelto a tocar mientras tanto. */
export async function settle(done: Out[]) { const t = (await db()).transaction('outbox', 'readwrite'); for (const o of done) { const now = await t.store.get(o.key) as Out | undefined; if (now?.at === o.at) void t.store.delete(o.key) } await t.done }

// ───────────── de quién es el diario ─────────────
const book = (): Record<string, string> => { try { return JSON.parse(ls('dbs') ?? '{}') } catch { return {} } }
const use = (n: string) => { name = n; owned = undefined; setLs('db', n) }
export const ownerOf = () => getKv<string>('owner')

/** Prepara el diario de quien acaba de entrar. Devuelve true si lo que había sin cuenta pasa a ser suyo y hay que subirlo. */
export async function enter(uid: string): Promise<boolean> {
  const was = name, who = await ownerOf(), mine = book()[uid]; if (who === uid) { owned = true; return false }
  const settleIn = async (n: string) => { use(n); await putKv('owner', uid); owned = true; setLs('dbs', JSON.stringify({ ...book(), [uid]: n })) }
  if (who) { await settleIn(mine ?? `diveglobe-${uid.slice(0, 8)}`); return false }
  if (!mine || mine === was) { await settleIn(was); return true }
  // ya tenía diario aquí: lo apuntado sin entrar se le suma
  const from = await db(was), rows = await Promise.all((['dives', 'custom', 'media', 'friends'] as Store[]).map(async s => [s, await from.getAll(s)] as const)), ids = await from.getAllKeys('blobs'), blobs = await from.getAll('blobs')
  await settleIn(mine); for (const [s, l] of rows) await putAll(s, l); for (const [i, k] of ids.entries()) await putBlob(String(k), blobs[i])
  await enqueue((rows[2][1] as Media[]).map(m => 'blob/' + m.id)); const t = from.transaction(['dives', 'custom', 'media', 'friends', 'blobs', 'kv'], 'readwrite'); for (const s of t.objectStoreNames) void t.objectStore(s).clear(); await t.done; return false
}
/** Al salir, este navegador vuelve a un diario en blanco. El de la persona se queda guardado aparte por si vuelve. */
export function leave() { use(`diveglobe-${Date.now().toString(36)}`) }
/** Borra de este navegador el diario abierto. Se vacía ya; quitar la base en sí puede tener que esperar a que otra pestaña la suelte. */
export async function wipe(uid: string) {
  const n = name, d = await db(), t = d.transaction(d.objectStoreNames, 'readwrite'); for (const s of d.objectStoreNames) void t.objectStore(s).clear(); await t.done
  d.close(); open.delete(n); const { [uid]: _, ...rest } = book(); setLs('dbs', JSON.stringify(rest)); leave(); void deleteDB(n).catch(() => {})
}
