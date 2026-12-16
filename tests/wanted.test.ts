import { describe, expect, it } from 'vitest'
import { drafts, guessZone } from '../src/lib/importing'
import { settle } from '../src/lib/wanted'
import { alike } from '../src/lib/geo'
import { matchDive } from '../src/lib/logbook'
import { buildSearch } from '../src/lib/data'
import type { Dive, Site } from '../src/types'

const site = (id: string, name: string, lat: number, lon: number, cc = 'EG', x: Partial<Site> = {}): Site => ({ id, name, lat, lon, tier: 'dive', type: null, cc, depth: null, diff: 0, src: 'x', alt: [], also: [], ...x })
const sites = [site('can', 'Canyon', 28.57, 34.52, 'EG', { town: 'Dahab' }), site('pools', 'Three Pools', 28.42, 34.45, 'EG', { town: 'Dahab' }), site('bar', 'Marsa Bareika', 27.79, 34.22),
  site('ses', 'Sesimbra (Reserva parcial I)', 38.43, -9.1, 'PT')]
const byId = new Map(sites.map(s => [s.id, s]))
const dive = (id: string, date: string, x: Partial<Dive> = {}): Dive => ({ id, date, name: '', species: [], source: 'manual', ...x })
const now = (dives: Dive[] = []) => ({ dives, sites, byId, search: buildSearch(sites) })

describe('nombres escritos de otra manera', () => {
  it('Barayka es Bareika; Canyon no es Cannon; el mismo nombre no cuenta', () => {
    expect(alike('Marsa Barayka', 'Marsa Bareika')).toBe(true); expect(alike('Ghozlani', 'Gozlani')).toBe(true)
    expect(alike('Canyon', 'Cannon')).toBe(false); expect(alike('Gordon Reef', 'Jackson Reef')).toBe(false); expect(alike('Canyon', 'Canyon')).toBe(false)
  })
  it('al importar y al buscar se encuentra igual', () => {
    expect(matchDive(dive('a', '2026-01-10', { name: 'Marsa Barayka' }), sites).candidates.map(s => s.id)).toEqual(['bar'])
    expect(buildSearch(sites)('Marsa Barayka').map(s => s.id)).toEqual(['bar'])
  })
})

describe('revisión: el país manda', () => {
  const mine = [dive('s1', '2026-01-04', { siteId: 'ses', maxDepth: 18, duration: 45 }), dive('s2', '2026-01-10', { siteId: 'ses', maxDepth: 20, duration: 40 })]
  it('una inmersión del mismo día en otro país no es la misma, ni sus puntos se proponen', () => {
    const l = drafts([dive('m', '2026-01-04', { name: 'Mashraba', maxDepth: 18, duration: 45 })], now(mine), { cc: () => 'EG', dup: () => mine[0] })
    expect(l[0].dup).toBeUndefined(); expect(l[0].on).toBe(true); expect(l[0].c.map(s => s.id)).not.toContain('ses')
  })
  it('sin nada que la sitúe, se proponen los puntos de las de esos días de la misma importación', () => {
    const l = drafts([dive('c', '2026-01-03', { name: 'Canyon' }), dive('m', '2026-01-04', { name: 'Mashraba' }), dive('p', '2026-01-05', { name: 'Three Pools' })], now(mine), { cc: () => 'EG' })
    expect(l[1]).toMatchObject({ pick: '', why: 'trip' }); expect(l[1].c.map(s => s.id).sort()).toEqual(['can', 'pools'])
  })
})

describe('dónde está más o menos', () => {
  it('entre las de esos días; si no, el pueblo del nombre; si no, el país', () => {
    const l = drafts([dive('c', '2026-01-03', { name: 'Canyon' }), dive('m', '2026-01-04', { name: 'Mashraba' })], now(), { cc: () => 'EG' })
    const z = guessZone(l, 1, now())!; expect(z.how).toBe('trip'); expect(Math.abs(z.lat - 28.57)).toBeLessThan(.01)
    const t = drafts([dive('m', '2026-03-04', { name: 'Mashraba, Dahab' })], now(), { cc: () => 'EG' })
    expect(guessZone(t, 0, now())!.how).toBe('town')
    const c = drafts([dive('m', '2026-03-04', { name: 'Nowhere' })], now(), { cc: () => 'EG' }); const zc = guessZone(c, 0, now())!
    expect(zc.how).toBe('country'); expect(zc.r).toBe(150)
    expect(guessZone(drafts([dive('m', '2026-03-04', { name: 'Nowhere' })], now()), 0, now())).toBeNull()
  })
})

describe('respuestas a las peticiones', () => {
  const own = site('u1', 'Mashraba', 28.5, 34.5, '', { tier: 'custom', approx: true }), ds = [dive('m', '2026-01-04', { siteId: 'u1' }), dive('o', '2026-01-05', { siteId: 'can' })]
  it('ya lo teníamos: las inmersiones pasan al punto bueno y el propio sobra', () => {
    const r = settle([{ siteId: 'u1', name: 'Mashraba', status: 'known', result: { id: 'can' } }], ds, byId, [own])
    expect(r.dives).toEqual([{ ...ds[0], siteId: 'can', lat: 28.57, lon: 34.52 }]); expect(r.drop).toEqual(['u1'])
  })
  it('un punto nuevo que aún no está cargado se deja para luego', () => {
    expect(settle([{ siteId: 'u1', name: 'Mashraba', status: 'found', result: { id: 'wQ9' } }], ds, byId, [own])).toEqual({ dives: [], drop: [], moved: [] })
  })
  it('solo suyo pero con el lugar sabido: el punto aproximado se acerca; uno situado a mano no se toca', () => {
    const w = [{ siteId: 'u1', name: 'Mashraba', status: 'alone' as const, result: { near: 'Mashraba', lat: 28.49, lon: 34.51 } }]
    expect(settle(w, ds, byId, [own]).moved).toEqual([{ ...own, lat: 28.49, lon: 34.51 }])
    expect(settle(w, ds, byId, [{ ...own, approx: undefined }]).moved).toEqual([])
  })
})
