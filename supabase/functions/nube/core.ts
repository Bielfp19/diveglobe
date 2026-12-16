/* Fotos y vídeos compartidos por enlace (Google Fotos y GoPro). Ninguno de los dos deja leer desde otra web: esto hace de puente.
   Solo usa `fetch`, `Request` y `Response`, así sirve igual en Supabase (Deno) y en el servidor de juguete (Node). */

export type From = 'gphotos' | 'gopro'
/** Un elemento del enlace. `taken`: hora local de la cámara, sin zona. `pic`: imagen para ver (puede no dejar leer sus píxeles).
 *  `file` y `bytes`: nombre y tamaño del archivo de la cámara (solo GoPro), para reconocerlo si ya se subió desde el aparato. */
export interface Item { id: string; kind: 'photo' | 'video'; taken?: string; w?: number; h?: number; dur?: number; pic: string; file?: string; bytes?: number }
export interface Shared { from: From; share: string; title: string; items: Item[] }

const UA = 'Mozilla/5.0 (compatible; DiveGlobe)', GOPRO = 'https://api.gopro.com', MEDIA = 'application/vnd.gopro.jk.media+json; version=2.0.0'
const MAX = 2000

/** Qué enlace es, ya limpio. Cualquier otra cosa: null. */
export function shareOf(raw: string): { from: From; url: string; id?: string } | null {
  let u: URL; try { u = new URL(raw.trim()) } catch { return null }
  if (u.protocol !== 'https:') return null
  if (u.hostname === 'photos.app.goo.gl' && /^\/[\w-]{6,60}$/.test(u.pathname)) return { from: 'gphotos', url: `https://photos.app.goo.gl${u.pathname}` }
  if (u.hostname === 'photos.google.com' && /^\/share\/[\w-]{10,200}$/.test(u.pathname) && /^[\w-]{0,200}$/.test(u.searchParams.get('key') ?? '')) return { from: 'gphotos', url: `https://photos.google.com${u.pathname}${u.searchParams.get('key') ? `?key=${u.searchParams.get('key')}` : ''}` }
  const g = /^\/(?:[a-z]{2}\/[a-z]{2}\/)?v\/([0-9a-f-]{20,40})\/?$/i.exec(u.pathname)
  if (/^(www\.)?gopro\.com$/.test(u.hostname) && g) return { from: 'gopro', url: `https://gopro.com/v/${g[1]}`, id: g[1] }
  return null
}

const iso = (ms: number) => { const d = new Date(ms); return Number.isNaN(d.getTime()) ? undefined : d.toISOString().slice(0, 19) }
const num = (x: unknown) => typeof x === 'number' && Number.isFinite(x) && x > 0 ? x : undefined

/** Lee la página de un álbum compartido de Google Fotos. Cada elemento: [id, [url, w, h], hora_ms, _, zona_ms, …, {"76647426": [dur_ms]}]. */
export function parseAlbum(html: string): { title: string; items: Item[] } {
  const at = html.indexOf("AF_initDataCallback({key: 'ds:1'"), from = html.indexOf('data:', at), to = html.indexOf(', sideChannel:', from)
  if (at < 0 || from < 0 || to < 0) throw new Error('album')
  const d = JSON.parse(html.slice(from + 5, to)), list: unknown[] = Array.isArray(d?.[1]) ? d[1] : [], items: Item[] = []
  for (const x of list.slice(0, MAX)) {
    if (!Array.isArray(x) || typeof x[0] !== 'string' || !Array.isArray(x[1]) || typeof x[1][0] !== 'string' || !x[1][0].startsWith('https://lh3.googleusercontent.com/')) continue
    const extra = x.find((y): y is Record<string, unknown> => !!y && typeof y === 'object' && !Array.isArray(y)), video = extra && Array.isArray(extra['76647426']) ? extra['76647426'] as unknown[] : null
    const ms = num(x[2]), tz = typeof x[4] === 'number' ? x[4] : 0
    items.push({ id: x[0].slice(0, 120), kind: video ? 'video' : 'photo', taken: ms ? iso(ms + tz) : undefined, w: num(x[1][1]), h: num(x[1][2]), dur: video ? num(video[0]) && (video[0] as number) / 1000 : undefined, pic: x[1][0] })
  }
  const title = /<meta property="og:title" content="([^"]*)"/.exec(html)?.[1] ?? ''
  return { title: title.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').slice(0, 200), items }
}

/** «+02:00» → minutos. */
const zone = (z: unknown) => { const m = typeof z === 'string' ? /^([+-])(\d\d):?(\d\d)$/.exec(z) : null; return m ? (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +m[3]) : 0 }
/** Un elemento de una colección de GoPro. La hora viene en UTC y la zona aparte. */
export function goproItem(x: any): Item | null {
  if (!x || typeof x.id !== 'string' || !/^[\w-]{6,60}$/.test(x.id) || typeof x.token !== 'string' || !/^[\w.-]{20,2000}$/.test(x.token)) return null
  // los montajes de la app de GoPro (MultiClipEdit) no son un archivo de la cámara: un .json con la hora mal
  if (/edit/i.test(String(x.type)) || /^json$/i.test(String(x.file_extension ?? ''))) return null
  // la duración llega como texto y siempre en milésimas (un vídeo de 13 s: «13480»)
  const t = Date.parse(x.captured_at ?? ''), len = num(Number(x.source_duration)), video = /video|timelapse|looped/i.test(String(x.type)) && len !== undefined
  const file = typeof x.filename === 'string' && /^[\w.-]{1,80}$/.test(x.filename) ? x.filename : undefined, bytes = num(Number(x.file_size))
  return { id: x.id, kind: video ? 'video' : 'photo', taken: Number.isNaN(t) ? undefined : iso(t + zone(x.captured_at_timezone) * 6e4), w: num(x.width), h: num(x.height), dur: video ? len! / 1000 : undefined, pic: `https://images-01.gopro.com/resize/1280w/${x.token}`, ...(file && { file }), ...(bytes && { bytes }) }
}

const ask = async (f: typeof fetch, url: string, init: RequestInit = {}) => { const r = await f(url, { ...init, headers: { 'user-agent': UA, ...init.headers as Record<string, string> } }); if (!r.ok) throw Object.assign(new Error(`${new URL(url).hostname} ${r.status}`), { status: r.status }); return r }

export async function list(raw: string, f: typeof fetch = fetch): Promise<Shared> {
  const s = shareOf(raw); if (!s) throw Object.assign(new Error('link'), { status: 400 })
  if (s.from === 'gphotos') { const r = await ask(f, s.url, { redirect: 'follow' }), a = parseAlbum(await r.text()); return { from: s.from, share: s.url, ...a } }
  const fields = 'id,type,captured_at,captured_at_timezone,width,height,source_duration,token,file_extension,filename,file_size'
  const head = await (await ask(f, `${GOPRO}/collections/${s.id}?fields=title,media_count`, { headers: { accept: 'application/vnd.gopro.jk.collections+json; version=2.0.0' } })).json() as { title?: string }
  const items: Item[] = []
  for (let p = 1; p <= 20 && items.length < MAX; p++) {
    const j = await (await ask(f, `${GOPRO}/collections/${s.id}/media?fields=${fields}&per_page=100&page=${p}`, { headers: { accept: MEDIA } })).json() as any
    for (const x of j?._embedded?.media ?? []) { const i = goproItem(x); if (i) items.push(i) }
    if (p >= (j?._pages?.total_pages ?? 1)) break
  }
  return { from: 'gopro', share: s.url, title: String(head?.title ?? '').slice(0, 200), items }
}

/** Direcciones al día de un archivo de GoPro (caducan en unas horas): el original y las versiones más pequeñas.
 *  `codec`: 'h264', 'hevc' o '' (fotos). Muchos navegadores no leen HEVC: la web elige según lo que sepa hacer. */
export interface Fresh { url: string; w: number; h: number; label: string; codec: string }
export async function fresh(raw: string, item: string, f: typeof fetch = fetch): Promise<Fresh[]> {
  const s = shareOf(raw); if (s?.from !== 'gopro' || !/^[\w-]{6,60}$/.test(item)) throw Object.assign(new Error('link'), { status: 400 })
  // solo se da si el archivo está de verdad en esa colección compartida
  let ok = false
  for (let p = 1; p <= 20 && !ok; p++) {
    const j = await (await ask(f, `${GOPRO}/collections/${s.id}/media?fields=id&per_page=100&page=${p}`, { headers: { accept: MEDIA } })).json() as any
    ok = (j?._embedded?.media ?? []).some((x: any) => x?.id === item); if (p >= (j?._pages?.total_pages ?? 1)) break
  }
  if (!ok) throw Object.assign(new Error('item'), { status: 404 })
  const d = await (await ask(f, `${GOPRO}/media/${item}/download`, { headers: { accept: MEDIA } })).json() as any
  return [...(d?._embedded?.variations ?? []), ...(d?._embedded?.files ?? []).map((x: any) => ({ ...x, label: 'file' }))]
    .filter((x: any) => typeof x?.url === 'string' && x.url.startsWith('https://') && x.available !== false && !/gpr|raw|zip/i.test(String(x.type)))
    .map((x: any) => ({ url: x.url, w: num(x.width) ?? 0, h: num(x.height) ?? 0, label: String(x.label ?? ''), codec: /^(h264|hevc)$/i.test(String(x.video_codec)) ? String(x.video_codec).toLowerCase() : '' })).sort((a, b) => a.h - b.h)
}

/** Hacia dónde se dejan pasar bytes: solo lo que sirven Google Fotos y las miniaturas de GoPro. */
export const allowed = (url: string) => { try { const u = new URL(url); return u.protocol === 'https:' && (u.hostname === 'lh3.googleusercontent.com' || u.hostname === 'video-downloads.googleusercontent.com' || /^[\w-]+\.googlevideo\.com$/.test(u.hostname) || u.hostname === 'images-01.gopro.com') } catch { return false } }
/** Pasa una foto o un trozo de vídeo, con `Range`. Las redirecciones se siguen a mano para comprobar cada salto. */
export async function pass(url: string, range: string | null, f: typeof fetch = fetch): Promise<Response> {
  let at = url
  for (let hop = 0; hop < 5; hop++) {
    if (!allowed(at)) return new Response('no', { status: 403 })
    const r = await f(at, { redirect: 'manual', headers: { 'user-agent': UA, ...(range && /^bytes=\d*-\d*$/.test(range) ? { range } : {}) } })
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { at = new URL(r.headers.get('location')!, at).href; continue }
    const h = new Headers(); for (const k of ['content-type', 'content-length', 'content-range', 'accept-ranges', 'last-modified', 'etag']) { const v = r.headers.get(k); if (v) h.set(k, v) }
    // solo fotos y vídeos de verdad: un SVG puede llevar código dentro
    if (r.ok && !/^(image\/(jpeg|png|webp|gif|heic|heif|avif)|video\/[\w.+-]+)(;|$)/i.test(h.get('content-type') ?? '')) return new Response('no', { status: 415 })
    h.set('cache-control', 'private, max-age=3600'); h.set('x-content-type-options', 'nosniff'); return new Response(r.body, { status: r.status, headers: h })
  }
  return new Response('no', { status: 508 })
}

export const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, range, content-type, x-client-info', 'access-control-allow-methods': 'GET, OPTIONS', 'access-control-expose-headers': 'content-length, content-range, accept-ranges' }
/** La puerta: `?do=list&u=<enlace>`, `?do=fresh&u=<enlace>&i=<id>` y `?do=get&u=<url>`. Solo con sesión (cabecera o `?t=`). */
export async function handle(req: Request, signedIn: (token: string) => Promise<boolean>, f: typeof fetch = fetch): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
  const q = new URL(req.url).searchParams, token = (req.headers.get('authorization') ?? '').replace(/^Bearer /, '') || q.get('t') || ''
  const out = (r: Response) => { for (const [k, v] of Object.entries(CORS)) r.headers.set(k, v); return r }
  if (req.method !== 'GET') return out(new Response('no', { status: 405 }))
  if (!token || !await signedIn(token).catch(() => false)) return out(Response.json({ error: 'signed-out' }, { status: 401 }))
  try {
    const u = q.get('u') ?? '', what = q.get('do')
    if (what === 'list') return out(Response.json(await list(u, f)))
    if (what === 'fresh') return out(Response.json(await fresh(u, q.get('i') ?? '', f)))
    if (what === 'get') return out(await pass(u, req.headers.get('range'), f))
    return out(Response.json({ error: 'what' }, { status: 400 }))
  } catch (e: any) { return out(Response.json({ error: String(e?.message ?? e).slice(0, 200) }, { status: e?.status === 400 || e?.status === 404 ? e.status : 502 })) }
}
