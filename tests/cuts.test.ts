import { describe, expect, it } from 'vitest'
import { areas, areaZone, gather, hotOf } from '../src/lib/cuts'
import { legOf, plan, windows, type Look, type Shot, type Source, type Story } from '../src/lib/reel'
import type { Zone } from '../src/lib/data'
import type { Dive, Media, Site } from '../src/types'

const site = (id: string, lat: number, lon: number, cc = 'ES'): Site => ({ id, name: id, lat, lon, tier: 'dive', type: null, cc, depth: null, diff: 0, src: '', alt: [], also: [] })
const byId = new Map([site('medes', 42.05, 3.22), site('formigues', 41.86, 3.19), site('thila', 4.17, 73.4, 'MV')].map(s => [s.id, s]))
const dive = (id: string, siteId: string, date: string, species: string[] = []): Dive => ({ id, date, name: siteId, siteId, species, source: 'manual' })
const media = (id: string, p: Partial<Media>): Media => ({ id, kind: 'photo', name: id, size: 1, full: false, ...p } as Media)
const D = [dive('a', 'medes', '2025-06-14T10:00', ['Epinephelus marginatus']), dive('b', 'formigues', '2026-07-01T10:00'), dive('c', 'thila', '2026-02-03T08:00', ['Rhincodon typus'])]
const M = [media('1', { diveId: 'a', seen: ['Epinephelus marginatus'] }), media('2', { diveId: 'b' }), media('3', { diveId: 'c', kind: 'video', seen: ['Rhincodon typus'], marks: [[12, 'Rhincodon typus'], [30, 'Manta alfredi']] }),
  media('4', { siteId: 'thila', taken: '2026-02-04T09:10:00', seen: ['Rhincodon typus'] }), media('5', { taken: '2026-03-01T12:00:00' }), media('6', { siteId: 'medes' })]

describe('qué entra en una película', () => {
  it('las inmersiones elegidas y sus archivos', () => { const g = gather({ dives: ['a', 'b'] }, D, M, byId); expect(g.media.map(m => m.id)).toEqual(['1', '2']); expect(g.dives.map(d => d.id)).toEqual(['a', 'b']) })
  it('los archivos sueltos de un punto entran como una inmersión de ese día', () => {
    const g = gather({ dives: ['c'], loose: ['thila'] }, D, M, byId), x = g.dives.find(d => d.id.startsWith('~'))!
    expect(g.media.map(m => m.id)).toEqual(['3', '4']); expect(x).toMatchObject({ siteId: 'thila', date: '2026-02-04T09:10', species: ['Rhincodon typus'] }); expect(g.media[1].diveId).toBe(x.id)
  })
  it('con todo entran también los sueltos sin punto, pero no los que no tienen fecha', () => { const g = gather({ dives: D.map(d => d.id), loose: true }, D, M, byId); expect(g.media.map(m => m.id)).toEqual(['1', '2', '3', '4', '5']) })
  it('con un animal, solo donde sale, y solo las inmersiones que lo tienen', () => {
    const g = gather({ dives: D.map(d => d.id), loose: true, sp: 'Rhincodon typus' }, D, M, byId); expect(g.media.map(m => m.id)).toEqual(['3', '4']); expect(g.dives.map(d => d.id)).toEqual(['c', '~thila~2026-02-04'])
    expect(hotOf(M[2], 'Rhincodon typus')).toEqual([12]); expect(hotOf(M[2])).toEqual([12, 30])
  })
})

describe('zonas', () => {
  const zones: Zone[] = [{ q: '1', es: 'Islas Medas', en: 'Medes', alt: [], lat: 42.05, lon: 3.22, z: 13 }, { q: '2', es: 'Costa Brava', en: 'Costa Brava', alt: [], lat: 41.95, lon: 3.1, z: 8 }, { q: '3', es: 'Maldivas', en: 'Maldives', alt: [], lat: 3.2, lon: 73.2, z: 6 }]
  it('junta puntos cercanos aunque sean de viajes distintos, y les pone el nombre más amplio', () => {
    const a = areas(D, byId); expect(a.map(x => x.dives.map(d => d.id).sort())).toEqual([['a', 'b'], ['c']]); expect(a[0].sites.sort()).toEqual(['formigues', 'medes'])
    expect(areaZone(a[0], zones)?.es).toBe('Costa Brava'); expect(areaZone(a[1], zones)?.es).toBe('Maldivas')
  })
})

const look = (t: number, sharp = .6): Look => ({ t, sharp, light: .4, move: 0, sig: Array.from({ length: 64 }, (_, i) => (i * 7 + t * 13) % 11 / 11) })
const video = (id: string, diveId: string, len: number, marks: [number, string][] = []): Source => ({ m: { id, diveId, kind: 'video', name: id, size: 1, full: true, taken: '', marks } as Media, len, looks: Array.from({ length: 20 }, (_, i) => look(len * (i + .5) / 20, i === 3 ? .8 : .5)), w: 1920, h: 1080, moving: true })
const story = (sp?: string, ...d: Dive[]): Story => ({ title: 'x', place: '', date: '', facts: [], legs: d.map(x => legOf(x, x.name, '', '', [])), seen: [], words: { min: 'min', seen: 'x' }, sp })

describe('los trozos', () => {
  it('con un animal, el trozo va donde sale', () => { const w = windows(video('v', 'a', 60, [[40, 'R']]), 3.6, 3, [40], true); expect(w).toHaveLength(1); expect(w[0].from).toBeCloseTo(38.2) })
  it('sin animal elegido, donde se apuntó uno vale más', () => { const v = video('v', 'a', 60), plain = windows(v, 3.6, 1)[0].from, w = windows(v, 3.6, 1, [52.5])[0].from; expect(plain).not.toBeCloseTo(w); expect(Math.abs(w + 1.8 - 52.5)).toBeLessThan(2.5) })
  it('la peli de un animal se centra en sus segundos', () => {
    const r = plan([video('v', 'c', 90, [[20, 'Rhincodon typus'], [70, 'Rhincodon typus'], [45, 'Manta alfredi']])], story('Rhincodon typus', dive('c', 'thila', '2026-02-03T08:00'))), l = r.scenes.filter((s): s is Shot => s.kind === 'shot')
    expect(l.map(s => Math.round(s.from + 1.8)).sort()).toEqual([20, 70])
  })
  it('con muchas inmersiones en el mismo punto, un rótulo por punto y no se alarga', () => {
    const many = Array.from({ length: 30 }, (_, i) => dive('d' + i, i < 20 ? 'medes' : 'formigues', `2026-0${1 + (i % 9)}-1${i % 10}T10:00`)), src = many.map(d => video('v' + d.id, d.id, 20))
    const r = plan(src, story(undefined, ...many)), titles = r.scenes.filter(s => s.kind === 'title').length
    expect(r.scenes.filter(s => s.kind === 'shot').length).toBeLessThanOrEqual(14); expect(titles).toBeLessThanOrEqual(14); expect(r.len).toBeLessThan(150)
  })
})
