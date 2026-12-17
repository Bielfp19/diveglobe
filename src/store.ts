import { create } from 'zustand'
import type { Dive, Media, Site, Tier } from './types'
import { tr, type Key, type Lang } from './i18n'
import { aliases, loadSites, cellsWith, cellOf, buildSearch, findSpecies, speciesIndex, type Species, type Zone } from './lib/data'
import { heart } from './lib/geo'
import { placeTowns } from './lib/towns'
import { del, loadAll, putAll, putMe } from './lib/db'
import { rpc, type Errand, type Space } from './lib/cloud'
import type { Full, Profile } from './lib/sync'
import type { Guide, Sent } from './account'
import { collect, proof, tell, type Told, type Won } from './lib/cards'
import type { Cut } from './lib/cuts'
import type { Asks } from './lib/pals'
import type { Duel } from './components/Duel'
import type { Friend, Me } from './lib/friends'
import type { View } from './lib/nav'
import type { Points } from './lib/points'
import { loadFound, type Wanted } from './lib/wanted'

const ls = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const setLs = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* modo privado */ } }
export type Panel = null | 'site' | 'log' | 'filters' | 'about' | 'dive' | 'album' | 'friends' | 'friend' | 'account' | 'gift' | 'duels' | 'stats' | 'explore' | 'zone'
/** Las pantallas que cuelgan del diario. */
export const MINE: Panel[] = ['log', 'album', 'stats', 'friends', 'friend', 'account', 'gift']
/** En la web con nube, una sesión caducada solo conserva acceso al globo. */
export const signedOut = (net: S['net']) => net === 'out'
export interface Filters { tiers: Record<Tier, boolean>; type: string | null; depth: number; species: Species | null; cells: Set<string> | null; mine: boolean }
const noFilters = (): Filters => ({ tiers: { dive: true, diveboard: true, survey: true, feature: true, custom: true }, type: null, depth: 0, species: null, cells: null, mine: false })
export interface FlyTo { lat: number; lon: number; zoom: number; pitch?: number; n: number }
/** Vista de inmersión: las fotos de un punto, o solo las propias de una inmersión. */
export interface Dip { site?: Site; media?: Media[]; start: number }
/** Cromo en grande. `onMark` solo si se abre desde un punto, para apuntarlo allí. */
export interface Shown { sp: Species; site?: Site; marked?: boolean; onMark?: () => void; /** Desde una misión: se enseña a color, para saber qué buscar. */ quest?: boolean }
/** Lo que se va a guardar: archivos del aparato y enlaces compartidos (`urls`) aún sin leer. */
export interface Incoming { files: File[]; urls?: string[]; siteId?: string; diveId?: string }
interface S {
  lang: Lang; status: 'loading' | 'ready' | 'error'; sites: Site[]; custom: Site[]; byId: Map<string, Site>; search: (q: string, max?: number) => Site[]
  dives: Dive[]; media: Media[]; diveId: string | null; dip: Dip | null; incoming: Incoming | null; giftFor: { to: string; dive: string } | null; play: number | null; panel: Panel; site: Site | null; filters: Filters; base: 'satellite' | 'chart'; route: boolean; fly: FlyTo | null; saveError: boolean; ok: number
  zone: Zone | null; friends: Friend[]; me: Me | null; friendId: string | null; invite: string | null; card: Shown | null; fresh: Won[]; reef: { title: string; dives: Dive[] } | null; replay: string | null; reel: Cut | null; duels: Duel[]; duel: { rival?: string; id?: string } | null; duelSeen: string[]; who: Media[] | null; boat: boolean; here: { lat: number; lon: number; acc: number } | null
  /** Cuenta: null sin entrar. `net` es 'off' si esta web no tiene servidor. */
  acct: (Profile & { email?: string }) | null; /** De cada regalo abierto, los animales que quien lo regaló tiene verificados. */ lent: Record<string, string[]>; /** Las peticiones de punto propias, por el id del punto propio. */ wanted: Record<string, Wanted>; /** Quien intentó entrar sin regalo con la puerta cerrada (su nombre). */ shut: string | null; /** ¿Se crea cuenta sin regalo? null: aún no se sabe. */ doors: boolean | null; net: 'off' | 'out' | 'busy' | 'ok' | 'offline' | 'fail'; syncedAt: number; errand: Errand | null; sent: Sent[]; guide: Guide | null
  picking: null | ((lat: number, lon: number) => void); center: [number, number]
  /** Inmersión que se abre directamente para completarla (recién creada al guardar fotos). */
  fill: string | null
  /** Espacio en la nube tras la última vuelta. `full`: qué ya no cabe. */
  space: (Space & { full: Full }) | null
  /** Solicitudes de amistad: las que te han hecho y las que esperan respuesta. */
  asks: Asks
  /** Fichas por las que se ha pasado, para volver atrás (lib/nav). */
  trail: View[]
  /** Puntos y clasificaciones, tal como los dio el servidor la última vez. */
  points: Points | null
  init(): Promise<void>; reload(): Promise<void>; setLang(l: Lang): void; setRoute(on: boolean): void; open(p: Panel): void; select(s: Site | null, fly?: boolean): void; go(lat: number, lon: number, zoom: number, pitch?: number): void; openDive(id: string, edit?: boolean): void; openZone(z: Zone): void
  patch(f: Partial<Filters>): void; clearFilters(): void; seek(s: Species | null): Promise<void>
  saveDives(d: Dive[]): Promise<void>; removeDive(id: string): Promise<void>; addSite(s: Site): Promise<void>; removeSite(id: string): Promise<void>; addFound(l: Site[]): void; saveMedia(m: Media[]): Promise<void>; removeMedia(id: string): Promise<void>; saveFriend(f: Friend): Promise<void>; removeFriend(id: string): Promise<void>; setMe(name: string): Promise<Me>; set(p: Partial<S>): void
}
/** Avisos de combate ya vistos en este aparato. */
const seenDuels = (): string[] => { try { const v = JSON.parse(ls('duelSeen') ?? '[]'); return Array.isArray(v) ? v.filter(x => typeof x === 'string') : [] } catch { return [] } }
const guess = (): Lang => { const s = ls('lang'); if (s === 'ca' || s === 'es' || s === 'en') return s; return 'ca' }
const index = (sites: Site[], custom: Site[]) => {
  placeTowns(custom); const all = [...custom, ...sites], byId = new Map(all.map(s => [s.id, s]))
  // un punto que se unió a otro (estaba repetido) sigue respondiendo con su identificador antiguo, sin salir dos veces en el mapa
  for (const [old, now] of aliases) { const s = byId.get(aliases.get(now) ?? now); if (s && !byId.has(old)) byId.set(old, s) }
  return { byId, search: buildSearch(all) }
}

export const useStore = create<S>((set, get) => ({
  asks: { got: [], sent: [] }, trail: [], zone: null, points: null, lent: {}, wanted: {}, shut: null, doors: null, lang: guess(), status: 'loading', sites: [], custom: [], byId: new Map(), search: () => [], dives: [], media: [], diveId: null, dip: null, incoming: null, giftFor: null, play: null, panel: null, site: null, filters: noFilters(), base: 'satellite', route: ls('route') !== '0', fly: null, saveError: false, ok: 0, friends: [], me: null, friendId: null, invite: null, card: null, fresh: [], reef: null, replay: null, reel: null, duels: [], duel: null, duelSeen: seenDuels(), who: null, boat: false, here: null, acct: null, net: 'off', syncedAt: 0, errand: null, sent: [], guide: null, picking: null, center: [0, 0], fill: null, space: null,
  async init() {
    document.documentElement.lang = get().lang; set({ status: 'loading' })
    const own = await loadAll().catch(() => { set({ saveError: true }); return { dives: [], custom: [], media: [], friends: [], me: null } })
    try { const sites = await loadSites(); set({ sites, ...own, ...index(sites, own.custom), status: 'ready' }); void loadFound().then(l => get().addFound(l)) } catch { set({ ...own, status: 'error' }) }
    void news(true)
  },
  /** Vuelve a leer el diario del dispositivo: cambio de persona o novedades de la nube. */
  async reload() { try { const own = await loadAll(), demo = get().guide ? get().dives.filter(d => d.id.startsWith('demo-')) : []; set({ ...own, dives: [...own.dives, ...demo], friends: own.friends.sort((a, b) => a.name.localeCompare(b.name)), ...index(get().sites, own.custom) }); void news(true) } catch { set({ saveError: true }) } },
  setRoute(route) { setLs('route', route ? '1' : '0'); set({ route }) },
  setLang(lang) { setLs('lang', lang); document.documentElement.lang = lang; set({ lang }) },
  open: panel => { if (signedOut(get().net) && panel !== null && MINE.includes(panel) && panel !== 'account' || signedOut(get().net) && panel === 'duels') panel = 'account'; set({ panel, ...(panel === 'site' ? {} : { site: null }) }) },
  select(site, fly = true) { set({ site, panel: site ? 'site' : null }); if (site && fly) get().go(site.lat, site.lon, 13.6, 58) },
  openZone(zone) { set({ zone, panel: 'zone', site: null }); get().go(zone.lat, zone.lon, zone.z) },
  openDive(id, edit = false) { if (signedOut(get().net)) { get().open('account'); return } const d = get().dives.find(x => x.id === id), site = d?.siteId ? get().byId.get(d.siteId) ?? null : null; set({ diveId: id, site, panel: 'dive', fill: edit ? id : null }); const lat = d?.lat ?? site?.lat, lon = d?.lon ?? site?.lon; if (lat !== undefined && lon !== undefined) get().go(lat, lon, 13.6, 58) },
  go: (lat, lon, zoom, pitch = 0) => set({ fly: { lat, lon, zoom, pitch, n: Date.now() } }),
  patch: f => set({ filters: { ...get().filters, ...f } }), clearFilters: () => set({ filters: noFilters() }),
  async seek(species) { if (!species) return get().patch({ species: null, cells: null }); const cells = await cellsWith(species.id); get().patch({ species, cells: cells as Set<string> })
    const seen = visible(get().sites, get().filters, new Set()); if (seen.length) { const h = heart(seen); get().go(h.lat, h.lon, 2.4) } },
  async saveDives(d) { const ids = new Set(d.map(x => x.id)); set({ dives: [...get().dives.filter(x => !ids.has(x.id)), ...d] }); void news(); const keep = d.filter(x => !x.id.startsWith('demo-')); if (!keep.length) return; try { await putAll('dives', keep); void navigator.storage?.persist?.() } catch { set({ saveError: true }) } },
  async removeDive(id) { const loose = get().media.filter(m => m.diveId === id).map(m => ({ ...m, diveId: undefined })); set({ dives: get().dives.filter(d => d.id !== id) }); if (loose.length) void get().saveMedia(loose); try { await del('dives', id) } catch { set({ saveError: true }) } },
  async addSite(s) { const custom = [...get().custom.filter(x => x.id !== s.id), s]; set({ custom, ...index(get().sites, custom) }); try { await putAll('custom', [s]) } catch { set({ saveError: true }) } },
  async removeSite(id) { const custom = get().custom.filter(x => x.id !== id); set({ custom, ...index(get().sites, custom) }); try { await del('custom', id) } catch { set({ saveError: true }) } },
  addFound(l) { const have = new Set(get().sites.map(x => x.id)), add = l.filter(x => !have.has(x.id)); if (!add.length) return; const sites = [...get().sites, ...add]; set({ sites, ...index(sites, get().custom) }) },
  async saveMedia(m) { const ids = new Set(m.map(x => x.id)); set({ media: [...get().media.filter(x => !ids.has(x.id)), ...m] }); void news(); try { await putAll('media', m); void navigator.storage?.persist?.() } catch { set({ saveError: true }) } },
  async removeMedia(id) { set({ media: get().media.filter(x => x.id !== id) }); try { await del('media', id) } catch { set({ saveError: true }) } },
  async saveFriend(f) { set({ friends: [...get().friends.filter(x => x.id !== f.id), f].sort((a, b) => a.name.localeCompare(b.name)) }); try { await putAll('friends', [f]); if (f.live) void rpc('friend_set', { friend: f.id, shown: f.shown }).catch(() => {}); void navigator.storage?.persist?.() } catch { set({ saveError: true }) } },
  async removeFriend(id) { const gone = get().friends.find(x => x.id === id); set({ friends: get().friends.filter(x => x.id !== id) }); try { if (gone?.live) await rpc('friend_remove', { friend: id }); await del('friends', id) } catch { set({ saveError: true }) } },
  async setMe(name) { const me = { id: get().me?.id ?? crypto.randomUUID(), name }; set({ me }); try { await putMe(me) } catch { set({ saveError: true }) } return me },
  set: p => set(p),
}))
/** Lo ya avisado de cada cromo, en este aparato. Sin nada guardado (la primera vez, o antes de existir esto) se apunta lo que hay sin avisar. */
let told: Told | null = (() => { try { const v = JSON.parse(ls('cardsTold') ?? 'null'); return v && typeof v === 'object' ? v as Told : null } catch { return null } })()
/** Cromos nuevos o recién verificados tras un cambio en el diario o en las fotos. `quiet`: lo que llega de la nube o al abrir, que ya se avisó donde se hizo. */
async function news(quiet = false) {
  try { await speciesIndex() } catch { return }
  const st = useStore.getState(), first = told === null, now = collect(st.dives, findSpecies, proof(st.media, findSpecies, st)), won = tell(told ??= {}, now); setLs('cardsTold', JSON.stringify(told))
  if (quiet || first || !won.length) return
  const keep = st.fresh.filter(x => !won.some(w => w.sp.sci === x.sp.sci)); st.set({ fresh: [...keep, ...won], ok: 0 })
}
export const useT = () => { const l = useStore(s => s.lang); return (k: Key) => tr(l, k) }
const names = new Map<Lang, Intl.DisplayNames>()
export const country = (cc: string, l: Lang) => { if (!cc) return ''; if (!names.has(l)) names.set(l, new Intl.DisplayNames([l], { type: 'region' })); try { return names.get(l)!.of(cc) ?? cc } catch { return cc } }
/** Para distinguir puntos con el mismo nombre: «Dahab, Egipte». */
export const placeLine = (x: Site, l: Lang) => [x.town, country(x.cc, l)].filter(Boolean).join(', ')
export function visible(sites: Site[], f: Filters, dived: Set<string>) {
  return sites.filter(s => f.tiers[s.tier] && (!f.type || s.type === f.type) && (!f.depth || (s.depth !== null && s.depth <= f.depth)) && (!f.cells || f.cells.has(cellOf(s.lat, s.lon))) && (!f.mine || dived.has(s.id)))
}

/** Fotos y vídeos propios de un punto, incluidos los de las inmersiones hechas allí. */
export const mediaOf = (media: Media[], dives: Dive[], siteId: string) => { const ids = new Set(dives.filter(d => d.siteId === siteId).map(d => d.id)); return media.filter(m => m.siteId === siteId || (m.diveId && ids.has(m.diveId))).sort((a, b) => (b.taken ?? '').localeCompare(a.taken ?? '')) }
