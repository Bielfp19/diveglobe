import type { Media } from '../types'

/* Un vídeo subido desde el aparato y el mismo vídeo en un enlace de GoPro o de Google Fotos: se reconocen para unirlos.
   Así el que se subió como archivo pasa a verse en todos los aparatos, desde el enlace, sin repetirse. */

/** Lo que se sabe de un elemento del enlace. */
export interface Far { kind: Media['kind']; taken?: string; file?: string; bytes?: number }
/** GX010008.MP4 y GL010008.LRV (la versión ligera que guarda la cámara) son la misma toma. */
export const camName = (n: string) => n.trim().toUpperCase().replace(/\.[^.]+$/, '').replace(/^G[LX](\d{6})$/, 'GX$1')
const ms = (t: string) => Date.parse(t.slice(0, 19) + 'Z')
/** Diferencia de hora quitando horas enteras: una cámara apunta su hora local y otra la UTC. Null si están a más de un día. */
const off = (a: string, b: string) => { const d = Math.abs(ms(a) - ms(b)); if (Number.isNaN(d) || d > 26 * 36e5) return null; const r = d % 36e5; return Math.min(r, 36e5 - r) }

/** El archivo del aparato que es este elemento del enlace, si hay uno y solo uno. `list`: lo ya guardado. */
export function twinOf(list: Media[], it: Far): Media | undefined {
  const pool = list.filter(m => !m.link && m.kind === it.kind)
  if (it.file) {
    // por nombre de la cámara, y que el tamaño o la hora lo confirmen: GoPro repite nombres al vaciar la tarjeta
    const k = camName(it.file), same = pool.filter(m => camName(m.name) === k)
    const sure = same.filter(m => (it.bytes && m.size === it.bytes) || (it.taken && m.taken && (off(it.taken, m.taken) ?? 1e9) <= 3000))
    if (sure.length === 1) return sure[0]
    if (sure.length > 1) return undefined
  }
  // sin nombre (Google Fotos): por la hora, al segundo, y solo si no hay dudas
  if (!it.taken) return undefined
  const near = pool.filter(m => m.taken && (off(it.taken!, m.taken) ?? 1e9) <= (it.kind === 'video' ? 2000 : 1000))
  return near.length === 1 ? near[0] : undefined
}
