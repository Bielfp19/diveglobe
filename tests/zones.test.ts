import { describe, expect, it } from 'vitest'
import { anyZone, discover, spots, zoneSites } from '../src/lib/zones'
import type { Zone } from '../src/lib/data'
import type { Site } from '../src/types'

const site = (id: string, lat: number, lon: number, cc: string, x: Partial<Site> = {}): Site => ({ id, name: id, lat, lon, tier: 'dive', type: null, cc, depth: null, diff: 0, src: 'x', alt: [], also: [], ...x })
const zone = (q: string, lat: number, lon: number, z: number): Zone => ({ q, en: q, alt: [], lat, lon, z })
const medes = zone('medes', 42.05, 3.22, 13), redsea = zone('dahab', 28.5, 34.5, 10), malta = zone('malta', 35.9, 14.4, 9)
const sites = [
  site('vaca', 42.046, 3.225, 'ES', { wiki: 'x' }), site('dolfi', 42.048, 3.222, 'ES'), site('far', 42.2, 3.2, 'ES'), site('reef', 42.05, 3.221, 'ES', { tier: 'feature' }),
  site('blue', 28.57, 34.54, 'EG', { wiki: 'x', days: 40 }), site('canyon', 28.55, 34.52, 'EG'), site('eel', 28.52, 34.51, 'EG'),
  site('blue2', 36.05, 14.19, 'MT'), site('um', 35.98, 14.33, 'MT'), site('ccc', 35.83, 14.55, 'MT', { days: 7 }),
]

describe('explorar por zonas', () => {
  it('una zona tiene los puntos de su radio, sin arrecifes de mapa, el más conocido primero', () => {
    expect(zoneSites(medes, sites).map(s => s.id)).toEqual(['vaca', 'dolfi'])
  })
  it('solo cuentan las zonas con bastantes puntos, con su país', () => {
    const l = spots([medes, redsea, malta], sites)
    expect(l.map(x => [x.z.q, x.cc])).toEqual([['dahab', 'EG'], ['malta', 'MT']])
  })
  it('por descubrir: países donde no has bajado, sin repetir país', () => {
    const l = spots([medes, redsea, malta, zone('dahab2', 28.55, 34.52, 11)], sites)
    const d = discover(l, new Set(['MT']), 5)
    expect(d.map(x => x.cc)).toEqual(['EG'])
  })
  it('llévame a una zona nunca repite la que se está mirando', () => {
    const l = spots([redsea, malta], sites)
    for (const r of [0, .5, .999]) expect(anyZone(l, 'dahab', () => r)?.z.q).toBe('malta')
  })
})
