import { describe, expect, it } from 'vitest'
import { diveLabel } from '../src/lib/globe'

describe('etiqueta de inmersiones en el globo', () => {
  it('siempre muestra el número y la palabra en los tres idiomas', () => {
    expect(['ca', 'es', 'en'].map(lang => diveLabel(1, lang as 'ca' | 'es' | 'en'))).toEqual(['1 imm.', '1 inm.', '1 dives'])
    expect(['ca', 'es', 'en'].map(lang => diveLabel(23, lang as 'ca' | 'es' | 'en'))).toEqual(['23 imm.', '23 inm.', '23 dives'])
  })
})
