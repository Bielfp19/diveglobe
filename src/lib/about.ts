import type { Lang } from '../i18n'
import type { Species } from './data'
import { TIPS, type Tip } from './tips'

/** El dorso del cromo: la ficha de FishBase o SeaLifeBase (CC BY-NC) y la descripción de la Wikipedia (CC BY-SA). */
export interface Facts { len?: number; lt?: string; kg?: number; depth?: [number, number]; age?: number; water?: string; zone?: 'bottom' | 'reef' | 'open' | 'deep'; risk?: 'poison' | 'venom' | 'bite'; iucn?: string; db?: 'fb' | 'slb'; id?: number }
export interface Wiki { title: string; text: string; url: string; lang: Lang }

const shards = new Map<number, Promise<Record<string, Facts>>>()
/** La ficha de una especie, o null si FishBase no la tiene. Se pide un trozo de 64 la primera vez y queda en memoria. */
export async function factsOf(sp: Species): Promise<Facts | null> {
  if (!sp.id) return null; const k = sp.id % 64
  let p = shards.get(k); if (!p) { p = fetch(`${import.meta.env.BASE_URL}data/facts/${k}.json`).then(r => r.ok ? r.json() : {}).catch(() => { shards.delete(k); return {} }); shards.set(k, p) }
  return (await p)[sp.id] ?? null
}

/** Centímetros a texto: «23 cm», «1,8 m». */
export const size = (cm: number, lang: Lang) => cm >= 100 ? `${(cm / 100).toLocaleString(lang, { maximumFractionDigits: 1 })} m` : `${cm.toLocaleString(lang, { maximumFractionDigits: 1 })} cm`
export const weight = (kg: number, lang: Lang) => kg >= 1000 ? `${(kg / 1000).toLocaleString(lang, { maximumFractionDigits: 1 })} t` : kg >= 1 ? `${kg.toLocaleString(lang, { maximumFractionDigits: 1 })} kg` : `${Math.round(kg * 1000).toLocaleString(lang)} g`

const WK = 'wk1:'
/** El resumen de la Wikipedia en tu idioma; si no hay artículo, en castellano y luego en inglés. Se guarda para verlo sin conexión. */
export async function wikiOf(sp: Species, lang: Lang, signal?: AbortSignal): Promise<Wiki | null> {
  const key = `${WK}${lang}:${sp.sci}`
  try { const v = localStorage.getItem(key); if (v) return JSON.parse(v) } catch { /* sin almacenamiento */ }
  for (const l of [...new Set<Lang>([lang, 'es', 'en'])]) {
    for (const title of [sp.sci, l === 'ca' ? sp.ca : l === 'es' ? sp.es : sp.en].filter((x): x is string => !!x)) {
      try {
        const r = await fetch(`https://${l}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}?redirect=true`, { signal })
        if (!r.ok) continue; const j = await r.json()
        if (j.type !== 'standard' || !j.extract) continue
        const out: Wiki = { title: j.title, text: j.extract, url: j.content_urls?.desktop?.page ?? `https://${l}.wikipedia.org/wiki/${encodeURIComponent(j.title)}`, lang: l }
        try { localStorage.setItem(key, JSON.stringify(out)) } catch { /* lleno: se volverá a pedir */ }
        return out
      } catch (e) { if ((e as Error).name === 'AbortError') throw e }
    }
  }
  return null
}

// las curiosidades de la casa que hablan de este animal: por grupo y por su nombre en inglés
const ABOUT: [RegExp, RegExp][] = [
  [/^turtle$/, /turtle/i], [/^seahorse$/, /seahorse/i], [/^octopus$/, /octopus/i], [/^(shark|ray)$/, /shark and ray/i], [/^slug$/, /nudibranch/i],
  [/^coral$/, /coral/i], [/^jelly$/, /jellyfish/i], [/parrotfish/i, /parrotfish/i], [/grouper/i, /groupers?/i], [/clownfish|anemonefish/i, /clownfish/i],
  [/moray/i, /moray/i], [/lionfish/i, /lionfish/i], [/sunfish|^Mola /i, /sunfish/i], [/whale shark|^Rhincodon /i, /whale shark/i], [/cuttlefish|^Sepia /i, /cuttlefish/i], [/^(Muraena|Gymnothorax) /, /moray/i], [/^(Pterois) /, /lionfish/i], [/^(Amphiprion) /, /clownfish/i], [/^(Epinephelus|Mycteroperca) /, /groupers?/i],
]
export function tipsAbout(sp: Species): Tip[] {
  const hit = ABOUT.filter(([who]) => who.test(sp.group) || who.test(sp.en ?? '') || who.test(sp.sci + ' ')).map(([, what]) => what)
  return TIPS.filter(x => hit.some(re => re.test(x[3]))).sort((a, b) => a[0].localeCompare(b[0])).slice(0, 3)
}
