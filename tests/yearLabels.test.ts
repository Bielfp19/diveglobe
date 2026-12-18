import { describe, expect, it } from 'vitest'
import { yearLabelIndices } from '../src/lib/yearLabels'

describe('etiquetas de años', () => {
  it('muestra todas las etiquetas en listas cortas', () => {
    expect([...yearLabelIndices(1)]).toEqual([0])
    expect([...yearLabelIndices(2)]).toEqual([0, 1])
  })

  it.each([18, 30])('separa las etiquetas en una lista de %i años y conserva los extremos', length => {
    const ticks = [...yearLabelIndices(length)]
    expect(ticks[0]).toBe(0)
    expect(ticks.at(-1)).toBe(length - 1)
    expect(ticks).toHaveLength(3)
    expect(ticks[1]).toBe(Math.round((length - 1) / 2))
  })
})
