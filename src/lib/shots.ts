import type { Media } from '../types'
import type { Look } from './reel'
import { scenes } from './reel'
import { look, tiny } from './reelMedia'
import { hasOriginal, photoBlob, videoInput } from './remote'

const MAX = 1600, CLIP = 640
async function fit(src: ImageBitmapSource) {
  const b = await createImageBitmap(src, { imageOrientation: 'from-image' }), k = MAX / Math.max(b.width, b.height); if (k >= 1) return b
  try { return await createImageBitmap(b, { resizeWidth: Math.round(b.width * k), resizeHeight: Math.round(b.height * k), resizeQuality: 'high' }) } finally { b.close() }
}
/** Un instante para mirar: la imagen y su segundo (0 en una foto). */
export interface Still { pic: ImageBitmap; t: number }
/** Un vídeo, una mirada barata por segundo (hasta 600): nitidez, luz y huella. `step` va de 0 a 1. */
export async function scan(m: Media, step?: (k: number) => void): Promise<{ len: number; looks: Look[] }> {
  const input = await videoInput(m, true); if (!input) return { len: 0, looks: [] }
  try {
    const v = await input.getPrimaryVideoTrack(); if (!v || !await v.canDecode()) return { len: 0, looks: [] }
    const { CanvasSink } = await import('mediabunny'), len = await input.computeDuration(), n = Math.max(1, Math.min(600, Math.floor(len))), c = tiny(), looks: Look[] = []
    for await (const f of new CanvasSink(v, { width: 48, height: 48, fit: 'fill', poolSize: 1 }).canvasesAtTimestamps(Array.from({ length: n }, (_, i) => (i + .5) * len / n))) { if (f) looks.push(look(c, f.canvas, f.timestamp, looks.at(-1))); step?.(looks.length / n) }
    return { len, looks }
  } finally { input.dispose() }
}
/** Lo que hay que mirar de un archivo: la foto, o un instante de cada escena del vídeo (`many` como mucho). Si no se puede abrir, su miniatura. */
export async function framesOf(m: Media, many = 12, step?: (k: number) => void): Promise<{ list: Still[]; len: number }> {
  if (m.kind === 'photo') { const b = await photoBlob(m, true).catch(() => undefined); if (b) try { return { list: [{ pic: await fit(b), t: 0 }], len: 0 } } catch { /* queda la miniatura */ } }
  if (m.kind === 'video' && hasOriginal(m)) try {
    const s = await scan(m, step), at = scenes(s.looks, many)
    if (at.length || s.len) { const list = await grab(m, at.length ? at : [s.len / 2]); if (list.length) return { list, len: s.len } }
  } catch (e) { console.warn('frames', m.name, e) }
  return { list: m.thumb ? [{ pic: await createImageBitmap(m.thumb), t: 0 }] : [], len: 0 }
}
/** Fotogramas de un vídeo en esos segundos. */
export async function grab(m: Media, at: number[], max = CLIP): Promise<Still[]> {
  const { CanvasSink } = await import('mediabunny'), input = await videoInput(m, true), out: Still[] = []; if (!input) return out
  try { const v = (await input.getPrimaryVideoTrack())!, w = await v.getDisplayWidth(), h = await v.getDisplayHeight(), k = Math.min(1, max / Math.max(w, h)); for await (const f of new CanvasSink(v, { width: Math.round(w * k), height: Math.round(h * k), fit: 'fill', poolSize: 1 }).canvasesAtTimestamps(at)) if (f) out.push({ pic: await createImageBitmap(f.canvas), t: f.timestamp }) } finally { input.dispose() }
  return out
}
