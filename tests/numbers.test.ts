import { describe, expect, it } from 'vitest'
import { buddyOf, chronicle, missionList, passport, perYear, records } from '../src/lib/numbers'
import type { Dive, Site } from '../src/types'

const site = (id: string, cc: string, region: string, name = id): Site => ({ id, name, lat: 0, lon: 0, tier: 'dive', type: null, cc, depth: null, diff: 0, src: 'osm', alt: [], also: [], region })
const byId = new Map([site('a', 'ES', 'Catalonia', 'Illa Mateua'), site('b', 'ES', 'Canary Islands', 'El Bajón'), site('c', 'EG', 'Red Sea', 'Canyon')].map(s => [s.id, s]))
const dive = (id: string, date: string, siteId?: string, x: Partial<Dive> = {}): Dive => ({ id, date, name: '', siteId, species: [], source: 'manual', ...x })
const log = [
  dive('1', '2023-08-01T10:00', 'a', { maxDepth: 18, duration: 45, temp: 21, buddy: 'Ona, Pau' }),
  dive('2', '2023-08-02T10:00', 'a', { maxDepth: 24.5, duration: 38, temp: 19, buddy: 'Ona' }),
  dive('3', '2025-03-10T09:00', 'c', { maxDepth: 30, duration: 52, temp: 26, buddy: 'pau' }),
  dive('4', '2026-12-01T11:00', 'b', { duration: 61, buddy: 'Ona' }),
  dive('5', '2026-12-02T11:00'),
]

describe('cifras del diario', () => {
  it('pasaporte: países por inmersiones, con sus zonas', () => {
    const p = passport(log, byId)
    expect(p.map(c => [c.cc, c.n, c.zones])).toEqual([['ES', 3, 2], ['EG', 1, 1]])
    expect(p[0]).toMatchObject({ first: '2023-08-01', deep: 24.5 })
  })
  it('récords: profundidad, tiempo, frío, calor y el punto favorito', () => {
    const r = records(log, byId)
    expect(r.deep?.id).toBe('3'); expect(r.long?.id).toBe('4'); expect(r.cold?.id).toBe('2'); expect(r.warm?.id).toBe('3')
    expect(r.fav).toMatchObject({ name: 'Illa Mateua', n: 2 })
  })
  it('récords con un diario vacío o sin datos', () => {
    expect(records([], byId)).toEqual({ deep: undefined, long: undefined, cold: undefined, warm: undefined, fav: undefined })
    expect(records([dive('9', '2024-01-01')], byId).fav).toBeUndefined()
  })
  it('inmersiones por año, sin saltarse los años vacíos', () => {
    expect(perYear(log)).toEqual([[2023, 2], [2024, 0], [2025, 1], [2026, 2]])
    expect(perYear([])).toEqual([])
  })
  it('compañero más habitual, sin distinguir mayúsculas', () => {
    expect(buddyOf(log)).toEqual({ name: 'Ona', n: 3 })
    expect(buddyOf([dive('9', '2024-01-01')])).toBeUndefined()
  })
  it('cronología: de la más nueva a la más vieja, por meses', () => {
    const c = chronicle(log)
    expect(c.map(m => m.month)).toEqual(['2026-12', '2025-03', '2023-08'])
    expect(c[0].dives.map(d => d.id)).toEqual(['5', '4'])
  })
})

describe('misiones para la nube', () => {
  it('saca punto y día de la inmersión, o del propio nombre si se abrió en la ficha', () => {
    const l = missionList(log, [['mission:1', '["Octopus vulgaris"]'], ['mission:u-x@2026-12-16', '["Sepia officinalis"]'], ['mission:zz', '["A"]'], ['mission:b@bad', '["A"]'], ['otra', '[]'], ['mission:2', 'roto']])
    expect(l).toEqual([
      { key: '1', siteId: 'a', day: '2023-08-01', species: ['Octopus vulgaris'] },
      { key: 'u-x@2026-12-16', siteId: 'u-x', day: '2026-12-16', species: ['Sepia officinalis'] },
      { key: 'zz', species: ['A'] },
    ])
  })
})
