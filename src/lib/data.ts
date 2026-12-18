import { groupCards } from './cardGroups'
import type { Site, Tier } from '../types'
import { alike, km, norm } from './geo'
import { zoneKm } from './zones'
import type { Lang } from '../i18n'
import { placeTowns, regionKeys, setTowns, type Towns } from './towns'

const url = (p: string) => `${import.meta.env.BASE_URL}data/${p}`
async function json<T>(p: string): Promise<T> { const r = await fetch(url(p)); if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.json() }

type Row = [string, string, number, number, number, number, string, number, number, number, { a?: string[]; w?: string; k?: string; n?: number; x?: 1; o?: number[] }?]
/** El último, si lo hay: el punto de la base al que pertenece (Diveboard lo tenía en otro sitio). */
type DbRow = [string, string, number, number, string, number, [string, number][], string?]
/** Identificadores que ya no existen y el punto que los sustituye: las inmersiones antiguas siguen encontrando su punto. */
export const aliases = new Map<string, string>()
const addAll = (sp: [string, number][], more: [string, number][]) => { const m = new Map(sp); for (const [n, c] of more) m.set(n, (m.get(n) ?? 0) + c); return [...m].sort((a, b) => b[1] - a[1]) }
/** Nombre sin artículos: «la Pota del Llop» y «Pota Del Llop» son el mismo sitio. */
const core = (n: string) => norm(n).replace(/\b(el|la|lo|les|els|los|las|l|the|de|del|dels|d|of|s)\b/g, '').replace(/\s+/g, ' ').trim() || norm(n)
/** Si el punto ya existe (mismo nombre a menos de 1,5 km) le añade lo registrado en Diveboard; si no, lo añade como punto propio de esa capa. */
export function attachDiveboard(out: Site[], rows: DbRow[]) {
  const grid = new Map<string, Site[]>(), key = (a: number, b: number) => `${a}_${b}`, cell = (x: number) => Math.floor(x * 20)
  for (const s of out) if (s.tier !== 'feature') { const k = key(cell(s.lat), cell(s.lon)), a = grid.get(k); if (a) a.push(s); else grid.set(k, [s]) }
  const byId = new Map(out.map(s => [s.id, s]))
  for (const [id, name, lat, lon, cc, days, sp, to] of rows) {
    const there = to ? byId.get(to) : undefined
    if (there) { there.sp = there.sp ? addAll(there.sp, sp) : sp; there.days = (there.days ?? 0) + days; if (!there.also.includes('diveboard')) there.also = [...there.also, 'diveboard']; aliases.set(id, there.id); continue }
    const n = core(name); let hit: Site | undefined
    for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) hit ??= grid.get(key(cell(lat) + a, cell(lon) + b))?.find(s => !s.sp && (core(s.name) === n || s.alt.some(x => core(x) === n)) && km(lat, lon, s.lat, s.lon) < 1.5)
    if (hit) { hit.sp = sp; hit.days = days; if (hit.src !== 'diveboard') hit.also = [...hit.also, 'diveboard'] }
    else out.push({ id, name, lat, lon, tier: 'diveboard', type: null, cc, depth: null, diff: 0, src: 'diveboard', alt: [], also: [], days, sp })
  }
}
interface File { sources: string[]; tiers: Tier[]; types: string[]; sites: Row[]; alias?: Record<string, string> }
const read = (d: File) => d.sites.map(([id, name, lat, lon, t, ty, cc, depth, diff, src, x]): Site => ({ id, name, lat, lon, tier: d.tiers[t], type: d.types[ty] ?? null, cc, depth: depth || null, diff, src: d.sources[src], alt: x?.a ?? [], web: x?.w, wiki: x?.k, surveys: x?.n, approx: !!x?.x, also: (x?.o ?? []).map(i => d.sources[i]) }))
export async function loadSites(): Promise<Site[]> {
  const [main, extra, towns] = await Promise.all([json<File>('sites.json'), json<File>('extra.json').catch(() => null), json<Towns>('towns.json').catch(() => null)]), out = [...read(main), ...extra ? read(extra) : []] // `extra`: ya sin repetidos, con licencias propias
  for (const d of [main, extra]) for (const [k, v] of Object.entries(d?.alias ?? {})) aliases.set(k, v)
  try { // capa independiente: licencia no comercial, sin mezclar con la base ODbL
    const b = await json<{ sites: DbRow[]; alias?: Record<string, string> }>('diveboard.json')
    attachDiveboard(out, b.sites); for (const [k, v] of Object.entries(b.alias ?? {})) aliases.set(k, v)
  } catch { /* la capa es opcional */ }
  if (towns) { setTowns(towns); placeTowns(out) }
  void loadZones().then(z => { zonesNow = z }).catch(() => {})
  return out
}

export interface Species { id: number; sci: string; group: string; ca?: string; es?: string; en?: string; photo?: string; by?: string; /** Rareza del cromo, de 0 (común) a 4 (legendario). */ r?: number
  /** Agua dulce, según FishBase o SeaLifeBase: 1 también vive en ella, 2 solo en ella, 3 nunca. Sin dato, no se sabe. */ w?: 1 | 2 | 3
  /** Vive fijo al fondo (coral, anémona, esponja, ascidia, bivalvo, gusano de tubo…): no sale en las misiones. */ f?: true }
let speciesP: Promise<Map<number, Species>> | undefined
export const loadSpecies = () => speciesP ??= json<Record<string, any[]>>('species.json').then(d => new Map(Object.entries(d).map(([id, s]) => [+id, { id: +id, sci: s[0], group: s[1], ca: s[2] || undefined, es: s[3] || undefined, en: s[4] || undefined, photo: s[5] ? s[5].replace('~', 'https://inaturalist-open-data.s3.amazonaws.com/photos/') : undefined, by: s[6] || undefined, r: s[7], w: s[8] || undefined, f: s[9] === 1 || undefined }]))).then(m => { groupCards([...m.values()]); return m }).catch(e => { speciesP = undefined; throw e })
/** Índice único de nombres (cualquier idioma y científico): son 18.000 especies, se construye una vez. */
let index: { all: Species[]; by: Map<string, Species> } | undefined
export const speciesIndex = () => loadSpecies().then(m => { if (!index) { const all = [...m.values()], by = new Map<string, Species>(); for (const s of all) for (const n of [s.en, s.es, s.ca, s.sci]) if (n) by.set(norm(n), s); index = { all, by } } return index })
export const knownIndex = () => index
/** Traduce lo apuntado en una inmersión (nombre científico o común, en cualquier idioma) a una especie conocida. */
export const findSpecies = (n: string): Species => index?.by.get(norm(n)) ?? { id: 0, sci: n, group: 'other' }
/** En el idioma de la persona; si no lo hay, en inglés (y solo si tampoco, en el otro). */
/** En catalán, si no lo hay, el castellano antes que el inglés: se entiende mejor. */
export const commonName = (s: Species, l: Lang) => s[l] ?? (l === 'ca' ? s.es ?? s.en : l === 'es' ? s.en ?? s.ca : s.es ?? s.ca)
let cellsP: Promise<{ cells: string[]; sp: Record<string, number[]> }> | undefined
export async function cellsWith(id: number) {
  const d = await (cellsP ??= json<any>('species-cells.json').catch(e => { cellsP = undefined; throw e })); let n = 0
  return new Set((d.sp[id] ?? []).map((x: number) => d.cells[n += x]))
}
export const cellOf = (lat: number, lon: number) => `${Math.floor(lat * 10)}_${Math.floor(lon * 10)}`
/** Cuántas especies se han visto en cada celda: para sortear puntos con vida de sobra. */
let richP: Promise<Map<string, number>> | undefined
export const richCells = () => richP ??= (cellsP ??= json<any>('species-cells.json').catch(e => { cellsP = undefined; throw e })).then(d => {
  const n = new Array<number>(d.cells.length).fill(0)
  for (const v of Object.values(d.sp) as number[][]) { let i = 0; for (const k of v) { i += k; n[i]++ } }
  return new Map<string, number>(d.cells.map((c: string, i: number) => [c, n[i]]))
}).catch(e => { richP = undefined; throw e })
/** Un punto de mar al azar con al menos `min` especies vistas alrededor (para los combates: así se descubren sitios nuevos). */
export function drawSite(sites: Site[], rich: Map<string, number>, min = 40, rnd = Math.random, not?: string) {
  const pool = sites.filter(s => s.tier === 'dive' && s.type !== 'lake' && s.type !== 'cave' && s.id !== not && (rich.get(cellOf(s.lat, s.lon)) ?? 0) >= min)
  return pool.length ? pool[Math.floor(rnd() * pool.length)] : null
}

/** Lo observado alrededor de una coordenada, sumando las casillas vecinas: especie y veces. Vacío si no hay nada guardado. */
export async function seenAround(lat: number, lon: number): Promise<Map<number, number>> {
  const out = new Map<number, number>(); await Promise.all([-1, 0, 1].flatMap(a => [-1, 0, 1].map(async b => { try { const r = await fetch(url(`fauna/${Math.floor(lat * 10) + a}_${Math.floor(lon * 10) + b}.json`)); if (!r.ok || !r.headers.get('content-type')?.includes('json')) return; for (const [id, n] of (await r.json() as { s: [number, number][] }).s) out.set(id, (out.get(id) ?? 0) + n) } catch { /* sin cobertura: se mira sin esa ayuda */ } }))); return out
}

export interface Fauna { total: number; list: { sp: Species; n: number }[]
  /** Lo que contaron los censos de Reef Life Survey en este mismo punto (CC BY 4.0): fauna del punto, no de la zona. */ census?: { days: number; surveys: number; list: { sp: Species; n: number }[]; /** De la menor a la mayor, en metros. */ depth?: [number, number]; /** La mitad central de los censos, en metros. */ vis?: [number, number]; /** 1 Reef Life Survey, 2 Seasearch, 3 los dos; + 4 si los censos son de un punto vecino (a menos de 500 m). */ src: number } }
const TAXA = '47178,47273,60450,152871,46306,372234,492346,47115,47534,47549,48824,130868,47186,49796,47490,51508,52318'
const GROUPS: [string, number][] = [['shark', 551307], ['ray', 448201], ['shark', 47273], ['turtle', 372234], ['mammal', 40151], ['snake', 492346], ['seahorse', 49106], ['octopus', 47459], ['slug', 47113], ['mollusc', 47115], ['jelly', 48332], ['jelly', 51508], ['coral', 47533], ['jelly', 47534], ['crab', 47187], ['star', 47549], ['sponge', 48824], ['tunicate', 130868], ['worm', 47490], ['worm', 52318], ['fish', 47178]]
/** Fijos al fondo, como en scripts/data/build_fauna.py: bivalvos, gusanos de tubo, hidrozoos y grupos enteros. */
const FIXED = [47584, 152937, 152939, 48921], STILL = new Set(['coral', 'sponge', 'tunicate', 'other'])
const cache = new Map<string, Fauna>()
/** Un punto de agua dulce: lago, cantera, embalse, río o cenote. Ahí no se buscan animales de mar, aunque la costa quede cerca. */
const FRESH = /\b(cenotes?|lagos?|lakes?|lac|laghi|lagoa|quarry|cantera|carri[eè]re|steinbruch|kiesgrube|baggersee|embalse|pantano|reservoir|barrage|stausee|talsperre|r[ií]o|river|rivi[eè]re|fluss|springs?|sinkhole|jezero|jezioro|järvi|sjön?)\b|\w{3,}(?<!(ost|nord|wadden))see\b/i
/** Grupos que solo viven en el mar. */
const SEA = new Set(['shark', 'ray', 'turtle', 'mammal', 'seahorse', 'octopus', 'slug', 'coral', 'star', 'tunicate'])
export const freshwater = (s: { type: string | null; name: string }) => s.type === 'lake' || (FRESH.test(s.name) && !/reef|wreck|wrack|maru|arrecife|pecio|[ée]pave|jellyfish|marine/i.test(s.name))

export async function faunaFor(s: Site, lang: Lang, signal: AbortSignal): Promise<Fauna> {
  const key = s.id + lang, hit = cache.get(key); if (hit) return hit
  let out: Fauna
  const r = await fetch(url(`fauna/${cellOf(s.lat, s.lon)}.json`), { signal }).catch(e => { if (signal.aborted) throw e; return null })
  const d = r?.ok && r.headers.get('content-type')?.includes('json') ? await r.json() as { t?: number; s?: [number, number][]; c?: Record<string, [number, number, [number, number][], ([number, number] | 0)?, ([number, number] | 0)?, number?]> } : null
  const counted = d?.c && Object.hasOwn(d.c, s.id) ? d.c[s.id] : undefined
  if (d?.s) {
    const sp = await loadSpecies()
    // en agua dulce, nada que sea solo de mar (por su ficha o por su grupo); en el mar, nada que viva solo en agua dulce
    const fresh = freshwater(s), list = d.s.flatMap(([id, n]) => { const x = sp.get(id); return x && (fresh ? x.w === 1 || x.w === 2 || (!x.w && !SEA.has(x.group)) : x.w !== 2) ? [{ sp: x, n }] : [] })
    out = { total: fresh ? list.length : d.t ?? list.length, list }
  } else { // sin cálculo previo: consulta en vivo
    const q = await fetch(`https://api.inaturalist.org/v1/observations/species_counts?lat=${s.lat}&lng=${s.lon}&radius=8&taxon_id=${TAXA}&without_taxon_id=47485&quality_grade=research&captive=false&hrank=species&per_page=200&locale=${lang}`, { signal })
    if (!q.ok) throw new Error('inat')
    const d = await q.json(), known = await loadSpecies().catch(() => new Map<number, Species>())
    out = { total: d.total_results, list: d.results.map((x: any) => { const t = x.taxon, a = new Set([...(t.ancestor_ids ?? []), t.id]), p = t.default_photo; const group = GROUPS.find(g => a.has(g[1]))?.[0] ?? 'other'; return { n: x.count, sp: known.get(t.id) ?? { r: 2, id: t.id, sci: t.name, group, ...(STILL.has(group) || FIXED.some(i => a.has(i))) && { f: true }, [lang]: t.preferred_common_name, photo: p?.license_code ? p.square_url : undefined, by: p?.attribution } } }) }
  }
  if (counted) { const sp = await loadSpecies(); out.census = { days: counted[0], surveys: counted[1], list: counted[2].flatMap(([id, n]) => { const x = sp.get(id); return x ? [{ sp: x, n }] : [] }), ...counted[3] && { depth: counted[3] }, ...counted[4] && { vis: counted[4] }, src: counted[5] ?? 1 } }
  cache.set(key, out); return out
}

/** La fauna de un punto en una sola lista: primero lo contado en el mismo punto (`of`: de cuántos censos), por cuántas veces salió;
 *  después lo visto alrededor, con lo apuntado aquí en Diveboard sumado a lo de iNaturalist. Cada animal una vez, con la ficha de iNaturalist si la hay. */
export function lifeList(f: Fauna | null, seen: Fauna['list']): { sp: Species; n: number; of?: number }[] {
  const out: { sp: Species; n: number; of?: number }[] = [], got = new Set<string>(), near = new Map<string, { sp: Species; n: number }>()
  for (const x of f?.census?.list ?? []) { const k = norm(x.sp.sci); if (!got.has(k)) { got.add(k); out.push({ sp: x.sp, n: x.n, of: f!.census!.surveys }) } }
  for (const x of [...f?.list ?? [], ...seen]) { const k = norm(x.sp.sci); if (got.has(k)) continue; const o = near.get(k); if (o) o.n += x.n; else near.set(k, { sp: x.sp, n: x.n }) }
  return [...out, ...[...near.values()].sort((a, b) => b.n - a.n)]
}

export async function seaNow(s: Site, signal: AbortSignal): Promise<{ temp?: number; wave?: number } | null> {
  const r = await fetch(`https://marine-api.open-meteo.com/v1/marine?latitude=${s.lat}&longitude=${s.lon}&current=sea_surface_temperature,wave_height`, { signal }); if (!r.ok) return null
  const d = await r.json(), c = d.current ?? {}, far = Math.hypot(d.latitude - s.lat, d.longitude - s.lon) > .35
  return far || (c.sea_surface_temperature == null && c.wave_height == null) ? null : { temp: c.sea_surface_temperature ?? undefined, wave: c.wave_height ?? undefined }
}

/** Distancia de edición entre `a` y el mejor prefijo de `b`; corta en cuanto supera `max`. */
export function typos(a: string, b: string, max: number): number {
  let row = Array.from({ length: Math.min(b.length, a.length + max) + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]; for (let j = 1; j < row.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    if (Math.min(...next) > max) return max + 1; row = next
  }
  return Math.min(...row)
}
const RANK: Record<Tier, number> = { custom: 0, dive: 0, diveboard: 2, survey: 3, feature: 4 }
/** Las zonas con nombre (islas, ciudades, mares), en cuanto se han cargado: sirven para buscar puntos por lugar. */
let zonesNow: Zone[] = []
export function buildSearch(sites: Site[]) {
  const ix = sites.map(s => ({ s, k: [s.name, ...s.alt].map(norm).filter(Boolean) }))
  return (q: string, max = 8): Site[] => {
    const n = norm(q); if (n.length < 2) return []
    const hits: { s: Site; v: number }[] = [], got = new Set<Site>()
    for (const { s, k } of ix) { let v = 99; for (const x of k) { const w = x === n ? 0 : x.startsWith(n) ? 2 : x.includes(' ' + n) ? 4 : n.length > 2 && x.includes(n) ? 7 : 99; if (w < v) v = w } if (v < 99) { hits.push({ s, v: v + RANK[s.tier] * .5 }); got.add(s) } }
    // por población o región: «Dahab» da los puntos de Dahab, detrás de los que se llaman así
    if (n.length > 2) for (const { s } of ix) { if (got.has(s)) continue; const town = norm(s.town ?? ''), regs = regionKeys(s.region ?? ''); const w = town === n ? 5 : town.startsWith(n) ? 6 : regs.some(reg => reg === n || (n.length > 3 && reg.startsWith(n))) ? 8 : 99; if (w < 99) { hits.push({ s, v: w + RANK[s.tier] * .5 }); got.add(s) } }
    // por zona con nombre (en cualquier idioma): los puntos dentro, del centro hacia fuera
    if (n.length > 2) for (const z of zonesNow) { if (![z.ca, z.es, z.en, ...z.alt].some(x => x && norm(x).startsWith(n))) continue; const r = zoneKm(z); for (const { s } of ix) { if (got.has(s) || Math.abs(s.lat - z.lat) > r / 100) continue; const k = km(z.lat, z.lon, s.lat, s.lon); if (k <= r) { hits.push({ s, v: 9 + k / r + RANK[s.tier] * .5 }); got.add(s) } } }
    // escrito de otra manera, con las mismas consonantes («Barayka» da «Bareika»)
    if (!hits.length && n.length > 4) for (const { s, k } of ix) if (k.some(x => alike(n, x))) hits.push({ s, v: 3 + RANK[s.tier] * .5 })
    const slack = n.length < 4 ? 0 : n.length < 8 ? 1 : 2
    if (!hits.length && slack) for (const { s, k } of ix) { const v = Math.min(...k.map(x => typos(n, x, slack))); if (v <= slack) hits.push({ s, v: v * 5 + RANK[s.tier] * .5 }) }
    return hits.sort((a, b) => a.v - b.v || a.s.name.length - b.s.name.length).slice(0, max).map(h => h.s)
  }
}

export function searchSpecies(all: Species[], q: string, lang: Lang, max = 6): Species[] {
  const n = norm(q); if (n.length < 3) return []
  // se busca en todos los idiomas y se enseña en el de la persona: «whaleshark» con la web en catalán da «Tauró balena»
  const stem = n.length > 4 ? n.replace(/(es|s)$/, '') : n, tight = stem.replace(/[\s-]/g, ''), hits: [number, Species][] = []
  const names = (s: Species) => [commonName(s, lang), s.ca, s.es, s.en, s.sci]
  for (const s of all) {
    let v = 99
    for (const [i, x] of names(s).entries()) {
      if (!x) continue
      const k = norm(x), kt = k.replace(/[\s-]/g, ''), w = k === n ? 0 : k.startsWith(stem) ? 1 : kt.startsWith(tight) ? 1.5 : k.includes(' ' + stem) ? 2 : 99
      v = Math.min(v, w + i * .2)
    }
    if (v < 90) hits.push([v, s])
  }
  // nada: se perdona alguna letra («tiburon balena», «whale shrak»)
  const slack = tight.length < 5 ? 0 : tight.length < 9 ? 1 : 2
  if (!hits.length && slack) for (const s of all) { let v = 99; for (const [i, x] of names(s).entries()) if (x) { const d = typos(tight, norm(x).replace(/[\s-]/g, ''), slack); if (d <= slack) v = Math.min(v, 3 + d + i * .2) } if (v < 90) hits.push([v, s]) }
  return hits.sort((a, b) => a[0] - b[0]).slice(0, max).map(h => h[1])
}

export interface Zone { q: string; ca?: string; es?: string; en: string; alt: string[]; lat: number; lon: number; z: number }
let zonesP: Promise<Zone[]> | undefined
export const loadZones = () => zonesP ??= json<Zone[]>('zones.json').catch(e => { zonesP = undefined; throw e })
export const zoneName = (z: Zone, l: Lang) => { const n = z[l] ?? z.es ?? z.en; return n[0].toUpperCase() + n.slice(1) }
export function searchZones(all: Zone[], q: string, max = 4): Zone[] {
  const n = norm(q); if (n.length < 2) return []
  return all.flatMap(z => { const k = [z.ca, z.es, z.en, ...z.alt].filter(Boolean).map(x => norm(x!)), v = k.some(x => x.startsWith(n)) ? 0 : k.some(x => x.includes(' ' + n)) ? 1 : 9; return v < 9 ? [{ z, v }] : [] }).sort((a, b) => a.v - b.v).slice(0, max).map(x => x.z)
}
