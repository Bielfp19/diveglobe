import { fitToDive } from '../src/lib/parsers'
import { describe, expect, it } from 'vitest'
import { choose, drafts, finished, missing, nearest } from '../src/lib/importing'
import type { Dive, Site } from '../src/types'

const site = (id: string, name: string, lat: number, lon: number, cc = 'ES'): Site => ({ id, name, lat, lon, tier: 'dive', type: null, cc, depth: null, diff: 0, src: 'x', alt: [], also: [] })
const sites = [site('med', 'Dolfi Nord', 42.046, 3.225), site('vaca', 'La Vaca', 42.044, 3.229), site('far', 'Cala Montgó', 42.105, 3.169), site('eg', 'El Bajo', 10.5, -75.6, 'CO'), site('es', 'El Bajo', 37.6, -0.7)]
const byId = new Map(sites.map(s => [s.id, s]))
const now = { dives: [] as Dive[], sites, byId, search: (q: string) => sites.filter(s => s.name.toLowerCase().includes(q.toLowerCase())) }
const dive = (id: string, date: string, x: Partial<Dive> = {}): Dive => ({ id, date, name: '', species: [], source: 'fit', ...x })

describe('revisar lo importado antes de guardarlo', () => {
  it('con GPS: el punto a menos de 1 km sale elegido; más lejos, se proponen los cercanos sin elegir', () => {
    const l = drafts([dive('a', '2026-06-01T10:00', { lat: 42.0462, lon: 3.2251 }), dive('b', '2026-06-01T13:00', { lat: 42.2, lon: 3.3 })], now)
    expect(l[0]).toMatchObject({ pick: 'med', why: 'gps', on: true })
    expect(l[1]).toMatchObject({ pick: '', why: 'near' }); expect(l[1].c.map(s => s.id)).toContain('far')
    expect(nearest(42.0462, 3.2251, sites, 2).map(s => s.id)).toEqual(['med', 'vaca'])
  })
  it('por nombre, solo los del país que dice la otra app', () => {
    const l = drafts([dive('a', '2026-10-16', { name: 'El Bajo' })], now, { cc: () => 'CO' })
    expect(l[0]).toMatchObject({ pick: 'eg', why: 'name' })
  })
  it('por nombre: el que se llama exactamente igual sale elegido, primero de la lista', () => {
    const l = drafts([dive('a', '2026-10-16', { name: 'El Bajo' })], now)
    expect(l[0].c.length).toBeGreaterThan(1); expect(l[0].pick).toBe(l[0].c[0].id); expect(l[0].c[0].name).toBe('El Bajo')
    expect(drafts([dive('b', '2026-10-16', { name: 'El' })], now)[0].pick).toBe('')
  })
  it('las que ya estaban salen sin marcar', () => {
    const l = drafts([dive('a', '2026-06-01T10:00'), dive('b', '2026-06-01T10:02')], { ...now, dives: [dive('x', '2026-06-01T10:01')] })
    expect(l.map(x => [x.on, x.dup?.id])).toEqual([[false, 'x'], [false, 'x']])
  })
  it('elegir un punto lo pone también a las del mismo día sin punto; sin punto, a propósito', () => {
    let l = drafts([dive('a', '2026-07-02T09:00'), dive('b', '2026-07-02T12:00'), dive('c', '2026-07-03T09:00')], now)
    expect(missing(l)).toBe(3)
    l = choose(l, 0, sites[1]); expect(l.map(x => x.pick)).toEqual(['vaca', 'vaca', ''])
    l = choose(l, 2, '-'); expect(missing(l)).toBe(0)
    expect(finished(l, byId).map(d => [d.id, d.siteId, d.name])).toEqual([['a', 'vaca', 'La Vaca'], ['b', 'vaca', 'La Vaca'], ['c', undefined, '']])
  })
})

describe('hora de un FIT sin hora local', () => {
  const session = { sport: 'diving', start_time: '2026-05-12T10:31:00Z', total_elapsed_time: 2400 }
  const byId = new Map<string, any>()

  it('se marca para avisar en la revisión y la marca no se guarda', () => {
    const [d] = fitToDive({ sessions: [session] })
    expect(d.deviceTime).toBe(true)
    const [kept] = finished([{ d, c: [], pick: '-', why: 'none', on: true }], byId)
    expect(kept).not.toHaveProperty('deviceTime')
  })

  it('con la hora local del archivo no hay marca', () => {
    const [d] = fitToDive({ sessions: [session], activity: [{ timestamp: '2026-05-12T11:00:00Z', local_timestamp: '2026-05-12T14:00:00Z' }] })
    expect(d.date).toBe('2026-05-12T13:31')
    expect(d).not.toHaveProperty('deviceTime')
  })
})
