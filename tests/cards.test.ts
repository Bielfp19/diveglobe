import { describe, expect, it } from 'vitest'
import { collect, proof, tell, type Told } from '../src/lib/cards'
import type { Species } from '../src/lib/data'
import type { Dive, Media } from '../src/types'

const S: Record<string, Species> = { 'Sphyraena barracuda': { id: 1, sci: 'Sphyraena barracuda', group: 'fish', r: 1 }, 'Muraena helena': { id: 2, sci: 'Muraena helena', group: 'fish', r: 0 }, 'Mola mola': { id: 3, sci: 'Mola mola', group: 'fish', r: 4 } }
const find = (n: string) => S[n] ?? { id: 0, sci: n, group: 'other' }
const dive = (id: string, date: string, species: string[]): Dive => ({ id, date, name: '', species, source: 'manual' })
const pic = (id: string, extra: Partial<Media>): Media => ({ id, kind: 'photo', name: 'x.jpg', size: 1, full: true, ...extra })

describe('cromos verificados', () => {
  it('solo los que salen en una foto o un vídeo tuyo: reconocidos o marcados', () => {
    const dives = [dive('a', '2026-01-01', ['Sphyraena barracuda', 'Muraena helena', 'Mola mola'])]
    const ok = proof([pic('1', { seen: ['Sphyraena barracuda'] }), pic('2', { kind: 'video', marks: [[12.5, 'Mola mola']] })], find), got = collect(dives, find, ok)
    expect(got.get('sphyraena barracuda')?.ok).toBe(true); expect(got.get('mola mola')?.ok).toBe(true); expect(got.get('muraena helena')?.ok).toBe(false)
    // el diario de un amigo no trae fotos: no se le quita el color
    expect(collect(dives, find).get('muraena helena')?.ok).toBe(true)
  })
  it('los de un regalo, verificados si quien lo regaló los tiene verificados', () => {
    const mark = 'g' + 'a'.repeat(32) + '-', dives = [dive(mark + '1', '2026-01-01', ['Mola mola', 'Muraena helena']), dive('mia', '2026-01-02', ['Mola mola', 'Sphyraena barracuda'])]
    const ok = proof([], find, { dives, lent: { [mark]: ['Mola mola', 'Sphyraena barracuda'] } }), got = collect(dives, find, ok)
    expect(got.get('mola mola')?.ok).toBe(true); expect(got.get('muraena helena')?.ok).toBe(false)
    // la barracuda la tiene verificada quien regaló, pero tú la viste en otra inmersión, no en la regalada
    expect(got.get('sphyraena barracuda')?.ok).toBe(false)
  })
  it('se avisa una vez al conseguirlo y otra al verificarse; nunca más', () => {
    const told: Told = {}, dives = [dive('a', '2026-01-01', ['Sphyraena barracuda', 'Muraena helena'])]
    const first = tell(told, collect(dives, find, new Set(['sphyraena barracuda'])))
    expect(first.map(w => [w.sp.sci, w.ok, !!w.up])).toEqual([['Sphyraena barracuda', true, false], ['Muraena helena', false, false]])
    // otra inmersión con los mismos: nada nuevo
    expect(tell(told, collect([...dives, dive('b', '2026-01-02', ['Sphyraena barracuda', 'Muraena helena'])], find, new Set(['sphyraena barracuda'])))).toEqual([])
    // sale la morena en un vídeo: se avisa que se ha verificado
    const up = tell(told, collect(dives, find, new Set(['sphyraena barracuda', 'muraena helena'])))
    expect(up).toHaveLength(1); expect(up[0]).toMatchObject({ ok: true, up: true }); expect(up[0].sp.sci).toBe('Muraena helena')
    // se borra la foto y se vuelve a poner: ya se avisó
    expect(tell(told, collect(dives, find, new Set()))).toEqual([]); expect(tell(told, collect(dives, find, new Set(['muraena helena'])))).toEqual([])
    expect(told).toEqual({ 'sphyraena barracuda': 'v', 'muraena helena': 'v' })
  })
  it('lo que no está en el índice de especies se apunta pero no sale en el aviso', () => {
    const told: Told = {}; expect(tell(told, collect([dive('a', '2026-01-01', ['Bicho raro'])], find, new Set()))).toEqual([]); expect(told['bicho raro']).toBe('u')
  })
})
