import * as ort from 'onnxruntime-web/webgpu'
import { openBook, rank, SIDE, square, type Book, type Ring, type Verdict } from './naming'

/* Mira las fotos en otro hilo, para que la pantalla no se pare. Nada sale de aquí: la foto entra, los nombres salen. */
export type Ask = { id: number; open: { files: [string, number][]; base: string; cache: string; wasm: string; cpu: boolean } } | { id: number; see: ImageBitmap; ring: Ring | null; near: [number, number][] }
export type Answer = { id: number; got?: number } | { id: number; done: Verdict | 'gpu' | 'cpu' } | { id: number; error: string }
const post = (a: Answer) => postMessage(a), MEAN = [.48145466, .4578275, .40821073], STD = [.26862954, .26130258, .27577711]
let eye: ort.InferenceSession, book: Book

/** Baja un archivo, o lo saca de lo ya bajado. Si se corta, lo que esté completo no se repite. */
async function take(url: string, cache: Cache | null, step: (n: number) => void): Promise<Uint8Array<ArrayBuffer>> {
  const old = await cache?.match(url); if (old) { const b = new Uint8Array(await old.arrayBuffer()); step(b.length); return b }
  for (let turn = 0; ; turn++) {
    let n = 0
    try {
      const r = await fetch(url); if (!r.ok || !r.body) throw new Error(`${r.status}`); const bits: Uint8Array[] = []
      for (const rd = r.body.getReader(); ;) { const { done, value } = await rd.read(); if (done) break; bits.push(value); n += value.length; step(value.length) }
      const b = new Uint8Array(n); let at = 0; for (const x of bits) { b.set(x, at); at += x.length }
      await cache?.put(url, new Response(b, { headers: { 'content-type': 'application/octet-stream' } })).catch(() => {}); return b
    } catch (e) { step(-n); if (turn > 2) throw e; await new Promise(f => setTimeout(f, 800 * 2 ** turn)) }
  }
}
async function open(id: number, o: Extract<Ask, { open: unknown }>['open']) {
  const cache = await caches.open(o.cache).catch(() => null), got = new Map<string, Uint8Array<ArrayBuffer>>(); let n = 0, told = 0
  const step = (k: number) => { n += k; const now = Date.now(); if (now - told > 120) { told = now; post({ id, got: n }) } }, todo = [['', o.wasm], ...o.files.map(([f]) => [f, o.base + f])]
  await Promise.all([0, 1, 2].map(async () => { for (let x; (x = todo.shift());) got.set(x[0], await take(x[1], cache, step)) })); post({ id, got: n })
  ort.env.wasm.wasmBinary = got.get('')!; ort.env.wasm.numThreads = 1; ort.env.logLevel = 'error'; book = openBook(got.get('species.bin')!.buffer)
  const start = (ep: 'webgpu' | 'wasm') => ort.InferenceSession.create(got.get('model.onnx')!, { executionProviders: [ep], externalData: o.files.filter(([f]) => f[0] === 'w').map(([f]) => ({ path: f, data: got.get(f)! })) })
  let how: 'gpu' | 'cpu' = 'cpu'; const gpu = !o.cpu && await (navigator as any).gpu?.requestAdapter().catch(() => null)
  if (gpu) try { eye = await start('webgpu'); await eye.run({ image: new ort.Tensor('float32', new Float32Array(3 * SIDE * SIDE), [1, 3, SIDE, SIDE]) }); how = 'gpu' } catch (e) { console.warn('webgpu', e) }
  if (how === 'cpu') eye = await start('wasm'); return how
}
/** Reduce a la mitad cada vez: de un salto, el detalle fino se vuelve ruido. */
function shrink(src: ImageBitmap, [x, y, w, h]: number[]) {
  let c: OffscreenCanvas | ImageBitmap = src, box = [x, y, w, h]
  for (;;) { const a = Math.max(SIDE, Math.ceil(box[2] / 2)), b = Math.max(SIDE, Math.ceil(box[3] / 2)), n = new OffscreenCanvas(a, b), g = n.getContext('2d', { willReadFrequently: a === SIDE && b === SIDE })!; g.imageSmoothingQuality = 'high'; g.drawImage(c, box[0], box[1], box[2], box[3], 0, 0, a, b); if (a === SIDE && b === SIDE) return g.getImageData(0, 0, SIDE, SIDE).data; c = n; box = [0, 0, a, b] }
}
async function see(b: ImageBitmap, ring: Ring | null, near: [number, number][]) {
  const q = ring && square(b.width, b.height, ring), px = shrink(b, q ? [q[0], q[1], q[2], q[2]] : [0, 0, b.width, b.height]), n = SIDE * SIDE, x = new Float32Array(3 * n); b.close()
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) x[c * n + i] = (px[i * 4 + c] / 255 - MEAN[c]) / STD[c]
  const out = (await eye.run({ image: new ort.Tensor('float32', x, [1, 3, SIDE, SIDE]) })).output; try { return rank(await out.getData() as Float32Array, book, new Map(near)) } finally { out.dispose() }
}
let line: Promise<unknown> = Promise.resolve()
onmessage = ({ data: d }: MessageEvent<Ask>) => { line = line.then(async () => { try { post({ id: d.id, done: 'open' in d ? await open(d.id, d.open) : await see(d.see, d.ring, d.near) }) } catch (e) { post({ id: d.id, error: String((e as Error)?.message ?? e) }) } }) }
