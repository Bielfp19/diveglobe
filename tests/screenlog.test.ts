import { describe, expect, it } from 'vitest'
import { alreadyIn, cardsOf, countryOf, dateIn, merge, type Word } from '../src/lib/screenlog'
import type { Dive } from '../src/types'

// una tarjeta como las del diario de Garmin Dive: «Scuba» y «#35» a la izquierda, nombre, fecha y país en medio, metros y minutos a la derecha
const words = (text: string, x: number, y: number): Word[] => text.split(' ').map((t, i) => ({ text: t, x0: x + i * 60, y0: y, x1: x + i * 60 + 50, y1: y + 16 }))
const card = (top: number, n: number, name: string, date: string, place: string, depth: string, min: string): Word[] => [
  ...words('Scuba', 10, top + 4), ...words(`#${n}`, 20, top + 44),
  ...words(name, 140, top), ...words(date, 140, top + 30), ...words(place, 140, top + 60),
  ...words(depth, 480, top), ...words(min, 490, top + 30),
]
const header = words('2026 21 Dives, 0 Freedive Sessions', 10, 200)
const frameA = [...header, ...card(260, 35, 'El Rincón, El Hierro', '15/12/2026', 'Spain', '20,6 m', '51 min'), ...card(370, 34, 'El Desierto', '15/12/2026', 'Spain', '25,0 m', '57 min'),
  ...card(480, 33, 'ARC Sebastian de Bel…', '16/10/2026', 'Colombia', '34,5 m', '30 min'), ...card(590, 32, 'El Bajo', '16/10/2026', 'Colombia', '20,0 m', '55 min')]
// el siguiente fotograma, ya desplazado: la 33 entera arriba, la 32 y una nueva cortada abajo (sin país ni minutos)
const frameB = [...card(100, 33, 'ARC Sebastian de Bel…', '16/10/2026', 'Colombia', '34,5 m', '30 min'), ...card(210, 32, 'El Bajo', '16/10/2026', 'Colombia', '20,0 m', '55 min'),
  ...words('Scuba', 10, 324), ...words('Marsa Baryka', 140, 320), ...words('10/1/2026', 140, 350), ...words('25,0 m', 480, 320)]

describe('inmersiones desde una grabación de pantalla', () => {
  it('fechas en números o con el mes en letras', () => {
    expect(dateIn('15/12/2026')?.date).toEqual([15, 12, 2026])
    expect(dateIn('2025-05-12')).toMatchObject({ date: [12, 5, 2025], iso: true })
    expect(dateIn('12 de maig del 2025')).toMatchObject({ date: [12, 5, 2025], iso: true })
    expect(dateIn('Dec 15, 2026')).toMatchObject({ date: [15, 12, 2026], iso: true })
    expect(dateIn('15 dic. 2026')).toMatchObject({ date: [15, 12, 2026], iso: true })
    expect(dateIn('2026 21 Dives')).toBeUndefined()
  })
  it('una tarjeta por fecha, con su nombre, lugar, metros, minutos y número', () => {
    const c = cardsOf(frameA)
    expect(c).toHaveLength(4)
    expect(c[0]).toEqual({ date: [15, 12, 2026], n: 35, name: 'El Rincón, El Hierro', cut: false, place: 'Spain', depth: 20.6, minutes: 51 })
    expect(c[2]).toMatchObject({ n: 33, name: 'ARC Sebastian de Bel', cut: true, depth: 34.5, minutes: 30 })
  })
  it('junta los fotogramas sin repetir y completa las tarjetas cortadas', () => {
    const f = merge([cardsOf(frameA), cardsOf(frameB)], true, countryOf)
    expect(f.map(x => [x.day, x.n, x.name])).toEqual([['2026-12-15', 35, 'El Rincón, El Hierro'], ['2026-12-15', 34, 'El Desierto'], ['2026-10-16', 33, 'ARC Sebastian de Bel'], ['2026-10-16', 32, 'El Bajo'], ['2026-01-10', undefined, 'Marsa Baryka']])
    expect(f[0]).toMatchObject({ cc: 'ES', depth: 20.6, minutes: 51 }); expect(f[2].cc).toBe('CO'); expect(f[4].depth).toBe(25); expect(f[4].cc).toBeUndefined()
  })
  it('día/mes o mes/día según todas las fechas juntas', () => {
    const raw = (a: number, b: number) => ({ date: [a, b, 2025] as [number, number, number], depth: a + b })
    expect(merge([[raw(5, 3), raw(4, 20)]]).map(f => f.day)).toEqual(['2025-05-03', '2025-04-20'])
    expect(merge([[raw(5, 3), raw(20, 4)]]).map(f => f.day)).toEqual(['2025-04-20', '2025-03-05'])
    expect(merge([[raw(5, 3)]], false).map(f => f.day)).toEqual(['2025-05-03'])
  })
  it('lo leído de verdad: distintivos altos, iconos a los lados y metros sin coma', () => {
    // el distintivo «Scuba» se lee como una palabra que ocupa toda la tarjeta; a la izquierda, ruido; a la derecha, metros pegados al nombre
    const tall: Word = { text: 'Scuba', x0: 10, y0: 250, x1: 120, y1: 360 }, junk: Word = { text: 'E', x0: 118, y0: 260, x1: 126, y1: 276 }
    const c = cardsOf([tall, junk, ...card(260, 30, 'Nirvana', '11/10/2026', 'Colombia', '25,0 m', '50 min'), ...words('HTMS Sattakut', 140, 400), ...words('11/10/2026', 140, 430), ...words('229 m', 480, 400)])
    expect(c.map(x => [x.name, x.depth])).toEqual([['Nirvana', 25], ['HTMS Sattakut', 22.9]])
  })
  it('el mismo día, nombres distintos son tarjetas distintas aunque compartan «Reef» o los metros', () => {
    const r = (name: string, depth: number, minutes?: number) => ({ date: [9, 1, 2026] as [number, number, number], name, cut: false, depth, minutes })
    const f = merge([[r('Jackson Reef', 25, 40), r('Gordon Reef', 30, 35)], [r('Jackson Reef', 25), r('Marsa Baryka', 25, 40)], [r('MEL Ghozlani', 20, 40), r('Ras Ghozlani', 20, 40)]])
    expect(f.map(x => x.name).sort()).toEqual(['Gordon Reef', 'Jackson Reef', 'MEL Ghozlani', 'Marsa Baryka'])
    expect(merge([[{ date: [10, 1, 2076], depth: 25 }]])).toEqual([])
  })
  it('sabe las que ya tienes: mismo día y mismos metros o minutos, o el nombre aunque esté cortado', () => {
    const d = (date: string, x: Partial<Dive>): Dive => ({ id: date, date, name: '', species: [], source: 'fit', ...x })
    const log = [d('2026-12-15T10:20', { maxDepth: 20.4, duration: 49 }), d('2026-10-16T09:00', { name: 'ARC Sebastián de Belalcázar' })]
    const f = merge([cardsOf(frameA)], true)
    expect(f.map(x => !!alreadyIn(x, log))).toEqual([true, false, true, false])
    expect(countryOf('Arabia Saudí')).toBe('SA'); expect(countryOf('Egypt')).toBe('EG'); expect(countryOf('Colòmbia')).toBe('CO'); expect(countryOf('El Hierro')).toBeUndefined()
  })
})
