import type { Lang } from '../i18n'
import type { Spot } from './trips'

const WORD = { ca: 'imm.', es: 'inm.', en: 'dives' } as const

/** Nombre de inmersiones en las bolitas del globo. */
export const diveLabel = (n: number, lang: Lang) => `${n} ${lang === 'en' && n === 1 ? 'dive' : WORD[lang]}`

/** Agrupa medallones por su centro: 56 px lejos y 72 donde aparece el distintivo. */
export function bunch(spots: Spot[], zoom: number, pitch: number, sel?: string): Spot[][] {
  const px = zoom >= 4 ? 72 : 56
  const gap = px / (512 * 2 ** zoom / 360), flat = Math.cos(pitch * Math.PI / 180), out: Spot[][] = []
  for (const s of [...spots].sort((a, b) => +(b.key === sel) - +(a.key === sel) || b.dives.length - a.dives.length)) {
    const y = s.lat / Math.cos(s.lat * Math.PI / 180)
    const g = out.find(group => {
      const center = group[0]
      if (zoom >= 10 && center.key === sel) return false
      if (zoom >= 10 && s.key === sel) return false
      return Math.hypot(center.lon - s.lon, (center.lat / Math.cos(center.lat * Math.PI / 180) - y) * flat) < gap
    })
    if (g) g.push(s); else out.push([s])
  }
  return out
}
