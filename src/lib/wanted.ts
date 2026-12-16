// Peticiones de punto: quien no encuentra su punto lo apunta como propio, con una posición aproximada, y pide que se añada.
// Un trabajo diario (scripts/data/check_requests.py) contesta: ya lo teníamos, está en una fuente abierta, lo ha pedido más gente, o de momento es solo suyo.
import type { Dive, Site } from '../types'
import { cloudOn, rpc } from './cloud'

export type WantStatus = 'pending' | 'known' | 'found' | 'public' | 'alone'
/** Lo que contestó el trabajo diario: el punto bueno (uno de los nuestros o uno nuevo). */
export interface WantResult { id?: string; name?: string; lat?: number; lon?: number; src?: string; ref?: string; /** Solo suyo, pero se sabe el lugar que le da nombre: la zona se acerca hasta allí. */ near?: string }
export interface Wanted { siteId: string; name: string; status: WantStatus; result?: WantResult | null }
export type How = 'trip' | 'town' | 'country' | 'pin'

const SRC: Record<string, string> = { wikidata: 'wikidata', openstreetmap: 'openstreetmap', people: 'people' }
/** Los puntos públicos salidos de las peticiones (también sin cuenta). Sin nube o sin red, ninguno. */
export async function loadFound(): Promise<Site[]> {
  if (!cloudOn) return []
  try {
    const l = await rpc<[string, string, number, number, string, string, string | null][]>('sites_found')
    return (l ?? []).map(([id, name, lat, lon, cc, src, ref]) => ({ id, name, lat, lon, tier: 'dive', type: null, cc, depth: null, diff: 0, src: SRC[src] ?? 'people', alt: [], also: [], ...src === 'wikidata' && ref ? { wiki: ref } : {} }))
  } catch { return [] }
}

/** Manda la petición. Si no se puede (sin red), queda para la próxima sincronización. */
export async function askSite(s: Site, cc: string, how: How, later: (x: Ask) => Promise<void>) {
  const x: Ask = { site_id: s.id, name: s.name, cc, lat: +s.lat.toFixed(5), lon: +s.lon.toFixed(5), how }
  try { await rpc('site_request', x as unknown as Record<string, unknown>) } catch { await later(x) }
}
export interface Ask { site_id: string; name: string; cc: string; lat: number; lon: number; how: How }

/**
 * Qué hacer con las respuestas: las inmersiones del punto propio pasan al punto bueno (si ya está cargado) y el propio se quita.
 * Devuelve las inmersiones cambiadas y los puntos propios que sobran; lo que aún no se puede aplicar se deja para luego.
 */
export function settle(list: Wanted[], dives: Dive[], byId: Map<string, Site>, custom: Site[]): { dives: Dive[]; drop: string[]; moved: Site[] } {
  const out: Dive[] = [], drop: string[] = [], moved: Site[] = []
  for (const w of list) {
    // solo suyo, con la zona afinada: el punto aproximado se acerca (si nadie lo ha situado a mano)
    const mine = custom.find(c => c.id === w.siteId), r = w.result
    if (w.status === 'alone' && mine?.approx && r?.near && r.lat !== undefined && r.lon !== undefined && (mine.lat !== r.lat || mine.lon !== r.lon)) {
      const x = { ...mine, lat: r.lat, lon: r.lon }; moved.push(x)
      for (const d of dives) if (d.siteId === mine.id) out.push({ ...d, lat: x.lat, lon: x.lon })
      continue
    }
    if (!w.result?.id || !['known', 'found', 'public'].includes(w.status) || !custom.some(c => c.id === w.siteId)) continue
    const to = byId.get(w.result.id); if (!to || to.tier === 'custom') continue
    for (const d of dives) if (d.siteId === w.siteId) out.push({ ...d, siteId: to.id, lat: to.lat, lon: to.lon })
    drop.push(w.siteId)
  }
  return { dives: out, drop, moved }
}
