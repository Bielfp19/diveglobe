import type { Link, Media } from '../types'
import type { Fresh, Item, Shared } from '../../supabase/functions/nube/core'
import { CloudError, cloudBase, cloudKey, cloudOn, sessionToken } from './cloud'
import { getBlob } from './db'
import { fromUrl, photoMeta, videoMeta, type Meta } from './mediaMeta'

/* Fotos y vídeos que viven en un enlace de Google Fotos o de GoPro. Verlos no cuesta nada: van directos a <img> y <video>.
   Leer sus píxeles (reconocer, montar la peli) sí: Google no lo deja desde otra web y hay que pasar por nuestra función `nube`. */
export type { Item, Shared }
/** Solo con servidor: la función que lee los enlaces vive allí. */
export const linksOn = cloudOn
const NUBE = () => `${cloudBase}/functions/v1/nube`
async function token() { const t = await sessionToken(); if (!t) throw new CloudError('signed-out', 'signed-out'); return t }
async function call<T>(q: Record<string, string>): Promise<T> {
  const r = await fetch(`${NUBE()}?${new URLSearchParams(q)}`, { headers: { authorization: `Bearer ${await token()}`, apikey: cloudKey } }).catch(() => { throw new CloudError('offline', 'offline') })
  if (!r.ok) throw new CloudError(r.status === 401 ? 'signed-out' : r.status === 400 ? 'link' : String(r.status), (await r.json().catch(() => ({})))?.error ?? 'nube'); return r.json()
}
/** Lee un enlace compartido: qué hay dentro, de cuándo y si es foto o vídeo. */
export const readShare = (u: string) => call<Shared>({ do: 'list', u })
const via = async (u: string) => `${NUBE()}?${new URLSearchParams({ do: 'get', u, t: await token() })}`

const fresh = new Map<string, { at: number; list: Promise<Fresh[]> }>()
/** Las direcciones de GoPro caducan en un par de horas: se piden al usarlas y se guardan una hora. */
function goproFiles(l: Link) { const k = l.share + l.item, o = fresh.get(k); if (o && Date.now() - o.at < 36e5) return o.list; const list = call<Fresh[]>({ do: 'fresh', u: l.share, i: l.item }); list.catch(() => fresh.delete(k)); fresh.set(k, { at: Date.now(), list }); return list }
const fit = (l: Fresh[], h: number) => l.find(x => x.h >= h) ?? l.at(-1)

/** Para enseñar: una dirección que funciona en <img> o <video>, sin leer píxeles. */
export async function viewUrl(m: Media): Promise<string | undefined> {
  const l = m.link; if (!l) return undefined
  if (l.from === 'gphotos') return l.pic + (m.kind === 'video' ? '=m22' : '=w2048-h2048')
  return fit(await goproFiles(l), m.kind === 'video' ? 720 : 1600)?.url
}
/** Para mirar los píxeles. `low`: basta con poco (reconocer, medir); si no, buena calidad (la peli). */
export async function pixelUrl(m: Media, low = false): Promise<string | undefined> {
  const l = m.link; if (!l) return undefined
  if (l.from === 'gphotos') return via(l.pic + (m.kind === 'video' ? low ? '=m18' : '=m22' : low ? '=w1600-h1600' : '=w2560-h2560'))
  return fit(await goproFiles(l), m.kind === 'video' ? low ? 360 : 720 : 1600)?.url // el CDN de GoPro sí deja leer
}
/** ¿Hay de dónde sacar el original? */
export const hasOriginal = (m: Media) => m.full || !!m.link
/** El original: el archivo guardado aquí o, si no, la dirección en la nube. */
export async function original(m: Media, low = false): Promise<Blob | string | undefined> {
  if (m.full) { const b = await getBlob(m.id).catch(() => undefined); if (b) return b }
  return pixelUrl(m, low).catch(() => undefined)
}
/** Una foto entera como Blob, venga de donde venga. */
export async function photoBlob(m: Media, low = false): Promise<Blob | undefined> {
  const o = await original(m, low); if (typeof o !== 'string') return o
  const r = await fetch(o).catch(() => null); return r?.ok ? r.blob() : undefined
}
/** Un vídeo abierto con mediabunny: del archivo o leyendo por trozos de la nube. */
export async function videoInput(m: Media, low = false) {
  const src = await original(m, low); if (!src) return null
  const { ALL_FORMATS, BlobSource, Input, UrlSource } = await import('mediabunny')
  return new Input({ formats: ALL_FORMATS, source: typeof src === 'string' ? new UrlSource(src, { getRetryDelay: n => n < 3 ? 800 * (n + 1) : null }) : new BlobSource(src) })
}
/** Cuándo y dónde se hizo un elemento de un enlace. La hora viene con la lista; el lugar, de GoPro, del original:
 *  la telemetría del vídeo o el EXIF de la foto, leídos a trozos. Google no comparte la ubicación en los álbumes. */
export async function linkMeta(s: Shared, it: Item): Promise<Meta> {
  const base: Meta = { taken: it.taken }; if (s.from !== 'gopro') return base
  try {
    const l = await call<Fresh[]>({ do: 'fresh', u: s.share, i: it.id }), src = l.find(x => x.label === 'source') ?? l.find(x => x.label === 'file') ?? l.at(-1); if (!src) return base
    fresh.set(s.share + it.id, { at: Date.now(), list: Promise.resolve(l) })
    const m = it.kind === 'video' ? await videoMeta(fromUrl(src.url)) : await photoMeta(new Blob([await fromUrl(src.url).get(0, 196608)]))
    return m.lat !== undefined ? { ...base, lat: m.lat, lon: m.lon } : base
  } catch { return base }
}
/** La miniatura de un elemento de un enlace, ya bajada para guardarla con la ficha. */
export async function linkThumb(from: Link['from'], it: Item): Promise<Blob | undefined> {
  const u = from === 'gphotos' ? it.pic + '=w720-h720' : it.pic.replace('/1280w/', '/640w/')
  const r = await fetch(await via(u)).catch(() => null); return r?.ok ? r.blob() : undefined
}
/** Para ver en la revisión antes de guardar: pequeña y directa. */
export const linkPreview = (from: Link['from'], it: Item) => from === 'gphotos' ? it.pic + '=w240-h240-c' : it.pic.replace('/1280w/', '/640w/') // GoPro solo sirve 640 y 1280
/** Ficha de un elemento de un enlace: su miniatura se guarda aquí; el original se queda en la nube. */
export async function storeLink(s: Shared, it: Item, taken: string | undefined, at: { siteId?: string; diveId?: string }): Promise<Media> {
  const thumb = await linkThumb(s.from, it).catch(() => undefined)
  return { id: crypto.randomUUID(), kind: it.kind, name: (s.title || (s.from === 'gopro' ? 'GoPro' : 'Google Fotos')).slice(0, 200), size: 0, thumb, full: false, taken, ...at, link: { from: s.from, share: s.share, item: it.id, pic: it.pic, ...(it.dur ? { dur: it.dur } : {}) } }
}
