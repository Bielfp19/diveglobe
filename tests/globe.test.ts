import { describe, expect, it } from 'vitest'
import { bunch, diveLabel } from '../src/lib/globe'

const spot = (key: string, lon: number) => ({ key, lon, lat: 0, dives: [] })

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
})
