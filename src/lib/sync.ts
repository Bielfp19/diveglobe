import type { Dive, Media, Site } from '../types'
import type { Friend } from './friends'
import { isDuplicate } from './logbook'
import { validCoord } from './geo'
import { CloudError, dropPhotos, getPhoto, putPhoto, rpc } from './cloud'
import { del, enqueue, getBlob, getKv, loadAll, outbox, putAll, putBlob, putKv, settle, tick, type Out, type Store } from './db'
import { light, thumbOf } from './media'

type Row = Record<string, any> & { id: string; edited: string; gone?: boolean }
export interface Profile { id: string; name: string; color: string; lang: string; guided: boolean }
interface Reply { rev: number; dives: Row[]; sites: Row[]; media: Row[]; profile: Profile }

const num = (x: unknown, lo: number, hi: number) => typeof x === 'number' && x >= lo && x <= hi ? x : undefined
const day = (s: string) => /^\d{4}-\d\d-\d\d/.test(s) && !Number.isNaN(Date.parse(s.slice(0, 10))) && new Date(s.slice(0, 10)).toISOString().slice(0, 10) === s.slice(0, 10)
const spot = (o: { lat?: number; lon?: number }) => validCoord(o.lat, o.lon) ? { lat: o.lat, lon: o.lon } : {}
const thin = (p?: [number, number][]) => p && p.length > 600 ? p.filter((_, i) => i % Math.ceil(p.length / 400) === 0 || i === p.length - 1) : p

/** Deja la inmersión como la acepta la base: un dato suelto imposible no puede frenar todo lo demás. Null si ni siquiera tiene fecha. */
export function diveRow(d: Dive): Omit<Row, 'edited'> | null {
  if (!day(d.date)) return null
  return { id: d.id.slice(0, 80), date: /T([01]\d|2[0-3]):[0-5]\d/.test(d.date) ? d.date.slice(0, 16) : d.date.slice(0, 10), name: (d.name ?? '').slice(0, 200), siteId: d.siteId, ...spot(d), maxDepth: num(d.maxDepth, 0, 400), duration: num(d.duration, 0, 2000), temp: num(d.temp, -5, 50), buddy: d.buddy || undefined, notes: d.notes || undefined, source: d.source, profile: thin(d.profile), shift: d.shift ? Math.round(d.shift) : undefined, species: d.species }
}
const mediaRow = (m: Media): Omit<Row, 'edited'> => ({ id: m.id, kind: m.kind, name: m.name.slice(0, 200), size: Math.round(m.size), siteId: m.siteId, diveId: m.diveId, ...spot(m), taken: m.taken && day(m.taken) ? m.taken.slice(0, 19) : undefined, small: m.small, driveId: m.driveId, seen: m.seen?.slice(0, 40).map(n => n.slice(0, 120)), marks: m.marks?.slice(0, 400).map(([t, n]) => [Math.round(t * 10) / 10, n.slice(0, 120)]), link: m.link })
const siteRow = (s: Site): Omit<Row, 'edited'> => ({ id: s.id, name: s.name.slice(0, 120), lat: s.lat, lon: s.lon })
const bare = ({ edited, gone, ...r }: Row) => r
export const asSite = (r: Row): Site => ({ id: r.id, name: r.name, lat: r.lat, lon: r.lon, tier: 'custom', type: null, cc: '', depth: null, diff: 0, src: 'custom', alt: [], also: [] })

/** Junta la misma inmersión apuntada en dos sitios: manda la de la nube y se completa con lo que solo tenía la otra. */
export const joined = (keep: Dive, other: Dive): Dive => ({ ...other, ...Object.fromEntries(Object.entries(keep).filter(([, v]) => v !== undefined && v !== '')) as Dive, profile: keep.profile ?? other.profile, date: keep.date.length > 10 ? keep.date : other.date, species: [...new Set([...keep.species, ...other.species])] })

const TABLE: Record<string, 'dives' | 'sites' | 'media'> = { dives: 'dives', custom: 'sites', media: 'media' }
async function pack(list: Out[]) {
  const all = await loadAll(), by = { dives: new Map(all.dives.map(x => [x.id, x])), custom: new Map(all.custom.map(x => [x.id, x])), media: new Map(all.media.map(x => [x.id, x])) }, out: Record<string, Row[]> = { dives: [], sites: [], media: [] }
  for (const o of list) {
    const cut = o.key.indexOf('/'), s = o.key.slice(0, cut) as 'dives' | 'custom' | 'media', id = o.key.slice(cut + 1), edited = new Date(o.at).toISOString(), x = by[s].get(id) as any
    const r = o.gone || !x ? { id, gone: true } : s === 'dives' ? diveRow(x) : s === 'custom' ? siteRow(x) : mediaRow(x); if (r) out[TABLE[s]].push({ ...r, edited } as Row)
  }
  return out
}
/** Sube en tandas. Si la base rechaza una tanda, la parte por la mitad hasta aislar la ficha mala, que se queda solo en el dispositivo. */
async function push(list: Out[], since: number): Promise<Reply> {
  try { const r = await rpc<Reply>('sync', { changes: await pack(list), since }); await settle(list); return r } catch (e) {
    if (!(e instanceof CloudError) || !/^2[23]/.test(e.code) || !list.length) throw e
    if (list.length === 1) { await settle(list); return rpc<Reply>('sync', { changes: {}, since }) }
    const k = list.length >> 1; await push(list.slice(0, k), since); return push(list.slice(k), since)
  }
}

async function apply(r: Reply) {
  const wait = new Set((await outbox()).map(o => o.key)), now = await loadAll(), have = new Map(now.media.map(m => [m.id, m]))
  for (const x of [...r.dives, ...r.sites, ...r.media]) tick(Date.parse(x.edited))
  const part = async (s: Store, rows: Row[], make: (x: Row) => any) => { const l = rows.filter(x => !wait.has(`${s}/${x.id}`)); for (const x of l) if (x.gone) await del(s, x.id, true); await putAll(s, l.filter(x => !x.gone).map(make), true) }
  await part('custom', r.sites, asSite); await part('dives', r.dives, x => bare(x) as Dive)
  await part('media', r.media, x => { const m = have.get(x.id); return { ...bare(x), full: m?.full ?? false, thumb: m?.thumb } as Media })
}

/** Primera vez con cuenta en este dispositivo: baja lo que hubiera, une repetidas y pone en cola el resto. */
async function adopt() {
  const r = await rpc<Reply>('sync', { changes: {}, since: 0 }), mine = await loadAll(), cloud = r.dives.filter(x => !x.gone).map(x => bare(x) as Dive), ids = new Set(cloud.map(d => d.id)), keys: string[] = []
  await apply(r)
  for (const d of mine.dives) {
    if (ids.has(d.id)) continue; const twin = cloud.find(c => isDuplicate(c, d)); if (!twin) { keys.push('dives/' + d.id); continue }
    const one = joined(twin, d), pics = mine.media.filter(m => m.diveId === d.id).map(m => ({ ...m, diveId: twin.id })); await putAll('dives', [one]); await putAll('media', pics); await del('dives', d.id, true)
  }
  const pics = new Set(r.media.map(x => x.id)); await enqueue([...keys, ...mine.custom.map(s => 'custom/' + s.id), ...mine.media.filter(m => !pics.has(m.id)).flatMap(m => ['media/' + m.id, 'blob/' + m.id])]); await putKv('rev', r.rev)
}

/** Copias ligeras: sube las que faltan en la nube y baja las que faltan aquí. Una a una y sin prisa. */
export async function photos(uid: string, onNew: (m: Media) => void) {
  for (const o of (await outbox()).filter(o => o.key.startsWith('blob/'))) {
    const id = o.key.slice(5), m = (await loadAll()).media.find(x => x.id === id); if (m) { const b = await light(m, m.kind === 'photo' ? await getBlob(id) : undefined).catch(() => undefined); if (b) { await putPhoto(uid, id, b); const now = (await loadAll()).media.find(x => x.id === id); if (now) { const n = { ...now, small: true }; await putAll('media', [n]); onNew(n) } } } await settle([o])
  }
  for (const m of (await loadAll()).media.filter(m => m.small && !m.thumb)) {
    const b = await getPhoto(uid, m.id).catch(() => undefined); if (!b) continue; const thumb = await thumbOf(b).catch(() => b), full = m.full || m.kind === 'photo'; if (full && !m.full) await putBlob(m.id, b)
    const now = (await loadAll()).media.find(x => x.id === m.id); if (now) { const n = { ...now, thumb, full }; await putAll('media', [n], true); onNew(n) }
  }
}

const PAGE = 150
export interface Synced { profile: Profile; friends: Friend[] }
/** Una vuelta completa: sube lo pendiente, baja lo nuevo y refresca a los amigos. */
export async function syncAll(uid: string, fresh: boolean): Promise<Synced> {
  if (fresh || await getKv('rev') === undefined) await adopt()
  const gone = (await outbox()).filter(o => o.gone && o.key.startsWith('media/')).map(o => o.key.slice(6)); let since = await getKv<number>('rev') ?? 0, last: Reply
  do { const list = (await outbox()).filter(o => !o.key.startsWith('blob/')).slice(0, PAGE); last = await push(list, since); await apply(last); since = Math.max(since, last.rev); await putKv('rev', since); if (list.length < PAGE) break } while (true)
  if (gone.length) await dropPhotos(uid, gone).catch(() => {})
  const old = (await loadAll()).friends, live = new Map(old.filter(f => f.live).map(f => [f.id, f])), list = await rpc<(Omit<Friend, 'dives' | 'at'> & { dives?: Dive[]; rev: number })[]>('friends_pull', { known: Object.fromEntries([...live].map(([k, f]) => [k, f.rev])) })
  const friends = list.map((f): Friend => ({ id: f.id, name: f.name, color: f.color, shown: f.shown, rev: f.rev, live: true, at: new Date().toISOString().slice(0, 10), dives: f.dives ?? live.get(f.id)?.dives ?? [] })), names = new Set(friends.map(f => f.name.toLowerCase()))
  // quien ya está en directo sustituye a la foto suelta de su diario que hubiera llegado por enlace
  for (const f of old) if (f.live ? !list.some(x => x.id === f.id) : names.has(f.name.toLowerCase())) await del('friends', f.id)
  await putAll('friends', friends); return { profile: last.profile, friends }
}
