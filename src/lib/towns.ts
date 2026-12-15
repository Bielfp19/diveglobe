import type { Site } from '../types'
import { km } from './geo'

/* De qué población es cada punto: «Canyon · Dahab». Datos de GeoNames (CC BY 4.0), ya recortados a lo que hay cerca de los puntos
   (scripts/data/build_towns.py). La región solo sirve para buscar: viene en inglés y no se enseña. */
export interface Towns { r: string[]; t: [name: string, region: number, lat: number, lon: number, pop: number][] }
/** Más allá, el punto no es «de» esa población. */
export const REACH = 30
const cell = (a: number, b: number) => `${Math.floor(a * 4)}_${Math.floor(b * 4)}`
/** Cerca y, a igual distancia, la más grande (la misma cuenta que en build_towns.py). */
const score = (k: number, pop: number) => k - 4 * Math.log10(pop + 10)

let grid: Map<string, number[]> | null = null, data: Towns | null = null
/** Prepara la búsqueda por casillas. */
export function setTowns(d: Towns) { data = d; grid = new Map(); d.t.forEach((t, i) => { const k = cell(t[2], t[3]), a = grid!.get(k); if (a) a.push(i); else grid!.set(k, [i]) }) }
/** La población de una posición, si hay alguna a menos de REACH km. */
export function townAt(lat: number, lon: number): { name: string; region: string } | undefined {
  if (!grid || !data) return undefined; let best = -1, bv = Infinity; const y = Math.floor(lat * 4), x = Math.floor(lon * 4)
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const i of grid.get(`${y + a}_${x + b}`) ?? []) { const t = data.t[i], k = km(lat, lon, t[2], t[3]); if (k > REACH) continue; const v = score(k, t[4]); if (v < bv) { bv = v; best = i } }
  return best < 0 ? undefined : { name: data.t[best][0], region: data.r[data.t[best][1]] }
}
/** Pone la población a cada punto que aún no la tenga. */
export function placeTowns(sites: Site[]) { if (grid) for (const s of sites) if (s.town === undefined) { const t = townAt(s.lat, s.lon); s.town = t?.name ?? ''; s.region = t?.region ?? '' } }
