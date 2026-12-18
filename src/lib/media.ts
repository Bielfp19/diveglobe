import type { Media } from '../types'
import { isVideo, type Meta } from './mediaMeta'
import { putBlob } from './db'

const urls = new WeakMap<Blob, string>()
export const thumbUrl = (b: Blob) => { let u = urls.get(b); if (!u) urls.set(b, u = URL.createObjectURL(b)); return u }
const toJpeg = (c: HTMLCanvasElement, q: number) => new Promise<Blob>((ok, ko) => c.toBlob(b => b ? ok(b) : ko(new Error('canvas')), 'image/jpeg', q))
function scaled(src: CanvasImageSource, w: number, h: number, max: number) {
  const k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k))
  c.getContext('2d')!.drawImage(src, 0, 0, c.width, c.height); return c
}
/** Fotograma de portada. Falla si el navegador no sabe leer el vídeo (p. ej. HEVC sin soporte). */
function poster(f: Blob): Promise<Blob> {
  return new Promise((ok, ko) => {
    const v = document.createElement('video'), u = URL.createObjectURL(f), end = (fn: () => void) => { clearTimeout(t); fn(); URL.revokeObjectURL(u); v.removeAttribute('src'); v.load() }, t = setTimeout(() => end(() => ko(new Error('video'))), 15000)
    v.muted = true; v.playsInline = true; v.preload = 'auto'
    v.onloadedmetadata = () => { v.currentTime = Math.min(2, (v.duration || 1) / 4) }
    v.onseeked = () => { if (!v.videoWidth) return end(() => ko(new Error('video'))); const c = scaled(v, v.videoWidth, v.videoHeight, 720); toJpeg(c, .8).then(b => end(() => ok(b)), e => end(() => ko(e))) }
    v.onerror = () => end(() => ko(new Error('video'))); v.src = u
  })
}
export const shrink = async (b: Blob, max: number, q: number) => { const i = await createImageBitmap(b, { imageOrientation: 'from-image' }); try { return await toJpeg(scaled(i, i.width, i.height, max), q) } finally { i.close() } }
export const thumbOf = (b: Blob) => shrink(b, 720, .8)
/** Copia ligera para la nube: 1.600 px, unos 250 kB. Del vídeo solo viaja la portada. */
export async function light(m: Media, full?: Blob) { const src = full ?? m.thumb; if (!src) return undefined; for (const [max, q] of [[1600, .78], [1280, .7], [900, .6]]) { const b = await shrink(src, max, q); if (b.size < 780000) return b } return m.thumb }
async function room(bytes: number) { const e = await navigator.storage?.estimate?.().catch(() => undefined); return !e?.quota || e.quota - (e.usage ?? 0) > bytes * 1.15 }

/** Prepara y guarda un archivo. Las fotos se reducen a 2.560 px; los vídeos se guardan tal cual si caben. */
export async function storeFile(f: File, m: Meta, at: { siteId?: string; diveId?: string }): Promise<Media> {
  const id = crypto.randomUUID(), base = { id, name: f.name, size: f.size, taken: m.taken, lat: m.lat, lon: m.lon, ...at }
  if (isVideo(f)) {
    const thumb = await poster(f).catch(() => undefined); let full = false
    if (await room(f.size)) full = await putBlob(id, f.slice(0, f.size, /\.(lrv|360|mp4)$/i.test(f.name) ? 'video/mp4' : f.type)).then(() => true, () => false)
    if (!full && !thumb) throw new Error('space')
    return { ...base, kind: 'video', thumb, full }
  }
  const bmp = await createImageBitmap(f, { imageOrientation: 'from-image' }).catch(() => { throw new Error('decode') })
  const big = await toJpeg(scaled(bmp, bmp.width, bmp.height, 2560), .86), thumb = await toJpeg(scaled(bmp, bmp.width, bmp.height, 720), .8); bmp.close()
  const full = await room(big.size) && await putBlob(id, big).then(() => true, () => false)
  return { ...base, kind: 'photo', thumb, full }
}
