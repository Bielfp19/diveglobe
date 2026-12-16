/** El relleno de un cromo: lo que sobra alrededor de la foto entera se pinta con los colores de sus propios bordes,
 *  para que parezca que el fondo de la foto sigue. */

/** Servidores de fotos que dejan leer sus píxeles desde otra web. */
export const readable = (u: string) => /^https:\/\/(inaturalist-open-data\.s3\.amazonaws\.com|upload\.wikimedia\.org)\//.test(u)

/** La misma foto con otra dirección para leerla: si el navegador ya la tenía guardada de una carga normal (sin permiso de
 *  lectura), esa copia haría fallar la lectura. El servidor no mira el parámetro. */
export const corsUrl = (u: string) => u + (u.includes('?') ? '&' : '?') + 'dg=1'

const hex = (n: number) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0')

type RGB = [number, number, number]
const css = (c: RGB, k = 1) => `#${hex(c[0] * k)}${hex(c[1] * k)}${hex(c[2] * k)}`
/** Media de color de un rectángulo de píxeles RGBA (de ancho `w`). */
function avg(px: ArrayLike<number>, w: number, x0: number, y0: number, x1: number, y1: number): RGB {
  let r = 0, g = 0, b = 0, n = 0
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * w + x) * 4; r += px[i]; g += px[i + 1]; b += px[i + 2]; n++ }
  return n ? [r / n, g / n, b / n] : [11, 53, 80]
}

/** Los degradados de relleno a partir de los píxeles de la foto (`w`×`h`, RGBA).
 *  `wide`: la foto es más apaisada que el hueco, así que sobra arriba y abajo; si no, a los lados.
 *  Cada banda lleva, de punta a punta, los colores del borde de la foto que toca, y al alejarse de ella se funde
 *  en su color medio, un poco más oscuro: como el agua que sigue fuera de la foto. */
export function edgeFill(px: ArrayLike<number>, w: number, h: number, wide: boolean, n = 6): string {
  const strip = Math.max(1, Math.round((wide ? h : w) * .05)), parts: string[] = []
  for (const end of [0, 1]) {
    const cs: RGB[] = []
    for (let i = 0; i < n; i++) {
      if (wide) { const x0 = Math.floor(i * w / n), x1 = Math.max(x0 + 1, Math.floor((i + 1) * w / n)), y0 = end ? h - strip : 0; cs.push(avg(px, w, x0, y0, x1, y0 + strip)) }
      else { const y0 = Math.floor(i * h / n), y1 = Math.max(y0 + 1, Math.floor((i + 1) * h / n)), x0 = end ? w - strip : 0; cs.push(avg(px, w, x0, y0, x0 + strip, y1)) }
    }
    const mid: RGB = [0, 1, 2].map(k => cs.reduce((a, c) => a + c[k], 0) / cs.length) as RGB, at = wide ? (end ? 'bottom' : 'top') : (end ? 'right' : 'left'), box = wide ? '100% 51%' : '51% 100%'
    const out = wide ? (end ? 'to top' : 'to bottom') : (end ? 'to left' : 'to right')
    parts.push(`linear-gradient(${out}, ${css(mid, .82)}, ${css(mid, .82)}00 92%) ${at} / ${box} no-repeat`, `linear-gradient(${wide ? 'to right' : 'to bottom'}, ${cs.map(c => css(c)).join(', ')}) ${at} / ${box} no-repeat`)
  }
  return parts.join(', ')
}

const memo = new Map<string, string | null>()
/** Lee los bordes de una foto ya cargada. Null si el servidor no deja leerla. */
export function edgesOf(img: HTMLImageElement, wide: boolean): string | null {
  const k = `${img.currentSrc || img.src}|${wide ? 'w' : 't'}`
  if (memo.has(k)) return memo.get(k)!
  let out: string | null = null
  try {
    const W = 48, H = Math.max(2, Math.round(W * img.naturalHeight / img.naturalWidth)), c = document.createElement('canvas')
    c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true })
    if (g) { g.drawImage(img, 0, 0, W, H); out = edgeFill(g.getImageData(0, 0, W, H).data, W, H, wide) }
  } catch { out = null }
  memo.set(k, out); return out
}
