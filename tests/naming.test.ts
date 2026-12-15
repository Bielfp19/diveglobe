import { describe, expect, it } from 'vitest'
import { canName, clock, DIM, homeOf, moments, note, openBook, rank, ringOf, sightings, square, SURE } from '../src/lib/naming'
import type { Dive, Media, Site } from '../src/types'

const book = (rows: [number, number[]][]) => { const b = new ArrayBuffer(4 + rows.length * (4 + DIM)), d = new DataView(b); d.setInt32(0, rows.length, true); rows.forEach(([id, v], i) => { d.setInt32(4 + i * 4, id, true); v.forEach((x, j) => d.setInt8(4 + rows.length * 4 + i * DIM + j, x)) }); return openBook(b) }
const see = (...v: number[]) => { const x = new Float32Array(DIM); v.forEach((a, i) => { x[i] = a }); return x }
describe('reconocer', () => {
  const b = book([[11, [127, 0]], [22, [0, 127]], [33, [90, 90]]])
  it('gana el más parecido, sea cual sea el tamaño del vector', () => { const r = rank(see(8, .5), b, new Map()).top; expect(r[0].id).toBe(11); expect(r[0].p).toBeGreaterThan(SURE); expect(r.reduce((a, g) => a + g.p, 0)).toBeCloseTo(1) })
  it('da nota a todas, para afinar con una pista', () => { const { score } = rank(see(1, .2), b, new Map()); expect(score.size).toBe(3); expect(score.get(33)!).toBeGreaterThan(score.get(22)!) })
  it('en la duda decide lo visto en la zona; con la foto clara, la foto', () => { expect(rank(see(1, 1.01), book([[11, [127, 0]], [22, [0, 127]]]), new Map([[11, 400]])).top[0].id).toBe(11); expect(rank(see(1, 0), b, new Map([[22, 5000]])).top[0].id).toBe(11) })
  it('lo más probable va primero aunque no conste aquí, y lo dice; detrás, primero lo que sí consta', () => {
    const r = rank(see(127, 0), book([[11, [127, 0]], [22, [0, 127]], [33, [90, 90]], [44, [127, 40]]]), new Map([[22, 3], [33, 1]])).top
    expect(r.map(g => [g.id, g.here])).toEqual([[11, false], [33, true], [22, true], [44, false]])
    expect(rank(see(1), b, new Map()).top.every(g => g.here === undefined)).toBe(true)
  })
})
describe('la linterna', () => {
  it('el recorte no se sale de la imagen', () => { for (const g of [{ x: 0, y: 0, r: 100 }, { x: 1600, y: 900, r: 5000 }, { x: 800, y: 450, r: 1 }]) { const [x, y, a] = square(1600, 900, g); expect(x).toBeGreaterThanOrEqual(0); expect(y).toBeGreaterThanOrEqual(0); expect(x + a).toBeLessThanOrEqual(1600); expect(y + a).toBeLessThanOrEqual(900); expect(a).toBeGreaterThanOrEqual(24) } })
  it('un trazo es un círculo y un toque también', () => { expect(ringOf([[100, 100], [300, 120], [200, 300]], 1600, 900)).toEqual({ x: 200, y: 200, r: 100 }); expect(ringOf([[500, 400]], 1600, 900)).toEqual({ x: 500, y: 400, r: 162 }) })
  it('del vídeo, momentos nítidos y separados', () => { const l = Array.from({ length: 12 }, (_, i) => ({ t: i * 2, light: .5, sharp: i === 3 ? 9 : i === 4 ? 8 : i % 5, sig: [], move: 0 })), m = moments(l, 4); expect(m).toContain(6); expect(m).not.toContain(8); expect(m.every((t, i) => !i || t - m[i - 1] >= 22 / 5)).toBe(true); expect(moments([], 4)).toEqual([]) })
})
describe('pasarlo al diario', () => {
  const dive = (id: string, o: Partial<Dive> = {}): Dive => ({ id, date: '2026-08-02T10:00', name: 'Medes', siteId: 's', species: [], source: 'manual', ...o }), pic = (id: string, o: Partial<Media> = {}): Media => ({ id, kind: 'photo', name: id, size: 1, full: true, ...o }), site = { id: 's', name: 'Medes', lat: 42, lon: 3 } as Site, key = (n: string) => n.toLowerCase(), go = (l: { m: Media; seen: string[] }[], d: Dive[], m = l.map(x => x.m)) => note(l, d, m, id => id === 's' ? site : undefined, key)
  it('junta lo de varias fotos en una sola inmersión y sin repetir', () => { const r = go([{ m: pic('a', { diveId: 'd' }), seen: ['Mola mola'] }, { m: pic('b', { diveId: 'd' }), seen: ['mola mola', 'Sepia officinalis'] }], [dive('d', { species: ['Conger conger'], notes: 'x' })]); expect(r.dives).toHaveLength(1); expect(r.dives[0]).toMatchObject({ notes: 'x', species: ['Conger conger', 'Mola mola', 'Sepia officinalis'] }); expect(r.media.map(m => m.seen?.length)).toEqual([1, 2]) })
  it('sin animales, la foto queda mirada y la inmersión no cambia', () => { const r = go([{ m: pic('a', { diveId: 'd' }), seen: [] }], [dive('d')]); expect(r.dives).toEqual([]); expect(r.media[0].seen).toEqual([]) })
  it('al corregirse sale de la inmersión, salvo que esté en otra foto', () => {
    const d = dive('d', { species: ['Mola mola', 'Conger conger'] }), a = pic('a', { diveId: 'd', seen: ['Mola mola'] }), b = pic('b', { diveId: 'd', seen: ['Mola mola'] })
    expect(go([{ m: a, seen: ['Sepia officinalis'] }], [d]).dives[0].species).toEqual(['Conger conger', 'Sepia officinalis']); expect(go([{ m: a, seen: [] }], [d], [a, b]).dives).toEqual([]); expect(go([{ m: a, seen: [] }, { m: b, seen: [] }], [d], [a, b]).dives[0].species).toEqual(['Conger conger'])
  })
  it('una foto suelta va a la inmersión de ese día, o estrena una', () => {
    const m = pic('a', { siteId: 's', taken: '2026-08-02T11:20:00' }); expect(homeOf(m, [dive('x', { date: '2026-08-01' }), dive('y')])?.id).toBe('y')
    const r = go([{ m, seen: ['Mola mola'] }, { m: { ...m, id: 'b' }, seen: ['Conger conger'] }], []); expect(r.dives).toHaveLength(1); expect(r.dives[0]).toMatchObject({ date: '2026-08-02T11:20', siteId: 's', species: ['Mola mola', 'Conger conger'] }); expect(r.media.every(x => x.diveId === r.dives[0].id)).toBe(true)
    expect(go([{ m, seen: [] }], []).dives).toEqual([]); expect(canName(pic('z', { siteId: 's' }), [])).toBe(false); expect(canName(pic('z'), [dive('y')])).toBe(false); expect(canName(m, [])).toBe(true)
  })
})

describe('vídeo segundo a segundo', () => {
  it('junta las apariciones seguidas de un mismo animal y descarta lo dudoso', () => {
    const g = (id: number, p: number, here?: boolean) => ({ id, p, here })
    expect(sightings([{ t: 3, top: g(1, .6, true) }, { t: 9, top: g(1, .4, true) }, { t: 15, top: g(2, .1) }, { t: 21, top: g(2, .5, false) }, { t: 70, top: g(1, .9, true) }, { t: 75 }]))
      .toEqual([{ id: 1, from: 3, to: 9, at: [0, 1], p: .6, here: true }, { id: 2, from: 21, to: 21, at: [3], p: .5, here: false }, { id: 1, from: 70, to: 70, at: [4], p: .9, here: true }])
    expect(clock(65.7)).toBe('1:05'); expect(clock(5)).toBe('0:05')
  })
})
