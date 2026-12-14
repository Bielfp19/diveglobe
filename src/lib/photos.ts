/** Fotos libres tomadas cerca de un punto: Wikimedia Commons. */
import type { Site } from '../types'
import { norm } from './geo'
export interface Photo { src: string; w: number; h: number; title: string; by: string; lic: string; url: string }
const strip = (h = '') => (new DOMParser().parseFromString(h, 'text/html').body.textContent ?? '').replace(/\s+/g, ' ').trim()
const DEEP = /div(er|ing)|scuba|underwater|submar|bus(seig|se)|buce|plong|tauch|wreck|reef|coral|snorkel|fish|shark|turtle|gorgon|octopus|nudibranch|fondo|fons|epinephelus|muraena|panoramio.*(sub|div)/i
const NOPE = /\b(map|mapa|plan|logo|coat|escut|escudo|flag|bandera|diagram|locator|svg|chart|stamp|church|esgl[eé]sia|iglesia|hotel|street|carrer|calle|station|school|portrait|signature)\b/i
const cache = new Map<string, Photo[]>()
export async function photosNear(s: Site, signal: AbortSignal): Promise<Photo[]> {
  const hit = cache.get(s.id); if (hit) return hit
  const ask = async (radius: number) => {
    const p = new URLSearchParams({ action: 'query', generator: 'geosearch', ggscoord: `${s.lat}|${s.lon}`, ggsradius: String(radius), ggsnamespace: '6', ggslimit: '50', prop: 'imageinfo', iiprop: 'url|extmetadata|mime|size', iiurlwidth: '1280', iiextmetadatafilter: 'Artist|LicenseShortName|ImageDescription', format: 'json', formatversion: '2', origin: '*' })
    const r = await fetch(`https://commons.wikimedia.org/w/api.php?${p}`, { signal }); if (!r.ok) throw new Error('commons')
    return ((await r.json()).query?.pages ?? []) as any[]
  }
  let pages = await ask(1500); if (pages.length < 6) pages = await ask(6000)
  const own = norm(s.name), list = pages.flatMap(p => {
    const i = p.imageinfo?.[0], m = i?.extmetadata ?? {}, title = p.title.replace(/^File:|\.\w+$/g, ''), all = `${title} ${strip(m.ImageDescription?.value)}`
    if (!i || !/jpe?g|webp/.test(i.mime) || i.width < 900 || NOPE.test(title)) return []
    const rank = (DEEP.test(all) ? 0 : 10) + (own.length > 3 && norm(all).includes(own) ? -5 : 0) + p.index / 100
    return [{ rank, photo: { src: i.thumburl ?? i.url, w: i.width, h: i.height, title, by: strip(m.Artist?.value).slice(0, 80) || 'Wikimedia Commons', lic: m.LicenseShortName?.value ?? '', url: i.descriptionurl } }]
  }).sort((a, b) => a.rank - b.rank).slice(0, 14).map(x => x.photo)
  cache.set(s.id, list); return list
}
