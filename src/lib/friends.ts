import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate'
import type { Dive, Site } from '../types'
import type { Species } from './data'
import { km, norm, validCoord } from './geo'

export interface Me { id: string; name: string }
/** `at` es el día en que hizo el enlace: su diario es una foto de ese momento. Con `live` tiene cuenta y se actualiza solo. */
export interface Friend { id: string; name: string; at: string; color: string; photo?: string; shown: boolean; dives: Dive[]; live?: boolean; rev?: number }
export const COLORS = ['#ff9ac1', '#b8f06a', '#c9a8ff', '#ffb066', '#ffffff', '#ff6f6f']
export const LINK_MAX = 12000

type Row = [date: string, site: string | 0, name: string | 0, lat: number, lon: number, depth: number, min: number, species: number[]]
const b64 = (u: Uint8Array) => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') }

/** Lo que viaja: fecha, lugar, profundidad, minutos y animales. Ni notas, ni compañero, ni fotos, ni perfil. */
export function encodeDiary(me: Me, dives: Dive[], byId: Map<string, Site>, find: (n: string) => Species, today = new Date().toISOString().slice(0, 10)) {
  const dict: (number | string)[] = [], at = new Map<string, number>()
  const word = (n: string) => { const s = find(n), v = s.id || n, k = String(v); if (!at.has(k)) { at.set(k, dict.length); dict.push(v) } return at.get(k)! }
  const r3 = (x?: number) => x === undefined ? 0 : Math.round(x * 1e3) / 1e3
  const rows = [...dives].sort((a, b) => a.date.localeCompare(b.date)).map((d): Row => {
    const site = d.siteId ? byId.get(d.siteId) : undefined, open = site && site.tier !== 'custom'
    return [d.date.slice(0, 10).replace(/-/g, ''), open ? site.id : 0, open && (!d.name || d.name === site.name) ? 0 : d.name || site?.name || 0, r3(d.lat ?? site?.lat), r3(d.lon ?? site?.lon), d.maxDepth ?? 0, d.duration ?? 0, [...new Set(d.species.map(word))]]
  })
  return b64(deflateSync(strToU8(JSON.stringify({ v: 1, i: me.id, n: me.name, t: today, s: dict, d: rows })), { level: 9 }))
}

const str = (x: unknown, max: number) => typeof x === 'string' ? x.slice(0, max) : '', num = (x: unknown, max: number) => typeof x === 'number' && x > 0 && x <= max ? x : undefined
/** Lee un enlace o un archivo ajeno. Todo se comprueba: viene de fuera. */
export function decodeDiary(code: string, byId: Map<string, Site>, sci: (id: number) => string | undefined): Omit<Friend, 'color' | 'shown'> | null {
  if (!/^[\w-]{10,600000}$/.test(code)) return null
  try {
    const raw = atob(code.replace(/-/g, '+').replace(/_/g, '/')), j = JSON.parse(strFromU8(inflateSync(Uint8Array.from(raw, c => c.charCodeAt(0)), { out: new Uint8Array(6e6) })))
    const id = str(j.i, 60), name = str(j.n, 40).trim(); if (j.v !== 1 || !/^[\w-]{6,60}$/.test(id) || !name || !Array.isArray(j.d) || !Array.isArray(j.s)) return null
    const dict = j.s.slice(0, 8000).map((x: unknown) => typeof x === 'number' ? sci(x) ?? '' : str(x, 80))
    const dives = j.d.slice(0, 6000).flatMap((r: any, i: number): Dive[] => {
      const m = Array.isArray(r) && /^(\d{4})(\d\d)(\d\d)$/.exec(str(r[0], 8)); if (!m || Number.isNaN(Date.parse(`${m[1]}-${m[2]}-${m[3]}`))) return []
      const site = byId.get(str(r[1], 80)), ok = validCoord(r[3], r[4]) && typeof r[3] === 'number' && typeof r[4] === 'number'
      return [{ id: `${id}:${i}`, date: `${m[1]}-${m[2]}-${m[3]}`, name: str(r[2], 120) || site?.name || '', siteId: site?.id, lat: ok ? r[3] : site?.lat, lon: ok ? r[4] : site?.lon, maxDepth: num(r[5], 400), duration: num(r[6], 2000), species: Array.isArray(r[7]) ? [...new Set<string>(r[7].map((k: number) => dict[k]).filter(Boolean))] : [], source: 'manual' }]
    })
    return { id, name, at: /^\d{4}-\d\d-\d\d$/.test(j.t) ? j.t : new Date().toISOString().slice(0, 10), dives }
  } catch { return null }
}
export const inviteIn = (hash: string) => hash.match(/^#amic=([\w-]+)$/)?.[1]
export const inviteUrl = (code: string) => `${location.origin}${location.pathname}#amic=${code}`

export interface Spot { key: string; name: string; lat?: number; lon?: number; site?: Site; mine: Dive[]; theirs: Dive[] }
/** Junta los dos diarios por lugar: el mismo punto, o a menos de 400 m. */
export function compare(mine: Dive[], theirs: Dive[], byId: Map<string, Site>) {
  const spots: Spot[] = []
  const put = (d: Dive, side: 'mine' | 'theirs') => {
    const site = d.siteId ? byId.get(d.siteId) : undefined, lat = d.lat ?? site?.lat, lon = d.lon ?? site?.lon, name = site?.name ?? d.name
    let s = spots.find(x => site ? x.site?.id === site.id : false)
    s ??= lat === undefined ? spots.find(x => !!name && norm(x.name) === norm(name)) : spots.filter(x => x.lat !== undefined && Math.abs(x.lat - lat) < .004 && km(x.lat, x.lon!, lat, lon!) < .4 && (!site || !x.site)).sort((a, b) => km(a.lat!, a.lon!, lat, lon!) - km(b.lat!, b.lon!, lat, lon!))[0]
    if (!s) spots.push(s = { key: site?.id ?? `${name}|${lat}|${lon}`, name, lat, lon, site, mine: [], theirs: [] })
    s.site ??= site; s[side].push(d)
  }
  mine.forEach(d => put(d, 'mine')); theirs.forEach(d => put(d, 'theirs'))
  const both = spots.filter(s => s.mine.length && s.theirs.length), days = (s: Spot) => { const a = new Set(s.mine.map(d => d.date.slice(0, 10))); return [...new Set(s.theirs.map(d => d.date.slice(0, 10)))].filter(x => a.has(x)).sort() }
  const n = (k: 'mine' | 'theirs') => (a: Spot, b: Spot) => b[k].length - a[k].length
  return { both: both.map(s => ({ ...s, same: days(s) })).sort((a, b) => b.same.length - a.same.length || b.mine.length + b.theirs.length - a.mine.length - a.theirs.length), onlyMine: spots.filter(s => !s.theirs.length).sort(n('mine')), onlyTheirs: spots.filter(s => !s.mine.length).sort(n('theirs')) }
}
