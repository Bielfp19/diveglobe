import { openDB } from 'idb'
import type { Dive, Media, Site } from '../types'
type Store = 'dives' | 'custom' | 'media'
const db = () => openDB('diveglobe', 2, {
  upgrade(d, from) {
    if (from < 1) { d.createObjectStore('dives', { keyPath: 'id' }); d.createObjectStore('custom', { keyPath: 'id' }); d.createObjectStore('kv') }
    if (from < 2) { d.createObjectStore('media', { keyPath: 'id' }); d.createObjectStore('blobs') }
  },
  blocking(_c, _b, e) { (e.target as IDBDatabase).close() },
})
export const loadAll = async () => { const d = await db(); return { dives: await d.getAll('dives') as Dive[], custom: await d.getAll('custom') as Site[], media: await d.getAll('media') as Media[] } }
export async function putAll(store: Store, items: (Dive | Site | Media)[]) { const d = await db(), t = d.transaction(store, 'readwrite'); for (const i of items) void t.store.put(i); await t.done }
export const del = async (store: Store, id: string) => (await db()).delete(store, id)
export const putBlob = async (id: string, b: Blob) => { await (await db()).put('blobs', b, id) }
export const getBlob = async (id: string) => await (await db()).get('blobs', id) as Blob | undefined
export const delMedia = async (id: string) => { const t = (await db()).transaction(['media', 'blobs'], 'readwrite'); void t.objectStore('media').delete(id); void t.objectStore('blobs').delete(id); await t.done }
