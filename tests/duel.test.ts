import { describe, expect, it } from 'vitest'
import { autoTeam, broken, eats, fight, homePoints, type Fauna } from '../src/lib/duel'
import type { Species } from '../src/lib/data'

const S: Record<string, Species> = Object.fromEntries(([
  ['Rhincodon typus', 'shark', 'Whale Shark', 4], ['Carcharhinus melanopterus', 'shark', 'Blacktip Reef Shark', 1], ['Sphyrna lewini', 'shark', 'Scalloped Hammerhead', 3],
  ['Epinephelus marginatus', 'fish', 'Dusky Grouper', 0], ['Pterois volitans', 'fish', 'Common Lionfish', 0], ['Thalassoma pavo', 'fish', 'Ornate Wrasse', 0], ['Chromis chromis', 'fish', 'Mediterranean Damselfish', 0],
  ['Octopus vulgaris', 'octopus', 'Common Octopus', 1], ['Chelonia mydas', 'turtle', 'Green Sea Turtle', 1], ['Lysmata seticaudata', 'crab', 'Monaco Shrimp', 1], ['Mola mola', 'fish', 'Common Mola', 4],
  ['Muraena helena', 'fish', 'Mediterranean Moray', 0], ['Mobula alfredi', 'ray', 'Reef Manta Ray', 3], ['Aurelia aurita', 'jelly', 'Common Moon Jelly', 0], ['Diplodus vulgaris', 'fish', 'Common Two-banded Seabream', 0],
] as const).map(([sci, group, en, r], i) => [sci, { id: i + 1, sci, group, en, r }]))
const find = (n: string) => S[n]

describe('el equipo', () => {
  it('sin repetir, un legendario, dos entre épicos y legendarios y tres del mismo grupo', () => {
    const t = (...n: string[]) => broken(n.map(find))
    expect(t('Rhincodon typus', 'Epinephelus marginatus', 'Octopus vulgaris', 'Chelonia mydas', 'Lysmata seticaudata')).toBeNull()
    expect(t('Rhincodon typus', 'Rhincodon typus')).toBe('dup'); expect(t('Rhincodon typus', 'Mola mola')).toBe('legend')
    expect(t('Rhincodon typus', 'Sphyrna lewini', 'Mobula alfredi')).toBe('epic'); expect(t('Epinephelus marginatus', 'Pterois volitans', 'Thalassoma pavo', 'Chromis chromis')).toBe('group')
    expect(t('Epinephelus marginatus', 'Octopus vulgaris', 'Chelonia mydas', 'Lysmata seticaudata', 'Aurelia aurita', 'Muraena helena')).toBe('many')
  })
  it('«Tria per mi» coge los que más suman aquí sin romper ninguna regla', () => {
    const fauna: Fauna = [['Chromis chromis', 900], ['Diplodus vulgaris', 700], ['Thalassoma pavo', 400], ['Epinephelus marginatus', 60], ['Muraena helena', 30], ['Mola mola', 2], ['Lysmata seticaudata', 2]]
    const team = autoTeam(Object.values(S), sp => homePoints(sp.sci, fauna)), names = team.map(x => x.sci)
    expect(team).toHaveLength(5); expect(broken(team)).toBeNull()
    // Mola mola es lo más raro de aquí: entra; luego no cabe otro legendario ni un cuarto pez
    expect(names).toContain('Mola mola'); expect(names).toContain('Lysmata seticaudata'); expect(names).not.toContain('Rhincodon typus')
    expect(team.filter(x => x.group === 'fish').length).toBeLessThanOrEqual(3)
    expect(autoTeam([find('Chromis chromis'), find('Chromis chromis')], () => 1)).toHaveLength(1)
  })
})

describe('los puntos', () => {
  const fauna: Fauna = [['Chromis chromis', 900], ['Diplodus vulgaris', 700], ['Thalassoma pavo', 400], ['Octopus vulgaris', 120], ['Epinephelus marginatus', 60], ['Muraena helena', 30], ['Mola mola', 2], ['Lysmata seticaudata', 2]]
  it('lo que vive aquí da más cuanto menos se ve, y lo de fuera no da nada', () => {
    expect(homePoints('Mola mola', fauna)).toBe(5); expect(homePoints('Chromis chromis', fauna)).toBe(1); expect(homePoints('Rhincodon typus', fauna)).toBe(0)
    expect(homePoints('Epinephelus marginatus', fauna)).toBeGreaterThan(homePoints('Thalassoma pavo', fauna))
  })
  it('quién se come a quién', () => {
    expect(eats(find('Epinephelus marginatus'), find('Thalassoma pavo'))).toBe(true); expect(eats(find('Thalassoma pavo'), find('Epinephelus marginatus'))).toBe(false)
    expect(eats(find('Carcharhinus melanopterus'), find('Pterois volitans'))).toBe(false) // venenoso
    expect(eats(find('Rhincodon typus'), find('Chromis chromis'))).toBe(false) // come plancton
    expect(eats({ id: 1, sci: 'Gorgasia sillneri', group: 'fish', en: 'Red Sea Garden Eel' }, find('Chromis chromis'))).toBe(false) // la anguila jardinera tampoco
    expect(eats(find('Octopus vulgaris'), find('Lysmata seticaudata'))).toBe(true); expect(eats(find('Chelonia mydas'), find('Aurelia aurita'))).toBe(true); expect(eats(find('Mola mola'), find('Aurelia aurita'))).toBe(true)
  })
  it('el combate: comerse da +2 y lo comido no puntúa; cazan primero los grandes', () => {
    const [a, b] = fight([{ sci: 'Epinephelus marginatus', photo: true }, { sci: 'Mola mola' }], [{ sci: 'Thalassoma pavo' }, { sci: 'Carcharhinus melanopterus' }, { sci: 'Muraena helena' }], fauna, find)
    const piece = (s: typeof a, n: string) => s.pieces.find(p => p.sci === n)!
    // el tiburón (más grande) caza primero y se come al mero, que ya no se come a la doncella
    expect(piece(b, 'Carcharhinus melanopterus').ate).toBe('Epinephelus marginatus'); expect(piece(a, 'Epinephelus marginatus')).toMatchObject({ pts: 0, eatenBy: 'Carcharhinus melanopterus' })
    expect(piece(b, 'Thalassoma pavo').eatenBy).toBeUndefined(); expect(piece(b, 'Carcharhinus melanopterus').pts).toBe(2); expect(piece(a, 'Mola mola').pts).toBe(5)
    expect(a.total).toBe(5); expect(b.total).toBe(b.pieces.reduce((s, p) => s + p.pts, 0))
  })
  it('es igual se mire desde donde se mire', () => {
    const x = [{ sci: 'Octopus vulgaris' }, { sci: 'Muraena helena', photo: true }], y = [{ sci: 'Lysmata seticaudata' }, { sci: 'Chromis chromis' }], [a1, b1] = fight(x, y, fauna, find), [b2, a2] = fight(y, x, fauna, find)
    expect(a1).toEqual(a2); expect(b1).toEqual(b2)
  })
})
