import type { Site } from '../src/types'
import { describe, expect, it, vi } from 'vitest'
import { decodeGift, encodeGift } from '../src/lib/gift'
import { parseCSV } from '../src/lib/parsers'
import { aliases, attachDiveboard, buildSearch, cellOf, drawSite, faunaFor, freshwater, lifeList, searchSpecies, searchZones, type Species, type Zone } from '../src/lib/data'

describe('regalo', () => {
  it('ida y vuelta con acentos, emoji y saltos de línea', () => {
    const g = { n: 'Núria', f: 'El teu germà', m: 'Per molts anys!\nCap al fons 🤿' }
    expect(decodeGift('#regal=' + encodeGift(g))).toEqual(g)
  })
  it('ignora enlaces rotos y recorta textos largos', () => {
    for (const h of ['', '#regal=', '#regal=@@', '#regal=AAAA', '#altre=1']) expect(decodeGift(h)).toBeNull()
    expect(decodeGift('#regal=' + encodeGift({ n: 'x'.repeat(500) }))!.n).toHaveLength(60)
  })
})
describe('importación', () => {
  it('cuenta las filas sin fecha en vez de perderlas en silencio', () => {
    let lost = 0; expect(parseCSV('Fecha,Lugar\n2024-05-01,A\n,B\nayer,C', () => lost++)).toHaveLength(1); expect(lost).toBe(2)
  })
})
describe('búsqueda', () => {
  const sp = [{ id: 1, sci: 'Octopus vulgaris', group: 'octopus', ca: 'Pop roquer', es: 'Pulpo común', en: 'Common Octopus' }, { id: 2, sci: 'Mola mola', group: 'fish', en: 'Ocean Sunfish' }] as Species[]
  it('encuentra animales en cualquier idioma y en plural', () => {
    expect(searchSpecies(sp, 'pulpos', 'ca')[0].id).toBe(1); expect(searchSpecies(sp, 'mola', 'es')[0].id).toBe(2); expect(searchSpecies(sp, 'xyz', 'es')).toHaveLength(0)
  })
  it('encuentra zonas sin acentos', () => {
    const z = [{ q: 'Q1', ca: 'Illes Medes', en: 'Medes Islands', alt: [], lat: 42, lon: 3, z: 13 }] as Zone[]
    expect(searchZones(z, 'medes')).toHaveLength(1); expect(searchZones(z, 'fiji')).toHaveLength(0)
  })
  it('perdona erratas solo si no hay coincidencia directa', () => {
    const site = (id: string, name: string) => ({ id, name, alt: [], tier: 'dive' }) as unknown as Site
    const f = buildSearch([site('a', 'Dolfi Nord'), site('b', 'Yongala'), site('c', 'Salt Pier')])
    expect(f('dofí nord').map(s => s.id)).toEqual(['a']); expect(f('yongalla')[0].id).toBe('b'); expect(f('salt').map(s => s.id)).toEqual(['c']); expect(f('zzzzzz')).toEqual([])
  })
})

describe('Diveboard', () => {
  it('completa el punto que ya existe y añade los nuevos sin duplicar', () => {
    const base = [{ id: 'o1', name: 'SS Thistlegorm', lat: 27.814, lon: 33.92, tier: 'dive', alt: ['Thistlegorm'], also: [], src: 'openstreetmap' }] as unknown as Site[]
    attachDiveboard(base, [['d1', 'Thistlegorm', 27.8145, 33.921, 'EG', 9, [['Chelonia mydas', 2]]], ['d2', 'Thistlegorm', 10, 10, 'XX', 1, []]])
    expect(base).toHaveLength(2); expect(base[0]).toMatchObject({ days: 9, tier: 'dive', also: ['diveboard'] }); expect(base[1].id).toBe('d2')
  })
  it('lo que Diveboard tenía mal situado se suma al punto bueno, sin alfiler propio, y su identificador lo sigue encontrando', () => {
    const base = [{ id: 'o1', name: 'Jackson reef', lat: 28.006, lon: 34.47, tier: 'dive', alt: [], also: [], src: 'openstreetmap' }] as unknown as Site[]
    attachDiveboard(base, [['d1', 'Jackson Reef', 28.0058, 34.4713, 'EG', 4, [['Chelonia mydas', 2]]], ['d9', 'Jackson Reef', 27.85, 34.39, 'EG', 3, [['Chelonia mydas', 1], ['Mola mola', 1]], 'o1']])
    expect(base).toHaveLength(1); expect(base[0]).toMatchObject({ days: 7, sp: [['Chelonia mydas', 3], ['Mola mola', 1]] }); expect(aliases.get('d9')).toBe('o1')
  })
})

describe('drawSite', () => {
  const at = (id: string, lat: number, lon: number, extra: Partial<Site> = {}) => ({ id, name: id, lat, lon, tier: 'dive', type: 'reef', ...extra }) as Site
  const sites = [at('a', 27.81, 33.92), at('b', 10.05, 10.05), at('lake', 27.81, 33.92, { type: 'lake' }), at('cave', 27.81, 33.92, { type: 'cave' }), at('f', 27.81, 33.92, { tier: 'feature' } as Partial<Site>), at('c', 5, 5)]
  const rich = new Map([[cellOf(27.81, 33.92), 120], [cellOf(10.05, 10.05), 60], [cellOf(5, 5), 3]])
  it('solo sortea puntos de mar con vida de sobra', () => {
    const got = new Set([0, .2, .4, .6, .8, .99].map(r => drawSite(sites, rich, 40, () => r)?.id))
    expect([...got].sort()).toEqual(['a', 'b'])
  })
  it('otro punto no repite el actual, y sin candidatos no hay punto', () => {
    expect(drawSite(sites, rich, 40, () => 0, 'a')?.id).toBe('b')
    expect(drawSite(sites, rich, 500)).toBeNull()
  })
})

describe('agua dulce', () => {
  it('cenotes, lagos y canteras son de agua dulce; los pecios y arrecifes con nombre de río, no', () => {
    const f = (name: string, type: string | null = null) => freshwater({ name, type })
    expect(f('Cenote Dos Ojos')).toBe(true); expect(f('Walchensee')).toBe(true); expect(f('Lago di Garda')).toBe(true); expect(f('Kreidesee Hemmoor')).toBe(true); expect(f('Vobster Quay', 'lake')).toBe(true)
    expect(f('Ostsee Wrack')).toBe(false); expect(f('Grevelingenmeer')).toBe(false); expect(f('Rio de Janeiro Maru')).toBe(false); expect(f('Jellyfish Lake')).toBe(false); expect(f('Carall Bernat')).toBe(false)
  })
})

describe('censos de Reef Life Survey', () => {
  const site = (id: string, lat: number, lon: number): Site => ({ id, name: 'Bare Island', lat, lon, tier: 'survey', type: null, cc: 'AU', depth: null, diff: 0, src: 'reef-life-survey', alt: [], also: [] })
  const ok = (b: unknown) => new Response(JSON.stringify(b), { headers: { 'content-type': 'application/json' } })
  it('la lista contada en el punto va aparte de la fauna de la zona, y solo para ese punto', async () => {
    vi.stubGlobal('fetch', async (u: string) => {
      if (u.endsWith('species.json')) return ok({ 1: ['Pempheris affinis', 'fish', 0, 0, 'Blacktip bullseye', 0, 0, 0], 2: ['Hypoplectrodes maccullochi', 'fish', 0, 0, 0, 0, 0, 1] })
      if (u.includes('fauna/-340_1512')) return ok({ t: 9, s: [[1, 4]], c: { r1: [12, 40, [[2, 30], [1, 8], [99, 3]], [4, 12], [6, 15]] } })
      if (u.includes('fauna/-350_1512')) return ok({ c: { r3: [0, 2, [[1, 5]], [3, 3], 0, 2] } })
      if (u.includes('api.inaturalist.org')) return ok({ total_results: 1, results: [{ count: 2, taxon: { id: 7, name: 'Octopus tetricus', ancestor_ids: [47459] } }] })
      return new Response('', { status: 404 })
    })
    const a = await faunaFor(site('r1', -33.99, 151.23), 'es', new AbortController().signal)
    expect(a.total).toBe(9)
    expect(a.census).toEqual({ days: 12, surveys: 40, depth: [4, 12], vis: [6, 15], src: 1, list: [{ sp: expect.objectContaining({ sci: 'Hypoplectrodes maccullochi' }), n: 30 }, { sp: expect.objectContaining({ sci: 'Pempheris affinis' }), n: 8 }] })
    const b = await faunaFor(site('r2', -33.99, 151.23), 'es', new AbortController().signal)
    expect(b.census).toBeUndefined()
    // una celda que solo tiene censos: la fauna de la zona se pide en vivo
    const c = await faunaFor(site('r3', -34.99, 151.23), 'es', new AbortController().signal)
    expect(c.list.map(x => x.sp.sci)).toEqual(['Octopus tetricus'])
    expect(c.census?.list.map(x => x.sp.sci)).toEqual(['Pempheris affinis'])
    expect(c.census).toMatchObject({ depth: [3, 3], src: 2 }); expect(c.census?.vis).toBeUndefined()
    vi.unstubAllGlobals()
  })
  it('una sola lista: primero lo contado en el punto, luego lo visto alrededor (iNaturalist y Diveboard sumados), sin repetir', () => {
    const sp = (id: number, sci: string, photo?: string): Species => ({ id, sci, group: 'fish', ...photo && { photo } })
    const f = { total: 3, list: [{ sp: sp(1, 'Muraena helena', 'a.jpg'), n: 50 }, { sp: sp(2, 'Diplodus vulgaris'), n: 9 }, { sp: sp(3, 'Octopus vulgaris'), n: 4 }],
      census: { days: 1, surveys: 2, src: 5, list: [{ sp: sp(3, 'Octopus vulgaris'), n: 2 }, { sp: sp(4, 'Coris julis'), n: 1 }] } }
    const seen = [{ sp: sp(0, 'Diplodus  Vulgaris'), n: 6 }, { sp: sp(0, 'Aluterus scriptus'), n: 1 }]
    expect(lifeList(f, seen).map(x => [x.sp.sci, x.n, x.of])).toEqual([['Octopus vulgaris', 2, 2], ['Coris julis', 1, 2], ['Muraena helena', 50, undefined], ['Diplodus vulgaris', 15, undefined], ['Aluterus scriptus', 1, undefined]])
    expect(lifeList(f, seen)[3].sp.id).toBe(2) // la ficha de iNaturalist (con su número), no la de Diveboard
    expect(lifeList(null, seen).map(x => x.sp.sci)).toEqual(['Diplodus  Vulgaris', 'Aluterus scriptus'])
  })
})
