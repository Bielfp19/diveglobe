import { IDBFactory } from 'fake-indexeddb'
import 'fake-indexeddb/auto'
import { beforeAll, beforeEach, expect, it, vi } from 'vitest'
import type { Dive } from '../src/types'
import { mergeProfile } from '../src/lib/sync'
import { database } from './backend/db'

let d: Awaited<ReturnType<typeof database>>, n = 0, online = true
const me = { uid: '' }
vi.mock('../src/lib/cloud', () => ({
  CloudError: class extends Error { constructor(public code: string, m: string) { super(m) } }, cloudOn: true, putPhoto: async () => {}, getPhoto: async () => { throw 0 }, dropPhotos: async () => {},
  rpc: async (fn: string, args = {}) => { const { CloudError } = await import('../src/lib/cloud'); if (!online) throw new CloudError('offline', 'sin red'); try { return await d.rpc(me.uid, fn, JSON.parse(JSON.stringify(args))) } catch (e: any) { throw new CloudError(e.code ?? 'XX', e.message) } },
}))
/** Un navegador nuevo: su IndexedDB, su localStorage y sus módulos recién cargados. */
async function device() {
  const idb = new IDBFactory(), map = new Map<string, string>(), ls = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), removeItem: (k: string) => void map.delete(k) }
  const here = () => { (globalThis as any).indexedDB = idb; Object.defineProperty(globalThis, 'localStorage', { value: ls, configurable: true }) }
  here(); vi.resetModules(); const db = await import('../src/lib/db'), sync = await import('../src/lib/sync')
  return { db, here, sync: async () => { here(); return sync.syncAll(me.uid, false) }, all: async () => { here(); return db.loadAll() }, put: async (...x: Dive[]) => { here(); await db.putAll('dives', x) }, enter: async () => { here(); return db.enter(me.uid) } }
}
const dive = (id: string, o: Partial<Dive> = {}): Dive => ({ id, date: '2026-08-02T10:05', name: 'Dolfi Nord', maxDepth: 24, species: ['Mola mola'], source: 'manual', ...o })
const ids = (l: { id: string }[]) => l.map(x => x.id).sort()
it('un perfil recibido borra la foto que ya no tiene', () => {
  const current = { id: 'u', name: 'Ona', color: '#123456', photo: 'avatar', lang: 'ca', guided: true }, received = { ...current, photo: undefined }
  expect(mergeProfile(current, received).photo).toBeUndefined()
  expect(mergeProfile(current, { ...current, photo: 'nova' }).photo).toBe('nova')
})
beforeAll(async () => { d = await database() }, 60000)
beforeEach(async () => { online = true; me.uid = await d.user('U' + ++n); await d.rpc(me.uid, 'profile_save', { name: 'Ona' }) })

it('el diario que ya tenías sube al entrar y aparece en el otro dispositivo', async () => {
  const a = await device(), b = await device(); await a.put(dive('1'), dive('2', { date: '2026-08-05', notes: 'hola', profile: [[0, 0], [60, 12]] })); expect(await a.db.outbox()).toHaveLength(0)
  expect(await a.enter()).toBe(true); await a.sync(); expect(await a.db.outbox()).toHaveLength(0)
  await b.enter(); await b.sync(); const l = (await b.all()).dives; expect(ids(l)).toEqual(['1', '2']); expect(l.find(x => x.id === '2')).toEqual(dive('2', { date: '2026-08-05', notes: 'hola', profile: [[0, 0], [60, 12]] }))
})
it('las botellas y los datos avanzados se sincronizan y se borran entre dispositivos, sin llegar al diario de amigos', async () => {
  const a = await device(), b = await device()
  await a.enter(); await b.enter()
  const owner = me.uid, friend = await d.user('adv-' + n)
  await d.rpc(friend, 'profile_save', { name: 'Amiga de prueba' })
  await d.rpc(friend, 'invite_accept', { code: await d.rpc(owner, 'invite_mine') })
  const adv = {
    gfLow: 30, gfHigh: 80, avgDepth: 15,
    tanks: [{ oxygen: 32, startPressure: 210, endPressure: 70 }, { oxygen: 50, volume: 7 }],
    stops: Array.from({ length: 60 }, (_, i) => ({ at: 100 + i * 60, stopDepth: 21 - i % 6 * 3, stopTime: 120 })),
  }
  await a.put(dive('advanced', { extra: { weight: 4, adv } }))
  await a.sync(); await b.sync()
  expect((await b.all()).dives[0].extra).toEqual({ weight: 4, adv })
  const [shared] = await d.rpc(friend, 'friends_pull', { known: {} })
  expect(shared.dives).toHaveLength(1)
  expect(shared.dives[0]).not.toHaveProperty('extra')
  await b.put(dive('advanced', { extra: { weight: 4, adv: { avgDepth: 15 } } }))
  await b.sync(); await a.sync()
  expect((await a.all()).dives[0].extra).toEqual({ weight: 4, adv: { avgDepth: 15 } })
  await a.put(dive('advanced'))
  await a.sync(); await b.sync()
  expect((await b.all()).dives[0].extra).toBeUndefined()
})
it('lo apuntado sin cobertura espera y sale después; los borrados también viajan', async () => {
  const a = await device(), b = await device(); await a.enter(); await b.enter(); await a.put(dive('1')); await a.sync(); await b.sync()
  online = false; await b.put(dive('3', { date: '2026-09-01' })); b.here(); await b.db.del('dives', '1'); await expect(b.sync()).rejects.toThrow(/sin red/); expect(await b.db.outbox()).toHaveLength(2)
  online = true; await b.sync(); await a.sync(); expect(ids((await a.all()).dives)).toEqual(['3'])
})
it('si los dos tocan la misma, gana la última edición en ambos', async () => {
  const a = await device(), b = await device(); await a.enter(); await b.enter(); await a.put(dive('1')); await a.sync(); await b.sync()
  await a.put(dive('1', { notes: 'primera' })); await new Promise(r => setTimeout(r, 5)); await b.put(dive('1', { notes: 'última' })); await b.sync(); await a.sync(); await b.sync()
  for (const x of [a, b]) expect((await x.all()).dives[0].notes).toBe('última')
})
it('la misma inmersión importada en dos sitios se une sin perder nada', async () => {
  const a = await device(), b = await device(); await a.put(dive('pc', { temp: 17, species: ['Mola mola'] })); await b.put(dive('mòbil', { date: '2026-08-02T10:07', notes: 'quina visibilitat', species: ['Octopus vulgaris'] }))
  await a.enter(); await a.sync(); await b.enter(); await b.sync(); await a.sync()
  for (const x of [a, b]) { const l = (await x.all()).dives; expect(l).toHaveLength(1); expect(l[0]).toMatchObject({ id: 'pc', temp: 17, notes: 'quina visibilitat' }); expect([...l[0].species].sort()).toEqual(['Mola mola', 'Octopus vulgaris']) }
})
it('una ficha imposible no frena las demás y se queda en el dispositivo', async () => {
  const a = await device(), b = await device(); await a.enter(); await a.put(dive('1'), dive('mala', { date: '2026-13-45' }), dive('rara', { date: '2026-08-09', maxDepth: 9999, source: 'xxx' as any }), dive('4', { date: '2026-08-11' })); await a.sync()
  expect(ids((await a.all()).dives)).toEqual(['1', '4', 'mala', 'rara']); await b.enter(); await b.sync(); expect(ids((await b.all()).dives)).toEqual(['1', '4'])
})
it('cientos de inmersiones pasan en tandas', async () => {
  const a = await device(), b = await device(); await a.put(...Array.from({ length: 420 }, (_, i) => dive('i' + i, { name: 'Lloc ' + i }))); await a.enter(); await a.sync(); await b.enter(); await b.sync(); expect((await b.all()).dives).toHaveLength(420)
}, 60000)
it('dos personas en el mismo ordenador no se mezclan', async () => {
  const a = await device(), ona = me.uid; await a.put(dive('ona')); await a.enter(); await a.sync(); a.here(); a.db.leave(); expect((await a.all()).dives).toHaveLength(0)
  me.uid = await d.user('V' + n); await d.rpc(me.uid, 'profile_save', { name: 'Pau' }); await a.put(dive('pau', { date: '2025-01-01' })); await a.enter(); await a.sync(); expect(ids((await a.all()).dives)).toEqual(['pau'])
  a.here(); a.db.leave(); await a.put(dive('suelta', { date: '2024-01-01' })); me.uid = ona; await a.enter(); await a.sync(); expect(ids((await a.all()).dives)).toEqual(['ona', 'suelta'])
})
it('amigos en directo: llegan, cambian y se van', async () => {
  const a = await device(), b = await device(), ona = me.uid, biel = await d.user('W' + n); await d.rpc(biel, 'profile_save', { name: 'Biel' }); a.here(); await a.db.putAll('friends', [{ id: 'viejo-enlace', name: 'Biel', at: '2026-01-01', color: '#ffffff', shown: true, dives: [] }])
  await a.enter(); await d.rpc(ona, 'invite_accept', { code: await d.rpc(biel, 'invite_mine') }); let f = (await a.sync()).friends; expect(f).toHaveLength(1); expect((await a.all()).friends.map(x => x.id)).toEqual([biel])
  await d.rpc(biel, 'sync', { changes: { dives: [{ ...dive('x'), edited: new Date().toISOString() }] }, since: 0 }); f = (await a.sync()).friends; expect(f[0].dives).toHaveLength(1); f = (await a.sync()).friends; expect(f[0].dives).toHaveLength(1)
  await d.rpc(biel, 'friend_remove', { friend: ona }); expect((await a.sync()).friends).toHaveLength(0); expect((await a.all()).friends).toHaveLength(0); void b
})
it('borrar la cuenta vacía el diario aunque otra pestaña lo tenga abierto', async () => {
  const a = await device(); await a.put(dive('1')); await a.enter(); await a.sync()
  const other = await new Promise<IDBDatabase>(r => { const q = indexedDB.open(localStorage.getItem('db') ?? 'diveglobe'); q.onsuccess = () => r(q.result) })
  await a.db.wipe(me.uid); expect((await a.all()).dives).toHaveLength(0); expect(localStorage.getItem('dbs')).toBe('{}')
  expect(await new Promise(r => { const q = other.transaction('dives').objectStore('dives').count(); q.onsuccess = () => r(q.result) })).toBe(0); other.close()
})
