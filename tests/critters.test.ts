import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { kind, kindOf } from '../src/lib/critters'
import type { Species } from '../src/lib/data'

describe('dibujos de especies', () => {
  it('elige siempre un dibujo existente para todo el cat?logo y grupos desconocidos', () => {
    const catalogo = JSON.parse(readFileSync('public/data/species.json', 'utf8'))
    const filas = Object.values(catalogo).filter(Array.isArray) as unknown[][]
    expect(filas.length).toBeGreaterThan(20000)
    for (const v of [...filas, ['Nombre raro ?', 'desconocido', 0, 0, '']]) {
      const s = { sci: v[0], group: v[1], en: v[4] || '' } as Species
      const dibujo = kindOf(s)
      expect(kindOf({ ...s })).toBe(dibujo)
      expect(kind(dibujo)?.draw).toBeTypeOf('function')
    }
  })
})
