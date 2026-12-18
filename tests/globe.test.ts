import { describe, expect, it } from 'vitest'
import { bunch, diveLabel } from '../src/lib/globe'

const spot = (key: string, lon: number, lat = 0) => ({ key, lon, lat, dives: [] })

describe('etiqueta de inmersiones en el globo', () => {
  it('siempre muestra el número y la palabra en los tres idiomas', () => {
    expect(['ca', 'es', 'en'].map(lang => diveLabel(1, lang as 'ca' | 'es' | 'en'))).toEqual(['1 imm.', '1 inm.', '1 dive'])
    expect(['ca', 'es', 'en'].map(lang => diveLabel(23, lang as 'ca' | 'es' | 'en'))).toEqual(['23 imm.', '23 inm.', '23 dives'])
  })
})

describe('agrupación de medallones', () => {
  it('compara con un solo centro y no encadena una fila entera', () => {
    const apart = 54 / (512 * 2 ** 8 / 360)
    const groups = bunch([spot('a', 0), spot('b', apart), spot('c', apart * 2)], 8, 0)
    expect(groups.map(g => g.map(s => s.key))).toEqual([['a', 'b'], ['c']])
  })

  it('deja solo el punto seleccionado desde el zoom 10', () => {
    const groups = bunch([spot('other', .001), spot('selected', 0)], 10, 0, 'selected')
    expect(groups.find(g => g.some(s => s.key === 'selected'))?.map(s => s.key)).toEqual(['selected'])
  })

  it('separa dos puntos al acercarse', () => {
    const apart = 60 / (512 * 2 ** 8 / 360)
    expect(bunch([spot('a', 0), spot('b', apart)], 8, 0)).toHaveLength(1)
    expect(bunch([spot('a', 0), spot('b', apart)], 9, 0)).toHaveLength(2)
  })

  it('usa Mercator para medir la separación vertical a 42°', () => {
    const gap = 48 / (512 * 2 ** 8 / 360)
    const mercator = (lat: number) => 180 / Math.PI * Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360))
    const latitudeAt = (y: number) => 360 / Math.PI * Math.atan(Math.exp(y * Math.PI / 180)) - 90
    expect(bunch([spot('a', 0, 42), spot('b', 0, latitudeAt(mercator(42) + gap))], 8, 0)).toHaveLength(1)
    expect(bunch([spot('a', 0, 42), spot('b', 0, latitudeAt(mercator(42) + gap * 1.9))], 8, 0)).toHaveLength(2)
  })
})
