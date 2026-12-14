import { openDB } from 'idb'
import type { Dive, Media, Site } from '../types'
import type { Friend, Me } from './friends'
type Store = 'dives' | 'custom' | 'media' | 'friends'
const db = () => openDB('diveglobe', 3, {
  upgrade(d, from) {
    if (from < 1) { d.createObjectStore('dives', { keyPath: 'id' }); d.createObjectStore('custom', { keyPath: 'id' }); d.createObjectStore('kv') }
    if (from < 2) { d.createObjectStore('media', { keyPath: 'id' }); d.createObjectStore('blobs') }
    if (from < 3) d.createObjectStore('friends', { keyPath: 'id' })
  },
  blocking(_c, _b, e) { (e.target as IDBDatabase).close() },
})
export const loadAll = async () => { const d = await db(); return { dives: await d.getAll('dives') as Dive[], custom: await d.getAll('custom') as Site[], media: await d.getAll('media') as Media[], friends: await d.getAll('friends') as Friend[], me: await d.get('kv', 'me') as Me | undefined ?? null } }
export const putMe = async (me: Me) => { await (await db()).put('kv', me, 'me') }
export async function putAll(store: Store, items: (Dive | Site | Media | Friend)[]) { const d = await db(), t = d.transaction(store, 'readwrite'); for (const i of items) void t.store.put(i); await t.done }
export const del = async (store: Store, id: string) => (await db()).delete(store, id)
export const putBlob = async (id: string, b: Blob) => { await (await db()).put('blobs', b, id) }
export const getBlob = async (id: string) => await (await db()).get('blobs', id) as Blob | undefined
export const delMedia = async (id: string) => { const t = (await db()).transaction(['media', 'blobs'], 'readwrite'); void t.objectStore('media').delete(id); void t.objectStore('blobs').delete(id); await t.done }
