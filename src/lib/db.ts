import { openDB } from 'idb'
import type { Dive, Site } from '../types'
const db = () => openDB('diveglobe', 1, { upgrade(d) { d.createObjectStore('dives', { keyPath: 'id' }); d.createObjectStore('custom', { keyPath: 'id' }); d.createObjectStore('kv') } })
export const loadAll = async () => { const d = await db(); return { dives: await d.getAll('dives') as Dive[], custom: await d.getAll('custom') as Site[] } }
export async function putAll(store: 'dives' | 'custom', items: (Dive | Site)[]) { const d = await db(), t = d.transaction(store, 'readwrite'); for (const i of items) void t.store.put(i); await t.done }
export const del = async (store: 'dives' | 'custom', id: string) => (await db()).delete(store, id)
