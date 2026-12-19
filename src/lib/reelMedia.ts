import type { Media } from '../types'
import { getBlob } from './db'
import { hasOriginal, photoBlob, videoInput, viewUrl } from './remote'
import { paintReel, type Frame, type Look, type Reel, type Shot, type Source } from './reel'

declare global { interface Window { __diveReelBench?: ((event: Record<string, unknown>) => void) & { painted?: boolean; clearStudies?: () => void } } }

const lib = () => import('mediabunny')
const N = 32
/** Nitidez, luz y huella de una imagen reducida a 32×32. */
export function measure(px: Uint8ClampedArray, t: number, prev?: Look): Look {
  const g = new Float32Array(N * N); let light = 0; for (let i = 0; i < N * N; i++) { g[i] = (px[i * 4] * .3 + px[i * 4 + 1] * .59 + px[i * 4 + 2] * .11) / 255; light += g[i] } light /= N * N
  let edge = 0; for (let y = 0; y < N - 1; y++) for (let x = 0; x < N - 1; x++) edge += Math.abs(g[y * N + x] - g[y * N + x + 1]) + Math.abs(g[y * N + x] - g[y * N + x + N])
  const sig = Array.from({ length: 64 }, (_, i) => { let s = 0; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) s += g[((i >> 3) * 4 + y) * N + (i % 8) * 4 + x]; return s / 16 })
  return { t, light, sharp: .15 + edge / (N * N) * 9 / Math.max(.25, light * 2), sig, move: prev ? sig.reduce((s, v, i) => s + Math.abs(v - prev.sig[i]), 0) / 64 : 0 }
}
export const tiny = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c.getContext('2d', { willReadFrequently: true })! }
export const look = (c: CanvasRenderingContext2D, src: CanvasImageSource, t: number, prev?: Look) => { c.drawImage(src, 0, 0, N, N); return measure(c.getImageData(0, 0, N, N).data, t, prev) }

const seen = new Map<string, Promise<Source | null>>()
if (typeof window !== 'undefined' && window.__diveReelBench) window.__diveReelBench.clearStudies = () => seen.clear()
/** Mira un archivo una sola vez. Un vídeo que este navegador no sabe abrir entra con su portada; sin portada, no entra. */
export const study = (m: Media) => { let p = seen.get(m.id); if (!p) seen.set(m.id, p = inspect(m).catch(() => null)); return p }
async function inspect(m: Media): Promise<Source | null> {
  const c = tiny(), file = m.kind === 'photo' && hasOriginal(m) ? await photoBlob(m, true).catch(() => undefined) : undefined
  if (m.kind === 'video' && hasOriginal(m)) try {
    const { CanvasSink } = await lib(), readStart = performance.now(), input = (await videoInput(m, true))!, readMs = performance.now() - readStart, v = await input.getPrimaryVideoTrack()
    if (v && await v.canDecode()) {
      const len = await input.computeDuration(), n = Math.min(24, Math.max(5, Math.round(len / 2.5))), sink = new CanvasSink(v, { width: 96, height: 96, fit: 'fill', poolSize: 1 }), looks: Look[] = [], sampleStart = performance.now()
      for await (const f of sink.canvasesAtTimestamps(Array.from({ length: n }, (_, i) => len * (i + .5) / n))) if (f) looks.push(look(c, f.canvas, f.timestamp, looks.at(-1)))
      const sampleMs = performance.now() - sampleStart
      // entre muestras pasan segundos: lo que cuenta es cuánto se aparta del ritmo del propio vídeo
      const mid = looks.map(l => l.move).sort((a, b) => a - b)[looks.length >> 1] ?? 0; for (const l of looks) l.move = Math.max(0, l.move - mid)
      const w = await v.getDisplayWidth(), h = await v.getDisplayHeight(); input.dispose(); if (looks.length) { window.__diveReelBench?.({ type: 'analysis-detail', id: m.id, origin: m.full ? 'indexeddb' : 'remote', readMs, sampleMs, samples: looks.length, bytes: m.size }); return { m, len, looks, w, h, moving: true } }
    } else input.dispose()
  } catch (e) { console.warn('reel', m.name, e) }
  const still = m.kind === 'photo' ? file ?? m.thumb : m.thumb; if (!still) return null
  const b = await createImageBitmap(still, { imageOrientation: 'from-image' }); try { return { m, len: 0, looks: [look(c, b, 0)], w: b.width, h: b.height, moving: false } } finally { b.close() }
}

/** Las fotos del montaje, abiertas a medida. */
export class Stills {
  private got = new Map<string, ImageBitmap | null>()
  /** Solo quedan abiertas las que se ven: una docena de fotos grandes no cabe en la memoria de un móvil. */
  only(l: Media[]) { for (const [id, b] of this.got) if (b && !l.some(m => m.id === id)) { b.close(); this.got.delete(id) } }
  async load(m: Media) { if (this.got.has(m.id)) return; this.got.set(m.id, null); const b = (m.kind === 'photo' && hasOriginal(m) ? await photoBlob(m).catch(() => undefined) : undefined) ?? m.thumb; if (!b) return; const i = await createImageBitmap(b, { imageOrientation: 'from-image' }).catch(() => null); if (i) this.got.set(m.id, i) }
  get(m: Media): Frame | undefined { const b = this.got.get(m.id); return b ? { src: b, w: b.width, h: b.height } : undefined }
  close() { for (const b of this.got.values()) b?.close(); this.got.clear() }
}
export async function fonts() { await Promise.all(['900 40px "Anybody Variable"', '700 40px "Archivo Variable"'].map(f => document.fonts.load(f, 'Aàç9').catch(() => []))) }

export const SIZE = { tall: [1080, 1920], wide: [1920, 1080] } as const
const FPS = 30
export interface Film { blob: Blob; ext: 'mp4' | 'webm' }
/** Escribe la película fotograma a fotograma, sin prisa y sin saltos. Si el navegador no puede, la graba a tiempo real. */
export async function film(r: Reel, shape: keyof typeof SIZE, music: AudioBuffer | null, onStep: (k: number) => void, stop: AbortSignal): Promise<Film> {
  const [W, H] = SIZE[shape], { AudioBufferSource, BufferTarget, CanvasSink, CanvasSource, Mp4OutputFormat, Output, getFirstEncodableAudioCodec, getFirstEncodableVideoCodec } = await lib(), bitrate = 7e6
  const codec = typeof VideoEncoder === 'undefined' ? null : await getFirstEncodableVideoCodec(['avc', 'hevc', 'vp9', 'av1'], { width: W, height: H, bitrate }); await fonts(); if (!codec) return record(r, shape, music, onStep, stop)
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d', { alpha: false })!, stills = new Stills(), out = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() }), video = new CanvasSource(cv, { codec, bitrate, keyFrameInterval: 2 }); out.addVideoTrack(video, { frameRate: FPS })
  const ac = music && await getFirstEncodableAudioCodec(['aac', 'opus'], { numberOfChannels: 2, sampleRate: 48000 }), audio = ac ? new AudioBufferSource({ codec: ac, bitrate: 160e3 }) : null; if (audio) out.addAudioTrack(audio)
  type Roll = { shot: Shot; it: AsyncGenerator<any>; input: { dispose(): void } }; let roll = null as Roll | null; const wrap = async () => { await roll?.it.return(undefined).catch(() => {}); roll?.input.dispose(); roll = null }
  try {
    await out.start(); if (audio && music) { await audio.add(music); audio.close() }
    const total = Math.round(r.len * FPS), last = new Map<Shot, Frame>()
    for (let n = 0; n < total; n++) {
      if (stop.aborted) throw new DOMException('stop', 'AbortError')
      const t = n / FPS, s = r.scenes.findLast(x => x.t0 <= t + 1e-6)!
      if (s.kind === 'shot') {
        const i = r.scenes.indexOf(s), before = r.scenes[i - 1]; stills.only([s, before].flatMap(x => x?.kind === 'shot' ? [x.m] : [])); if (!s.moving) await stills.load(s.m); else {
          if ((roll as Roll | null)?.shot !== s) { await wrap(); const input = await videoInput(s.m).catch(() => null); if (input) { const v = (await input.getPrimaryVideoTrack())!, w = await v.getDisplayWidth(), h = await v.getDisplayHeight(), k = Math.min(1, Math.max(W / w, H * .73 / h) * 1.1), from = await v.getFirstTimestamp(), times = Array.from({ length: Math.ceil(s.dur * FPS) + 2 }, (_, i) => from + s.from + i / FPS); roll = { shot: s, input, it: new CanvasSink(v, { width: Math.round(w * k), height: Math.round(h * k), fit: 'fill', poolSize: 3 }).canvasesAtTimestamps(times) } } }
          const f = roll && (await (roll as Roll).it.next()).value; if (f) { const keep = document.createElement('canvas'), old = last.get(s)?.src as HTMLCanvasElement | undefined, to = old ?? keep; if (!old) { to.width = f.canvas.width; to.height = f.canvas.height } to.getContext('2d')!.drawImage(f.canvas, 0, 0); for (const k of last.keys()) if (k !== s && k !== before) last.delete(k); last.set(s, { src: to, w: to.width, h: to.height }) }
        }
      }
      paintReel(c, W, H, r, t, sh => sh.moving ? last.get(sh) : stills.get(sh.m)); await video.add(t, 1 / FPS); if (n % 6 === 0) { onStep(n / total); await new Promise(f => setTimeout(f)) }
    }
    video.close(); await out.finalize(); return { blob: new Blob([out.target.buffer!], { type: 'video/mp4' }), ext: 'mp4' }
  } catch (e) { if (out.state !== 'finalized') await out.cancel().catch(() => {}); throw e } finally { await wrap(); stills.close() }
}

/** Reserva para navegadores sin codificador: se graba mientras se reproduce. */
async function record(r: Reel, shape: keyof typeof SIZE, music: AudioBuffer | null, onStep: (k: number) => void, stop: AbortSignal): Promise<Film> {
  const [W, H] = SIZE[shape].map(x => x * 2 / 3), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d')!, p = new Player(r), type = ['video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(x => MediaRecorder.isTypeSupported(x)); if (!type) throw new Error('codec')
  const ac = new AudioContext(), to = ac.createMediaStreamDestination(), tracks: MediaStreamTrack[] = [...cv.captureStream(FPS).getVideoTracks()]; let src: AudioBufferSourceNode | undefined; if (music) { src = ac.createBufferSource(); src.buffer = music; src.connect(to); tracks.push(...to.stream.getAudioTracks()) }
  const rec = new MediaRecorder(new MediaStream(tracks), { mimeType: type, videoBitsPerSecond: 6e6 }), bits: Blob[] = []; rec.ondataavailable = e => bits.push(e.data); const done = new Promise<void>(f => { rec.onstop = () => f() })
  try { await p.ready(0); rec.start(1000); src?.start(); const t0 = performance.now(); await new Promise<void>((ok, ko) => { const f = () => { if (stop.aborted) return ko(new DOMException('stop', 'AbortError')); const t = (performance.now() - t0) / 1e3; if (t >= r.len) return ok(); p.sync(t, true); paintReel(c, W, H, r, t, (s, l) => p.frame(s, l)); onStep(t / r.len); requestAnimationFrame(f) }; f() }); rec.stop(); await done; return { blob: new Blob(bits, { type }), ext: type.includes('mp4') ? 'mp4' : 'webm' } } finally { if (rec.state !== 'inactive') rec.stop(); p.close(); void ac.close() }
}

/** Imágenes para ver la peli en vivo: cada toma de vídeo se prepara dos escenas antes y arranca en su segundo. */
export class Player {
  private stills = new Stills(); private reels = new Map<Shot, { v: HTMLVideoElement; url: string }>(); private asked = new Set<Shot>(); private shut = false
  constructor(private r: Reel) {}
  private async prepare(s: Shot) {
    if (this.asked.has(s)) return; this.asked.add(s); if (!s.moving) return this.stills.load(s.m); void this.stills.load(s.m); const b = s.m.full ? await getBlob(s.m.id).catch(() => undefined) : undefined, far = b ? undefined : await viewUrl(s.m).catch(() => undefined); if ((!b && !far) || this.shut || !this.asked.has(s)) return
    const v = document.createElement('video'), url = b ? URL.createObjectURL(b) : far!; v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url; v.currentTime = s.from; this.reels.set(s, { v, url })
  }
  private near(t: number) { let i = this.r.scenes.length - 1; while (i > 0 && this.r.scenes[i].t0 > t) i--; return this.r.scenes.slice(Math.max(0, i - 1), i + 3).filter((s): s is Shot => s.kind === 'shot') }
  /** Espera a que lo primero que se va a ver esté listo. */
  async ready(t: number) { await Promise.race([Promise.all(this.near(t).map(s => this.prepare(s))), new Promise(f => setTimeout(f, 2500))]) }
  sync(t: number, play: boolean) {
    const l = this.near(t); this.stills.only(l.map(s => s.m)); for (const s of this.asked) if (!s.moving && !l.includes(s)) this.asked.delete(s); for (const s of l) void this.prepare(s).catch(() => {})
    for (const [s, { v, url }] of this.reels) {
      if (!l.includes(s)) { v.pause(); v.removeAttribute('src'); v.load(); if (url.startsWith('blob:')) URL.revokeObjectURL(url); this.reels.delete(s); this.asked.delete(s); continue }
      const at = t - s.t0, on = at >= 0 && at < s.dur, want = s.from + Math.max(0, Math.min(s.dur, at)); if (on && play) { if (v.paused) void v.play().catch(() => {}); if (Math.abs(v.currentTime - want) > .5 && !v.seeking) v.currentTime = want } else { if (!v.paused) v.pause(); if (Math.abs(v.currentTime - want) > .08 && !v.seeking) v.currentTime = want }
    }
  }
  frame(s: Shot, _local: number): Frame | undefined { const v = this.reels.get(s)?.v; return v && v.readyState > 1 && v.videoWidth ? { src: v, w: v.videoWidth, h: v.videoHeight } : this.stills.get(s.m) }
  close() { this.shut = true; for (const { v, url } of this.reels.values()) { v.pause(); v.removeAttribute('src'); URL.revokeObjectURL(url) } this.reels.clear(); this.stills.close() }
}
