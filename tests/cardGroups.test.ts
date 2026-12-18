import { describe, expect, it } from 'vitest'
import { groupCards, cardKey, cardRank, ambiguousCard } from '../src/lib/cardGroups'
import { collect, proof, tell } from '../src/lib/cards'
import type { Species } from '../src/lib/data'
const a: Species = { id: 1, sci: 'Scomber japonicus', group: 'fish', ca: 'bis', r: 0 }
const b: Species = { id: 2, sci: 'Scomber colias', group: 'fish', ca: 'bis', r: 3 }
const c: Species = { id: 3, sci: 'Thunnus alalunga', group: 'fish', ca: 'bis', r: 2 }
describe('cromos agrupados', () => {
 it('conserva diario, pruebas y avisos y distingue géneros', () => {
  groupCards([a,b,c]); expect(cardKey(a.sci)).toBe(cardKey(b.sci)); expect(cardKey(c.sci)).not.toBe(cardKey(a.sci)); expect(cardRank(a)).toBe(3); expect(cardRank(b)).toBe(3); expect(ambiguousCard(a,'ca')).toBe(true)
  const find = (n: string) => n === a.sci ? a : b
  const dive = { id: 'gift-1', date: '2020', species: [a.sci,b.sci] } as any
  const verified = proof([], find, { dives: [dive], lent: { gift: [b.sci] } }); const got = collect([dive], find, verified)
  expect(got.size).toBe(1); expect([...got.values()][0].ok).toBe(true)
  const told: Record<string, 'u' | 'v'> = { 'scomber japonicus': 'v', 'scomber colias': 'u' }; expect(tell(told, got)).toEqual([]); expect(told[cardKey(a.sci)]).toBe('v')
 })
})
