import type { Media } from '../types'
import { getBlob } from './db'
import { moments } from './naming'
import { study } from './reelMedia'

const MAX = 1600
async function fit(src: ImageBitmapSource) {
  const b = await createImageBitmap(src, { imageOrientation: 'from-image' }), k = MAX / Math.max(b.width, b.height); if (k >= 1) return b
  try { return await createImageBitmap(b, { resizeWidth: Math.round(b.width * k), resizeHeight: Math.round(b.height * k), resizeQuality: 'high' }) } finally { b.close() }
}
/** Lo que hay que mirar de un archivo: la foto, o los momentos más nítidos de un vídeo. Si no se puede abrir, su miniatura. */
export async function framesOf(m: Media): Promise<ImageBitmap[]> {
  const file = m.full ? await getBlob(m.id).catch(() => undefined) : undefined
  if (file && m.kind === 'photo') try { return [await fit(file)] } catch { /* queda la miniatura */ }
  if (file && m.kind === 'video') try {
    const s = await study(m), at = s?.moving ? moments(s.looks) : []
    if (at.length) {
      const { ALL_FORMATS, BlobSource, CanvasSink, Input } = await import('mediabunny'), input = new Input({ formats: ALL_FORMATS, source: new BlobSource(file) }), out: ImageBitmap[] = []
      try { const v = (await input.getPrimaryVideoTrack())!, w = await v.getDisplayWidth(), h = await v.getDisplayHeight(), k = Math.min(1, MAX / Math.max(w, h)); for await (const f of new CanvasSink(v, { width: Math.round(w * k), height: Math.round(h * k), fit: 'fill', poolSize: 1 }).canvasesAtTimestamps(at)) if (f) out.push(await createImageBitmap(f.canvas)) } finally { input.dispose() }
      if (out.length) return out
    }
  } catch (e) { console.warn('frames', m.name, e) }
  return m.thumb ? [await createImageBitmap(m.thumb)] : []
}
