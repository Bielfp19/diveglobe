import { describe, expect, it } from 'vitest'
import { photoMeta, videoMeta } from '../src/lib/mediaMeta'
import { clockShift, diveAt, nearest, placeAll, sessions, shifted, tripSites } from '../src/lib/placeMedia'
import { siteStats, spotsOf, tripsOf } from '../src/lib/trips'
import type { Dive, Site } from '../src/types'
import { exifJpeg, goproMp4 } from './fixtures'

const site = (id: string, lat: number, lon: number, tier = 'dive', cc = 'ES') => ({ id, name: id, lat, lon, tier, cc, alt: [], also: [], src: 'x' }) as unknown as Site
const dive = (id: string, date: string, siteId?: string, x: Partial<Dive> = {}): Dive => ({ id, date, name: siteId ?? 'sin', siteId, species: [], source: 'manual', ...x })
const blob = (b: Uint8Array) => new Blob([b as BlobPart])
const sites = [site('medes', 42.0427, 3.2264), site('vaca', 42.0475, 3.2262), site('yongala', -19.3045, 147.6217, 'dive', 'AU')]

describe('metadatos', () => {
  it('foto: fecha y GPS del EXIF, también en el hemisferio sur', async () => {
    const a = await photoMeta(blob(exifJpeg('2025:06:14 10:31:00', 42.0427, 3.2264))); expect(a.taken).toBe('2025-06-14T10:31:00'); expect(a.lat).toBeCloseTo(42.0427, 4); expect(a.lon).toBeCloseTo(3.2264, 4)
    const b = await photoMeta(blob(exifJpeg('2025:06:14 10:31:00', -19.3045, 147.6217))); expect(b.lat).toBeCloseTo(-19.3045, 4)
  })
  it('foto sin GPS o sin EXIF', async () => {
    const a = await photoMeta(blob(exifJpeg('2025:06:14 10:31:00'))); expect(a).toEqual({ taken: '2025-06-14T10:31:00' })
    expect((await photoMeta(blob(new Uint8Array([1, 2, 3])))).taken).toBeUndefined()
  })
  it('GoPro: salta las muestras sin señal y respeta la hora de la cámara', async () => {
    const m = await videoMeta(blob(goproMp4('2025-06-14T10:31:00', 42.0427, 3.2264))); expect(m.taken).toBe('2025-06-14T10:31:00'); expect(m.lat).toBeCloseTo(42.0427, 5); expect(m.lon).toBeCloseTo(3.2264, 5)
  })
  it('GoPro sin señal en todo el vídeo: solo la hora', async () => { const m = await videoMeta(blob(goproMp4('2025-06-14T10:31:00', 1, 1, true))); expect(m.lat).toBeUndefined(); expect(m.taken).toBe('2025-06-14T10:31:00') })
  it('vídeo cortado no rompe nada', async () => { const b = goproMp4('2025-06-14T10:31:00', 42, 3); expect(await videoMeta(blob(b.slice(0, 60)))).toEqual({}) })
})

describe('asignar al punto', () => {
  it('GPS → punto más cercano, y la inmersión de esa hora', () => {
    expect(nearest(42.0426, 3.2266, sites, new Set())[0].s.id).toBe('medes')
    expect(placeAll([{ taken: '2025-06-14T10:31:00', lat: 42.0426, lon: 3.2266 }], [dive('a', '2025-06-14T10:20', 'medes')], sites)[0]).toEqual({ siteId: 'medes', diveId: 'a', how: 'gps' })
  })
  it('sin GPS usa la hora y distingue dos inmersiones del mismo día', () => {
    const d = [dive('a', '2025-06-14T10:20', 'medes', { duration: 48 }), dive('b', '2025-06-14T12:40', 'vaca', { duration: 40 })]
    expect(placeAll([{ taken: '2025-06-14T10:45:00' }, { taken: '2025-06-14T13:00:00' }, { taken: '2025-06-14T20:00:00' }], d, sites).map(p => p.diveId)).toEqual(['a', 'b', undefined])
  })
  it('un solo lugar ese día; otro día no se inventa nada', () => { expect(diveAt('2025-06-14T20:00:00', [dive('a', '2025-06-14T10:20', 'medes')]).how).toBe('day'); expect(placeAll([{ taken: '2025-06-20T20:00:00' }], [dive('a', '2025-06-14T10:20', 'medes')], sites)[0].how).toBe('none') })
  it('clip sumergido sin GPS hereda el sitio del clip de superficie', () => { expect(placeAll([{ taken: '2025-06-14T10:00:00', lat: 42.0427, lon: 3.2264 }, { taken: '2025-06-14T10:25:00' }], [], sites)[1]).toMatchObject({ siteId: 'medes', how: 'near' }) })
  it('GPS en medio de tierra no se asigna', () => { expect(placeAll([{ lat: 41.6, lon: -4.7 }], [], sites)[0].how).toBe('none') })
})

describe('carga masiva', () => {
  const d = [dive('a', '2025-06-14T10:20', 'medes', { duration: 45 }), dive('b', '2025-06-14T15:00', 'vaca', { duration: 50 }), dive('c', '2025-06-16T09:00', 'yongala')]
  it('descubre que la cámara iba dos horas atrasada', () => {
    const m = ['2025-06-14T08:30:00', '2025-06-14T08:50:00', '2025-06-14T13:10:00'].map(taken => ({ taken }))
    expect(clockShift(m, d)).toBe(2); expect(shifted('2025-06-14T23:30:00', 2)).toBe('2025-06-15T01:30:00')
    expect(clockShift([{ taken: '2025-06-14T10:30:00' }, { taken: '2025-06-14T15:20:00' }], d)).toBe(0)
    expect(clockShift(m, [dive('x', '2025-06-14', 'medes')])).toBe(0) // sin horas apuntadas no se toca nada
    expect(clockShift([{ taken: '2025-06-14T08:30:00' }, { taken: '2025-06-20T03:00:00' }], d)).toBe(0) // con un solo acierto no basta
  })
  it('separa los ratos de un mismo día', () => {
    expect(sessions(['2025-06-14T10:00:00', '2025-06-14T10:40:00', '2025-06-14T15:10:00', undefined, '2025-06-15T09:00:00', '2025-06-14T09:30:00'])).toEqual([1, 1, 2, 0, 1, 1])
  })
  it('sin GPS propone los puntos del mismo viaje, del día más cercano primero', () => {
    expect(tripSites('2025-06-15', d)).toEqual(['medes', 'vaca', 'yongala']); expect(tripSites('2025-06-17', d)).toEqual(['yongala', 'medes', 'vaca']); expect(tripSites('2025-08-01', d)).toEqual([]); expect(tripSites(undefined, d)).toEqual([])
  })
})

describe('viajes y estadísticas', () => {
  const by = new Map(sites.map(s => [s.id, s])), d = [dive('a', '2025-06-14T10:20', 'medes', { maxDepth: 20, temp: 17, duration: 40, species: ['Mola mola', 'Mola mola'] }), dive('b', '2025-06-15', 'medes', { maxDepth: 30, species: ['Mola mola'] }), dive('c', '2025-06-16', 'vaca'), dive('e', '2025-06-18', 'yongala'), dive('f', '2026-06-18', 'medes'), dive('g', '2026-06-18')]
  it('separa viajes por distancia y por tiempo', () => { expect(tripsOf(d, by).map(t => t.dives.map(x => x.id).join(''))).toEqual(['f', 'e', 'abc']); expect(spotsOf(d, by)).toHaveLength(3) })
  it('cuenta cada animal una vez por inmersión', () => { const s = siteStats(d.filter(x => x.siteId === 'medes')); expect(s.seen).toEqual([['Mola mola', 2]]); expect([s.count, s.deepest, s.avgDepth, s.minutes]).toEqual([3, 30, 25, 40]) })
})
