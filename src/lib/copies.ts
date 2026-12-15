import type { Media } from '../types'
import { light } from './media'
import { photoBlob, videoInput } from './remote'

/* Copias de poca calidad de lo que vive en un enlace de Google Fotos o de GoPro, para no perderlo si el enlace se rompe.
   Se hacen aquí, en el navegador, y se suben a nuestra nube: la foto a 1.600 px (≤ 780 kB), el vídeo a 360p. */

/** La foto de un enlace, reducida. undefined si el enlace ya no responde. */
export async function photoCopy(m: Media) { const b = await photoBlob(m, true); return b && b.size ? light(m, b) : undefined }

export const CLIP_MAX = 40e6, CLIP_AUDIO = 48_000
/** Bits por segundo del vídeo: 500 kbps (unos 4 MB por minuto) o menos si es largo, para no pasar de 40 MB. */
export const clipRate = (secs: number) => Math.round(Math.max(120_000, Math.min(500_000, CLIP_MAX * 8 / Math.max(secs, 1) * .92 - CLIP_AUDIO)))
/** Lo que ocupará, más o menos, para mirar antes si cabe. */
export const clipGuess = (secs: number) => Math.round((clipRate(secs) + CLIP_AUDIO) * Math.max(secs, 1) / 8 * 1.05)

/** El vídeo de un enlace a 360p. undefined si este navegador no sabe codificar o el enlace ya no responde. */
export async function videoCopy(m: Media, signal?: AbortSignal): Promise<Blob | undefined> {
  if (typeof VideoEncoder === 'undefined') return undefined
  const input = await videoInput(m, true).catch(() => null); if (!input) return undefined
  try {
    const { BufferTarget, Conversion, Mp4OutputFormat, Output } = await import('mediabunny')
    const secs = m.link?.dur ?? await input.computeDuration(), target = new BufferTarget(), output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target })
    const c = await Conversion.init({ input, output, showWarnings: false,
      video: t => ({ [t.displayWidth >= t.displayHeight ? 'height' : 'width']: 360, codec: 'avc', bitrate: clipRate(secs), frameRate: 30 }),
      audio: { codec: 'aac', bitrate: CLIP_AUDIO, numberOfChannels: 1 } })
    if (!c.isValid || !c.utilizedTracks.some(t => t.isVideoTrack())) return undefined
    if (signal?.aborted) return undefined; signal?.addEventListener('abort', () => void c.cancel(), { once: true })
    await c.execute(); const buf = target.buffer
    return buf && buf.byteLength <= 45e6 && !signal?.aborted ? new Blob([buf], { type: 'video/mp4' }) : undefined
  } catch (e) { if (!signal?.aborted) console.warn('clip', e); return undefined } finally { input.dispose() }
}
