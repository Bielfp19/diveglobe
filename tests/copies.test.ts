import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, expect, it, vi } from 'vitest'
import type { Media } from '../src/types'
import { clipGuess, clipRate } from '../src/lib/copies'

// la nube y la parte del navegador (lienzo, WebCodecs) se simulan: aquí se prueba qué se sube, qué se apunta y qué se avisa
const cloud = vi.hoisted(() => ({ photos: [] as string[], clips: [] as string[], full: '' as '' | 'all', used: 0 }))
vi.mock('../src/lib/cloud', () => {
  class CloudError extends Error { constructor(public code: string, m: string) { super(m) } }
  return {
    CloudError, cloudOn: true, rpc: async () => { throw new CloudError('offline', 'no') }, getPhoto: async () => { throw 0 }, dropPhotos: async () => {},
    putPhoto: async (_u: string, id: string) => { if (cloud.full === 'all') throw new CloudError('full', 'media'); cloud.photos.push(id) },
    putClip: async (_u: string, id: string) => { cloud.clips.push(id) },
    space: async () => ({ used: cloud.used, quota: 150e6, clips: 125e6 }),
  }
})
vi.mock('../src/lib/media', () => ({ light: async () => new Blob(['l']), thumbOf: async (b: Blob) => b }))
vi.mock('../src/lib/copies', async o => ({ ...await o<typeof import('../src/lib/copies')>(), photoCopy: async () => new Blob(['p']), videoCopy: async () => new Blob(['v']) }))

const link = (id: string, kind: Media['kind'], dur?: number): Media => ({ id, kind, name: 'GoPro', size: 0, full: false, thumb: new Blob(['t']), link: { from: 'gopro', share: 'https://gopro.com/v/x', item: id, pic: 'p', ...(dur && { dur }) } })
async function setup() {
  (globalThis as any).indexedDB = new IDBFactory(); const map = new Map<string, string>(); Object.defineProperty(globalThis, 'localStorage', { value: { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), removeItem: (k: string) => void map.delete(k) }, configurable: true })
  vi.resetModules(); const db = await import('../src/lib/db'), sync = await import('../src/lib/sync'); await db.enter('u1'); await db.putAll('media', [link('f1', 'photo'), link('v1', 'video', 60)])
  const said: [number, string | null][] = [], run = () => sync.photos('u1', () => {}, undefined, (s, full) => said.push([s.used, full]))
  return { db, run, said, kept: async () => Object.fromEntries((await db.loadAll()).media.map(m => [m.id, !!m.link?.kept])) }
}
beforeEach(() => { cloud.photos = []; cloud.clips = []; cloud.full = ''; cloud.used = 0 })

it('el vídeo pequeño cabe en 40 MB: 500 kbps de normal, menos si es largo', () => {
  expect(clipRate(60)).toBe(500_000); expect(clipRate(3 * 3600)).toBe(120_000)
  for (const s of [30, 600, 1800]) expect(clipGuess(s)).toBeLessThan(45e6)
  expect(clipGuess(60)).toBeGreaterThan(4e6)
})
it('lo que vive en un enlace se guarda en pequeño y queda apuntado', async () => {
  const x = await setup(); await x.run()
  // la foto, y del vídeo su portada (como siempre) y el vídeo pequeño
  expect(cloud.photos).toEqual(['f1', 'v1']); expect(cloud.clips).toEqual(['v1']); expect(await x.kept()).toEqual({ f1: true, v1: true }); expect(x.said).toEqual([[0, null]])
  expect((await x.db.loadAll()).media.find(m => m.id === 'f1')!.small).toBe(true)
  // ya guardado: otra vuelta no lo repite
  await x.run(); expect(cloud.photos).toEqual(['f1', 'v1']); expect(cloud.clips).toEqual(['v1'])
})
it('si los vídeos ya no caben, las fotos sí, y se avisa', async () => {
  const x = await setup(); cloud.used = 124e6; await x.run()
  expect(cloud.photos).toEqual(['f1', 'v1']); expect(cloud.clips).toEqual([]); expect(await x.kept()).toEqual({ f1: true, v1: false }); expect(x.said.at(-1)).toEqual([124e6, 'clips'])
  // al liberar sitio, el vídeo entra en la vuelta siguiente
  cloud.used = 10e6; await x.run(); expect(cloud.clips).toEqual(['v1']); expect(x.said.at(-1)).toEqual([10e6, null])
})
it('si no cabe nada, se queda en la cola para más adelante', async () => {
  const x = await setup(); cloud.full = 'all'; await x.run()
  expect(cloud.photos).toEqual([]); expect(x.said.at(-1)?.[1]).toBe('all'); expect((await x.db.outbox()).some(o => o.key === 'blob/f1')).toBe(true)
  cloud.full = ''; await x.run(); expect(cloud.photos).toEqual(['f1', 'v1']); expect(await x.kept()).toEqual({ f1: true, v1: true })
})
