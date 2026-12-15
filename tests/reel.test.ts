import { describe, expect, it } from 'vitest'
import { BEAT, legOf, plan, sceneAt, scenes, windows, worth, type Look, type Shot, type Source, type Story } from '../src/lib/reel'
import type { Dive, Media } from '../src/types'

const look = (t: number, p: Partial<Look> = {}): Look => ({ t, sharp: .6, light: .4, move: 0, sig: Array.from({ length: 64 }, (_, i) => (i * 7 + t * 13) % 11 / 11), ...p })
const dive = (id: string, date: string, extra: Partial<Dive> = {}): Dive => ({ id, date, name: id, species: [], source: 'manual', maxDepth: 20, duration: 50, ...extra })
const photo = (id: string, diveId: string, taken: string, p: Partial<Look> = {}): Source => ({ m: { id, diveId, kind: 'photo', name: id, size: 1, full: true, taken } as Media, len: 0, looks: [look(id.length * 3 + id.charCodeAt(1), p)], w: 4000, h: 3000, moving: false })
const video = (id: string, diveId: string, taken: string, len: number): Source => ({ m: { id, diveId, kind: 'video', name: id, size: 1, full: true, taken } as Media, len, looks: Array.from({ length: 20 }, (_, i) => look(len * (i + .5) / 20)), w: 3840, h: 2160, moving: true })
const story = (...d: Dive[]): Story => ({ title: 'x', place: '', date: '', facts: ['20 m'], legs: d.map(x => legOf(x, x.name, '', '', [])), seen: [{ name: 'Anfós', k: 'fish', pal: ['#000', '#fff'] }], words: { min: 'min', seen: 'x' } })
const shots = (r: ReturnType<typeof plan>) => r.scenes.filter((s): s is Shot => s.kind === 'shot')

describe('la película', () => {
  it('prefiere lo nítido a lo oscuro, quemado o movido', () => { const ok = worth(look(0)); for (const p of [{ light: .03 }, { light: .95 }, { move: .5 }, { sharp: .2 }]) expect(worth(look(0, p))).toBeLessThan(ok) })
  it('de un vídeo largo saca trozos que no se pisan ni se salen, y evita el principio', () => {
    const v = video('v', 'a', '', 600), w = windows(v, 3.6, 4); expect(w).toHaveLength(4); for (const x of w) { expect(x.from).toBeGreaterThanOrEqual(0); expect(x.from + 3.6).toBeLessThanOrEqual(600) }
    const s = w.map(x => x.from).sort((a, b) => a - b); for (let i = 1; i < s.length; i++) expect(s[i] - s[i - 1]).toBeGreaterThan(4); expect(windows(video('c', 'a', '', 2), 3.6, 4)).toEqual([{ from: 0, score: expect.any(Number) }])
  })
  it('va en orden de inmersión, a compás y sin huecos', () => {
    const r = plan([photo('p2', 'a', '2026-06-01T10:30:00'), photo('p1', 'a', '2026-06-01T10:05:00'), video('v1', 'a', '2026-06-01T10:15:00', 40)], story(dive('a', '2026-06-01T10:00'))), l = shots(r)
    expect(l.map(s => s.sec)).toEqual([...l.map(s => s.sec)].sort((a, b) => a - b)); expect(l[0].m.id).toBe('p1'); expect(l.at(-1)!.m.id).toBe('p2'); expect(l.every(s => s.depth !== undefined && s.minute !== undefined)).toBe(true)
    let t = 0; for (const s of r.scenes) { expect(s.t0).toBeCloseTo(t); expect(s.dur / BEAT % 1).toBeCloseTo(0); t += s.dur } expect(r.len).toBeCloseTo(t); expect(r.scenes[0].kind).toBe('cover'); expect(r.scenes.at(-1)!.kind).toBe('end'); expect(sceneAt(r, 0)).toBe(0); expect(sceneAt(r, 999)).toBe(r.scenes.length - 1)
  })
  it('de una ráfaga se queda la mejor', () => { const sig = Array(64).fill(.5), r = plan([1, 2, 3].map(i => photo('p' + i, 'a', `2026-06-01T10:05:0${i}`, { sig, sharp: i === 2 ? .9 : .4 })), story(dive('a', '2026-06-01T10:00'))); expect(shots(r).map(s => s.m.id)).toEqual(['p2']) })
  it('con cien fotos no se eterniza y en un viaje salen todas las inmersiones', () => {
    const many = Array.from({ length: 100 }, (_, i) => photo('p' + String.fromCharCode(48 + i), 'a', `2026-06-01T10:${String(i % 50).padStart(2, '0')}:00`)), r = plan([...many, photo('q1', 'b', '2026-06-02T10:05:00', { sharp: .1 })], story(dive('a', '2026-06-01T10:00'), dive('b', '2026-06-02T10:00')))
    expect(shots(r).length).toBeLessThanOrEqual(14); expect(r.len).toBeLessThan(65); expect(new Set(shots(r).map(s => s.dive))).toEqual(new Set([0, 1])); expect(r.scenes.filter(s => s.kind === 'title')).toHaveLength(2)
  })
  it('sin profundidad, sin hora o sin animales también sale', () => { const s = story(dive('a', '2026-06-01', { maxDepth: undefined, duration: undefined })); s.seen = []; const r = plan([photo('p1', 'a', '')], s); expect(shots(r)).toHaveLength(1); expect(shots(r)[0].depth).toBeUndefined() })
  it('otro montaje es otro y el mismo se repite igual', () => { const src = Array.from({ length: 30 }, (_, i) => photo('p' + String.fromCharCode(48 + i), 'a', `2026-06-01T10:${10 + i}:00`)), st = story(dive('a', '2026-06-01T10:00')), ids = (c: number) => shots(plan(src, st, c)).map(s => s.m.id + s.side).join(); expect(ids(0)).toBe(ids(0)); expect(ids(1)).not.toBe(ids(0)) })
})

describe('vídeo segundo a segundo', () => {
  const flat = (t: number, p: Partial<Look> = {}): Look => ({ t, sharp: .6, light: .4, move: 0, sig: Array(64).fill(.3), ...p })
  it('una toma quieta en el azul se mira al menos cada 6 s, y de cada escena el instante más nítido', () => {
    const l = Array.from({ length: 20 }, (_, t) => flat(t, { sharp: t === 4 ? .9 : .5 })); expect(scenes(l, 50)).toEqual([4, 6, 12, 18])
  })
  it('un cambio de imagen abre escena; lo negro no se mira', () => {
    const l = [flat(0), flat(1), flat(2, { sig: Array(64).fill(.8) }), flat(3, { sig: Array(64).fill(.8), sharp: .9 }), flat(4, { sig: Array(64).fill(.1), light: .01 })]; expect(scenes(l, 50)).toEqual([0, 3])
  })
  it('si hay demasiadas, las mejores repartidas', () => {
    const l = Array.from({ length: 600 }, (_, t) => flat(t, { sharp: .3 + (t * 37 % 100) / 140, sig: Array(64).fill((t % 7) / 7) })), a = scenes(l, 40)
    expect(a).toHaveLength(40); expect(a).toEqual([...a].sort((x, y) => x - y)); for (let i = 1; i < a.length; i++) expect(a[i] - a[i - 1]).toBeGreaterThanOrEqual(599 / 80)
  })
})
