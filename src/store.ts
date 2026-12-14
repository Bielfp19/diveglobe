import { create } from 'zustand'
import type { Dive, Site, Tier } from './types'
import { tr, type Key, type Lang } from './i18n'
import { loadSites, cellsWith, cellOf, buildSearch, type Species } from './lib/data'
import { heart } from './lib/geo'
import { del, loadAll, putAll } from './lib/db'

const ls = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const setLs = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* modo privado */ } }
export type Panel = null | 'site' | 'log' | 'filters' | 'about'
export interface Filters { tiers: Record<Tier, boolean>; type: string | null; depth: number; species: Species | null; cells: Set<string> | null; mine: boolean }
const noFilters = (): Filters => ({ tiers: { dive: true, diveboard: true, survey: true, feature: true, custom: true }, type: null, depth: 0, species: null, cells: null, mine: false })
export interface FlyTo { lat: number; lon: number; zoom: number; n: number }
interface S {
  lang: Lang; status: 'loading' | 'ready' | 'error'; sites: Site[]; custom: Site[]; byId: Map<string, Site>; search: (q: string, max?: number) => Site[]
  dives: Dive[]; panel: Panel; site: Site | null; filters: Filters; base: 'satellite' | 'chart'; route: boolean; fly: FlyTo | null; saveError: boolean
  picking: null | ((lat: number, lon: number) => void); center: [number, number]
  init(): Promise<void>; setLang(l: Lang): void; open(p: Panel): void; select(s: Site | null, fly?: boolean): void; go(lat: number, lon: number, zoom: number): void
  patch(f: Partial<Filters>): void; clearFilters(): void; seek(s: Species | null): Promise<void>
  saveDives(d: Dive[]): Promise<void>; removeDive(id: string): Promise<void>; addSite(s: Site): Promise<void>; set(p: Partial<S>): void
}
const guess = (): Lang => { const s = ls('lang'); if (s === 'ca' || s === 'es' || s === 'en') return s; return 'ca' }
const index = (sites: Site[], custom: Site[]) => { const all = [...custom, ...sites]; return { byId: new Map(all.map(s => [s.id, s])), search: buildSearch(all) } }

export const useStore = create<S>((set, get) => ({
  lang: guess(), status: 'loading', sites: [], custom: [], byId: new Map(), search: () => [], dives: [], panel: null, site: null, filters: noFilters(), base: 'satellite', route: true, fly: null, saveError: false, picking: null, center: [0, 0],
  async init() {
    document.documentElement.lang = get().lang; set({ status: 'loading' })
    const own = await loadAll().catch(() => { set({ saveError: true }); return { dives: [], custom: [] } })
    try { const sites = await loadSites(); set({ sites, ...own, ...index(sites, own.custom), status: 'ready' }) } catch { set({ ...own, status: 'error' }) }
  },
  setLang(lang) { setLs('lang', lang); document.documentElement.lang = lang; set({ lang }) },
  open: panel => set({ panel, ...(panel === 'site' ? {} : { site: null }) }),
  select(site, fly = true) { set({ site, panel: site ? 'site' : null }); if (site && fly) get().go(site.lat, site.lon, 11.5) },
  go: (lat, lon, zoom) => set({ fly: { lat, lon, zoom, n: Date.now() } }),
  patch: f => set({ filters: { ...get().filters, ...f } }), clearFilters: () => set({ filters: noFilters() }),
  async seek(species) { if (!species) return get().patch({ species: null, cells: null }); const cells = await cellsWith(species.id); get().patch({ species, cells: cells as Set<string> })
    const seen = visible(get().sites, get().filters, new Set()); if (seen.length) { const h = heart(seen); get().go(h.lat, h.lon, 2.4) } },
  async saveDives(d) { const ids = new Set(d.map(x => x.id)); set({ dives: [...get().dives.filter(x => !ids.has(x.id)), ...d] }); try { await putAll('dives', d); void navigator.storage?.persist?.() } catch { set({ saveError: true }) } },
  async removeDive(id) { set({ dives: get().dives.filter(d => d.id !== id) }); try { await del('dives', id) } catch { set({ saveError: true }) } },
  async addSite(s) { const custom = [...get().custom, s]; set({ custom, ...index(get().sites, custom) }); try { await putAll('custom', [s]) } catch { set({ saveError: true }) } },
  set: p => set(p),
}))
export const useT = () => { const l = useStore(s => s.lang); return (k: Key) => tr(l, k) }
const names = new Map<Lang, Intl.DisplayNames>()
export const country = (cc: string, l: Lang) => { if (!cc) return ''; if (!names.has(l)) names.set(l, new Intl.DisplayNames([l], { type: 'region' })); try { return names.get(l)!.of(cc) ?? cc } catch { return cc } }
export function visible(sites: Site[], f: Filters, dived: Set<string>) {
  return sites.filter(s => f.tiers[s.tier] && (!f.type || s.type === f.type) && (!f.depth || (s.depth !== null && s.depth <= f.depth)) && (!f.cells || f.cells.has(cellOf(s.lat, s.lon))) && (!f.mine || dived.has(s.id)))
}
