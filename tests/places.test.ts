import { describe, expect, it } from 'vitest'
import { videoMeta, type Src } from '../src/lib/mediaMeta'
import { sessions, suggest } from '../src/lib/placeMedia'
import { buildSearch, commonName, searchSpecies, type Species } from '../src/lib/data'
import { placeTowns, setTowns, townAt } from '../src/lib/towns'
import type { Dive, Site } from '../src/types'
import { goproMp4 } from './fixtures'

const dive = (id: string, date: string, siteId?: string, x: Partial<Dive> = {}): Dive => ({ id, date, name: siteId ?? 'sin', siteId, species: [], source: 'manual', ...x })
const site = (id: string, name: string, lat: number, lon: number, cc = 'EG') => ({ id, name, lat, lon, tier: 'dive', cc, alt: [], also: [], src: 'x', type: null, depth: null, diff: 0 }) as Site

describe('qué inmersión es', () => {
  const day = [dive('a', '2026-01-06T08:15', 'canyon', { duration: 45 }), dive('b', '2026-01-06T10:40', 'jackson', { duration: 50 })]
  it('por la hora: los vídeos de durante una inmersión van a esa', () => {
    expect(suggest('2026-01-06T08:26:20', '2026-01-06T08:53:20', undefined, day)).toMatchObject({ dive: { id: 'a' }, why: 'time' })
    expect(suggest('2026-01-06T10:50:30', '2026-01-06T11:19:30', undefined, day)).toMatchObject({ dive: { id: 'b' }, why: 'time' })
  })
  it('desde la ficha de un punto: la de ese punto ese día, aunque la hora no case', () => {
    expect(suggest('2026-01-06T15:00:00', undefined, 'jackson', day)).toMatchObject({ dive: { id: 'b' }, why: 'site' })
  })
  it('la única del día, sin hora apuntada', () => {
    expect(suggest('2026-01-10T09:51:00', undefined, undefined, [dive('r', '2026-01-10', 'ras')])).toMatchObject({ dive: { id: 'r' }, why: 'day' })
  })
  it('varias ese día y ninguna casa: la más cercana en hora', () => {
    expect(suggest('2026-01-06T12:40:00', undefined, undefined, day)).toMatchObject({ dive: { id: 'b' }, why: 'close' })
  })
  it('sin inmersión ese día, o sin fecha: se propone crearla', () => {
    expect(suggest('2026-02-01T10:00:00', undefined, 'canyon', day)).toEqual({ why: 'new' })
    expect(suggest(undefined, undefined, 'canyon', day)).toEqual({ why: 'new' })
  })
  it('dos inmersiones el mismo día con una hora en superficie se separan', () => {
    const t = ['2026-01-06T08:26:20', '2026-01-06T08:52:45', '2026-01-06T10:50:30', '2026-01-06T11:19:15']
    expect(sessions(t)).toEqual([1, 1, 2, 2])
  })
})

describe('vídeo en la nube, leído a trozos', () => {
  it('saca el GPS de la telemetría sin saber el tamaño del archivo', async () => {
    const b = goproMp4('2025-06-14T10:31:00', 28.5544, 34.5212), asked: number[][] = []
    const src: Src = { size: Infinity, get: async (a, z) => { asked.push([a, z]); return b.slice(a, Math.min(z, b.length)).buffer } }
    const m = await videoMeta(src); expect(m.lat).toBeCloseTo(28.5544, 4); expect(m.lon).toBeCloseTo(34.5212, 4)
    expect(asked.every(([a, z]) => z - a < 4096)).toBe(true)
  })
})

describe('poblaciones y búsqueda de puntos', () => {
  setTowns({ r: ['South Sinai', 'Primorje-Gorski Kotar'], t: [['Dahab', 0, 28.482, 34.495, 8000], ['Sharm el-Sheikh', 0, 27.916, 34.33, 38478], ['Lubenice', 1, 44.88, 14.72, 1000]], l: [['Sinaí del Sud', 'Sinaí del Sur'], 0] })
  const sites = [site('c1', 'Canyon', 28.5544, 34.5212), site('c2', 'Canyon', 44.8699, 14.7724, 'HR'), site('bh', 'Blue Hole', 28.5719, 34.5372), site('rm', 'Ras Mohammed', 27.7333, 34.25), site('far', 'Canyon', -34.04, 18.30, 'ZA')]
  placeTowns(sites)
  it('cada punto con su población cercana, y nada si está lejos', () => {
    expect(sites.map(s => s.town)).toEqual(['Dahab', 'Lubenice', 'Dahab', 'Sharm el-Sheikh', ''])
    expect(townAt(0, 0)).toBeUndefined()
  })
  it('buscar por población da los puntos de allí', () => {
    const q = buildSearch(sites)
    expect(q('dahab').map(s => s.id).sort()).toEqual(['bh', 'c1'])
    expect(q('canyon').map(s => s.id)).toEqual(['c1', 'c2', 'far'])
    expect(q('south sinai').map(s => s.id).sort()).toEqual(['bh', 'c1', 'rm'])
    expect(q('sinaí del sur').map(s => s.id).sort()).toEqual(['bh', 'c1', 'rm']) // la región también en castellano (Wikidata)
  })
})

describe('nombres de animales', () => {
  const all: Species[] = [{ id: 1, sci: 'Rhincodon typus', group: 'shark', ca: 'Tauró balena', es: 'Tiburón ballena', en: 'Whale Shark' }, { id: 2, sci: 'Chaetodon semilarvatus', group: 'fish', es: 'Pez mariposa amarillo', en: 'Bluecheek Butterflyfish' }, { id: 3, sci: 'Scarus ferrugineus', group: 'fish', en: 'Rusty Parrotfish' }]
  it('en el idioma de la persona; en catalán, si no lo hay, en castellano antes que en inglés', () => {
    expect(commonName(all[0], 'ca')).toBe('Tauró balena'); expect(commonName(all[1], 'ca')).toBe('Pez mariposa amarillo'); expect(commonName(all[2], 'ca')).toBe('Rusty Parrotfish'); expect(commonName(all[1], 'en')).toBe('Bluecheek Butterflyfish'); expect(commonName(all[1], 'es')).toBe('Pez mariposa amarillo'); expect(commonName(all[2], 'es')).toBe('Rusty Parrotfish')
  })
  it('se encuentra en cualquier idioma, junto, separado o con una falta', () => {
    for (const q of ['whaleshark', 'whale shark', 'tiburon ballena', 'tauro balena', 'whale shrak']) expect(searchSpecies(all, q, 'ca')[0]?.id, q).toBe(1)
  })
})
