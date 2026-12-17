// Fechas y horas: la inmersión queda en el día y la hora del sitio donde se hizo, se mire desde donde se mire.
import { describe, expect, it } from 'vitest'
import { fitToDive } from '../src/lib/parsers'
import { chronicle } from '../src/lib/numbers'

/** Un FIT mínimo como lo deja fit-file-parser: hora UTC en la sesión y, aparte, la hora local del reloj. */
const fit = (startUtc: string, offsetH: number | null, min = 50) => ({
  sessions: [{ sport: 'diving', start_time: startUtc, total_elapsed_time: min * 60, max_depth: 18 }],
  activity: offsetH === null ? [] : [{ timestamp: new Date(Date.parse(startUtc) + min * 6e4).toISOString(), local_timestamp: new Date(Date.parse(startUtc) + min * 6e4 + offsetH * 36e5).toISOString() }],
  records: [],
})

describe('fechas', () => {
  it('una nocturna que pasa de medianoche se queda en el día en que empezó', () => {
    // 23:40 en l’Estartit (UTC+2 en verano): 21:40 UTC; acaba a las 00:35 del día siguiente
    const [d] = fitToDive(fit('2025-08-14T21:40:00Z', 2, 55))
    expect(d.date).toBe('2025-08-14T23:40')
    expect(chronicle([d])[0].month).toBe('2025-08')
  })
  it('en otro huso, la hora es la del sitio y no la del aparato', () => {
    // 07:30 en Hurghada (UTC+2 en invierno) es 05:30 UTC; en Palau (UTC+9), 22:30 UTC del día antes
    expect(fitToDive(fit('2025-01-10T05:30:00Z', 2))[0].date).toBe('2025-01-10T07:30')
    expect(fitToDive(fit('2025-03-04T22:30:00Z', 9))[0].date).toBe('2025-03-05T07:30')
    // al otro lado del cambio de fecha: Fiyi (UTC+12) a las 08:00 del 1 de mayo es el 30 de abril en UTC
    expect(fitToDive(fit('2025-04-30T20:00:00Z', 12))[0].date).toBe('2025-05-01T08:00')
    // y con hora negativa: Cozumel (UTC−5) a las 21:15, ya 2:15 del día siguiente en UTC
    expect(fitToDive(fit('2025-02-08T02:15:00Z', -5))[0].date).toBe('2025-02-07T21:15')
  })
  it('una fecha escrita a mano no cambia de día al leerla', () => {
    const d = { id: 'x', date: '2025-12-31T23:50', name: 'Medes', species: [], source: 'manual' as const }
    expect(chronicle([d])[0].month).toBe('2025-12')
    expect(new Date(d.date).getDate()).toBe(31)
  })
})
