import type { Answer, Ask } from './eye.worker'
import type { Ring, Verdict } from './naming'
import wasm from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url'

/* El ojo: un modelo que reconoce animales y trabaja en el propio aparato. Se baja una vez y se queda guardado. */
const M = __EYE__, WASM = 28.7e6, base = `${import.meta.env.BASE_URL}ia/`, cache = `ull-${M?.v}`
/** Sin los archivos del modelo (scripts/ia/build.py), la web no enseña nada de esto. */
export const eyeOn = !!M && typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined'
export const eyeWeight = M ? M.files.reduce((a, f) => a + f[1], WASM) : 0
/** ¿Ya está bajado entero? */
export async function eyeHere() { try { const c = await caches.open(cache), have = new Set((await c.keys()).map(r => new URL(r.url).pathname)); return M!.files.every(([f]) => have.has(base + f)) } catch { return false } }

let w: Worker | null = null, ready: Promise<'gpu' | 'cpu'> | null = null, n = 0
const wait = new Map<number, { ok(v: any): void; ko(e: Error): void; step?(n: number): void }>()
const ask = <T,>(a: Record<string, unknown>, move: Transferable[] = [], step?: (n: number) => void) => new Promise<T>((ok, ko) => { const id = ++n; wait.set(id, { ok, ko, step }); w!.postMessage({ ...a, id } as Ask, move) })
/** Lo despierta; la primera vez, además, lo baja. `step` va de 0 a 1. */
export function wake(step?: (k: number) => void, cpu = false): Promise<'gpu' | 'cpu'> {
  if (ready) return ready; let late = 0, stuck = false
  w = new Worker(new URL('./eye.worker.ts', import.meta.url), { type: 'module' })
  w.onmessage = ({ data: d }: MessageEvent<Answer>) => { const p = wait.get(d.id); if (!p) return; if ('got' in d) return p.step?.(d.got!); wait.delete(d.id); if ('error' in d) p.ko(new Error(d.error)); else p.ok((d as { done: unknown }).done) }
  w.onerror = e => { for (const p of wait.values()) p.ko(new Error(e.message || 'worker')); sleep() }
  void navigator.storage?.persist?.(); void caches.keys().then(l => l.forEach(k => k.startsWith('ull-') && k !== cache && void caches.delete(k))).catch(() => {})
  const p = ask<'gpu' | 'cpu'>({ open: { files: M!.files, base: new URL(base, location.href).href, cache, wasm: new URL(wasm, location.href).href, cpu } }, [], g => { step?.(Math.min(1, g / eyeWeight)); clearTimeout(late); if (!cpu && g >= eyeWeight) late = window.setTimeout(() => { stuck = true; sleep() }, 60000) })
  // hay gráficas que se quedan colgadas al arrancar: pasado un minuto, se sigue sin ella
  return ready = p.then(h => { clearTimeout(late); return h }, e => { clearTimeout(late); if (stuck) { stuck = false; return wake(step, true) } sleep(); throw e })
}
/** Suelta la memoria. Para volver a mirar hay que despertarlo, pero ya no hay que bajarlo. */
export function sleep() { w?.terminate(); w = null; ready = null; for (const p of wait.values()) p.ko(new DOMException('sleep', 'AbortError')); wait.clear() }
/** Qué animal sale. `ring`: lo rodeado con el dedo; `null`, la imagen entera. La imagen se entrega y no se puede volver a usar. */
export const name = (see: ImageBitmap, ring: Ring | null, near: ReadonlyMap<number, number>) => ask<Verdict>({ see, ring, near: [...near] }, [see])
