// Leer el texto de una grabación de pantalla o de unas capturas, en el propio aparato (Tesseract, Apache 2.0).
// Nada sale del aparato: el motor y el idioma se sirven desde esta misma web y se bajan solo la primera vez que se usa.
import type { Word } from './screenlog'
import workerUrl from 'tesseract.js/dist/worker.min.js?url'
import simdCore from 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js?url'
import plainCore from 'tesseract.js-core/tesseract-core-lstm.wasm.js?url'

const abs = (u: string) => new URL(u, location.href).href
// un módulo mínimo con una instrucción SIMD: si el navegador lo acepta, el motor rápido
const SIMD = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])
const simd = () => { try { return WebAssembly.validate(SIMD) } catch { return false } }

/** Un fotograma (o una captura) en un lienzo, a un ancho cómodo para leer. */
function canvasOf(src: CanvasImageSource, w: number, h: number) {
  const k = Math.min(2, Math.max(1, 1100 / w)), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k)
  c.getContext('2d')!.drawImage(src, 0, 0, c.width, c.height); return c
}
/** Una huella pequeña en grises, para no leer dos veces la misma pantalla. */
function print(c: HTMLCanvasElement) {
  const s = document.createElement('canvas'); s.width = 24; s.height = 48; const x = s.getContext('2d', { willReadFrequently: true })!; x.drawImage(c, 0, 0, 24, 48)
  const d = x.getImageData(0, 0, 24, 48).data, out = new Uint8Array(24 * 48); for (let i = 0; i < out.length; i++) out[i] = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3; return out
}
const apart = (a: Uint8Array, b: Uint8Array) => { let t = 0; for (let i = 0; i < a.length; i++) t += Math.abs(a[i] - b[i]); return t / a.length }

/** Espera un aviso del vídeo; si no llega a tiempo o el vídeo falla, error «video» (nunca se queda colgado). */
const until = (v: HTMLVideoElement, ev: string, ms: number) => new Promise<void>((ok, ko) => {
  const done = (f: () => void) => { clearTimeout(t); v.removeEventListener(ev, yes); v.removeEventListener('error', no); f() }
  const yes = () => done(ok), no = () => done(() => ko(new Error('video'))), t = setTimeout(no, ms)
  v.addEventListener(ev, yes); v.addEventListener('error', no)
})

/** Los fotogramas distintos de un vídeo, uno por segundo como mucho. */
async function* framesOf(file: File, signal: AbortSignal): AsyncGenerator<HTMLCanvasElement> {
  const v = document.createElement('video'), url = URL.createObjectURL(file)
  // Safari del iPhone no carga ni pinta un vídeo fuera de la página ni sin arrancarlo: va en la página, invisible, y arranca mudo
  v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto'
  v.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none'
  document.body.append(v)
  try {
    const meta = until(v, 'loadedmetadata', 20000); v.src = url; v.load(); await meta
    if (v.readyState < 2) {
      const data = until(v, 'loadeddata', 15000)
      try { await v.play() } catch { /* sin permiso para reproducir: a veces carga igual */ }
      await data
    }
    v.pause()
    if (!isFinite(v.duration) || !v.videoWidth) throw new Error('video')
    const step = v.duration > 240 ? v.duration / 240 : 1
    let last: Uint8Array | null = null
    for (let t = 0.2; t < v.duration && !signal.aborted; t += step) {
      const seek = until(v, 'seeked', 15000); v.currentTime = t; await seek
      const c = canvasOf(v, v.videoWidth, v.videoHeight), p = print(c)
      if (!last || apart(p, last) > 4) { last = p; yield c }
    }
  } finally { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); URL.revokeObjectURL(url) }
}
async function* screensOf(files: File[], signal: AbortSignal) {
  for (const f of files) {
    if (signal.aborted) return
    if (f.type.startsWith('video/') || /\.(mp4|mov|m4v|webm)$/i.test(f.name)) yield* framesOf(f, signal)
    else { const b = await createImageBitmap(f); yield canvasOf(b, b.width, b.height); b.close() }
  }
}

/**
 * Las palabras de cada pantalla distinta. `step(hechas, vistas)` va contando; el total no se sabe hasta el final,
 * porque las pantallas repetidas se saltan.
 */
export async function readScreens(files: File[], step: (done: number, seen: number) => void, signal: AbortSignal): Promise<Word[][]> {
  const { createWorker } = await import('tesseract.js')
  const opts = { workerPath: abs(workerUrl), corePath: abs(simd() ? simdCore : plainCore), langPath: abs(import.meta.env.BASE_URL + 'ocr'), gzip: true }
  const n = Math.min(2, Math.max(1, (navigator.hardwareConcurrency ?? 2) - 1)), workers = await Promise.all(Array.from({ length: n }, () => createWorker('spa', 1, opts)))
  const out: Word[][] = [], jobs: Promise<void>[] = [], free = [...workers]; let done = 0, seen = 0
  const run = async (c: HTMLCanvasElement, i: number) => {
    while (!free.length) await Promise.race(jobs)
    const w = free.pop()!
    try {
      const { data } = await w.recognize(c, {}, { blocks: true })
      out[i] = (data.blocks ?? []).flatMap(b => b.paragraphs.flatMap(p => p.lines.flatMap(l => l.words.map(x => ({ text: x.text, x0: x.bbox.x0, y0: x.bbox.y0, x1: x.bbox.x1, y1: x.bbox.y1 })))))
    } finally { free.push(w); step(++done, seen) }
  }
  try {
    for await (const c of screensOf(files, signal)) {
      if (signal.aborted) break
      const i = seen++; step(done, seen)
      while (!free.length) await Promise.race(jobs)
      const j = run(c, i); jobs.push(j); j.finally(() => jobs.splice(jobs.indexOf(j), 1))
    }
    await Promise.all(jobs)
  } finally { await Promise.all(workers.map(w => w.terminate())) }
  return out.filter(Boolean)
}
