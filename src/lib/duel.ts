import type { Species } from './data'
import { kind, kindOf } from './critters'
import { keyOf, rarity } from './cards'

/* El combate en un punto: cada uno lleva cinco animales de su colección. Puntúa lo que vive allí (más cuanto menos se ve),
   las fotos propias y lo que se come al equipo contrario. Todo sale de una función pura: los dos aparatos llegan al mismo resultado. */
export const TEAM = 5
export interface Pick { sci: string; photo?: boolean }
export interface Piece { sci: string; pts: number; here: number; photo: boolean; ate?: string; eatenBy?: string }
export interface Score { pieces: Piece[]; total: number }
/** La fauna del punto el día del reto: [nombre científico, observaciones]. */
export type Fauna = [string, number][]

export type Broken = 'dup' | 'legend' | 'epic' | 'group' | 'many'
/** Reglas del equipo: sin repetir, como mucho 1 legendario, 2 entre épicos y legendarios y 3 del mismo grupo. */
export function broken(team: Species[]): Broken | null {
  if (team.length > TEAM) return 'many'
  if (new Set(team.map(keyOf)).size < team.length) return 'dup'
  if (team.filter(s => rarity(s) >= 4).length > 1) return 'legend'
  if (team.filter(s => rarity(s) >= 3).length > 2) return 'epic'
  const g = new Map<string, number>(); for (const s of team) g.set(s.group, (g.get(s.group) ?? 0) + 1)
  return [...g.values()].some(n => n > 3) ? 'group' : null
}

/** «Tria per mi»: los que más suman aquí, de más a menos, saltándose los que rompen una regla. */
export function autoTeam(deck: Species[], worth: (sp: Species) => number): Species[] {
  const out: Species[] = []
  for (const sp of [...deck].sort((a, b) => worth(b) - worth(a) || rarity(b) - rarity(a) || a.sci.localeCompare(b.sci))) { if (out.length >= TEAM) break; if (!broken([...out, sp])) out.push(sp) }
  return out
}

/** Vive aquí: de 1 (lo que más se ve) a 5 (lo que casi nunca se ve). Si no consta, 0. */
export function homePoints(sci: string, fauna: Fauna): number {
  const k = keyOf({ sci } as Species), hit = fauna.find(([n]) => keyOf({ sci: n } as Species) === k); if (!hit) return 0
  const less = fauna.filter(([, n]) => n < hit[1]).length; return 5 - Math.min(4, Math.floor(less / fauna.length * 5))
}

// ───────────── quién se come a quién ─────────────
const CAT: Record<string, string> = {}
const put = (cat: string, kinds: string) => { for (const k of kinds.split(' ')) CAT[k] = cat }
put('fish', 'oval banded wrasse disc angel anthias grouper jack tuna barracuda goby rock puffer box clown parrot lion mola flat frog pipe eel horse dragon')
put('shark', 'shark hammer zebra whaleshark'); put('ray', 'manta eagle sting torpedo'); put('warm', 'dolphin orca whale hump seal penguin'); put('turtle', 'turtle')
put('ceph', 'octopus squid'); put('crust', 'crab lobster clawed shrimp'); put('shell', 'snail clam'); put('jelly', 'jelly'); put('spiny', 'urchin star cucumber')
put('reef', 'fan branch brain anemone sponge tunicate feather'); put('snake', 'snake'); put('slug', 'aeolid dorid')
/** Venenosos, espinosos o que saben fatal: no se los come nadie. */
export const SAFE = new Set(['lion', 'rock', 'puffer', 'box', 'snake', 'aeolid', 'dorid'])
/** Lo que se come a lo que es más pequeño que él; lo que pace (coral, medusas, erizos, conchas) no mira el tamaño. */
const GRAZE = new Set(['shell', 'jelly', 'spiny', 'reef'])
const DIET: Record<string, string> = {
  shark: 'fish ray ceph turtle warm', hammer: 'fish ray ceph', zebra: 'fish crust shell ceph', orca: 'fish shark ray warm turtle ceph', dolphin: 'fish ceph', seal: 'fish ceph crust', penguin: 'fish ceph crust',
  tuna: 'fish ceph', jack: 'fish ceph', barracuda: 'fish ceph', grouper: 'fish crust ceph', eel: 'fish crust ceph', lion: 'fish crust', rock: 'fish crust', frog: 'fish crust', flat: 'fish crust',
  squid: 'fish crust', octopus: 'crust shell', sting: 'crust shell', eagle: 'crust shell', torpedo: 'fish crust shell', turtle: 'jelly reef', mola: 'jelly', puffer: 'crust shell spiny',
  parrot: 'reef', angel: 'reef', star: 'shell reef', crab: 'shell', lobster: 'shell', clawed: 'shell', wrasse: 'crust',
}
/** Comen plancton aunque se dibujen como sus parientes cazadores: las anguilas jardineras no son morenas. */
const PLANKTON = /^(Heteroconger|Gorgasia|Rhincodon|Cetorhinus|Megachasma|Mobula|Manta)\b/
/** ¿`a` se come a `b`? */
export function eats(a: Species, b: Species): boolean {
  const ka = kindOf(a, true), kb = kindOf(b, true), cat = CAT[kb]; if (!cat || SAFE.has(kb) || keyOf(a) === keyOf(b) || PLANKTON.test(a.sci) || !DIET[ka]?.split(' ').includes(cat)) return false
  return GRAZE.has(cat) || kind(kb).size * 1.15 <= kind(ka).size
}

/** El combate. Cazan primero los grandes; a quien se comen ya no caza. Cada uno se come como mucho a uno: el que más puntos daría. */
export function fight(a: Pick[], b: Pick[], fauna: Fauna, find: (sci: string) => Species): [Score, Score] {
  type P = Piece & { sp: Species; side: 0 | 1 }
  const make = (l: Pick[], side: 0 | 1): P[] => l.map(x => { const sp = find(x.sci), here = homePoints(x.sci, fauna); return { sci: x.sci, sp, side, here, photo: !!x.photo, pts: here + (x.photo ? 1 : 0) } })
  const all = [...make(a, 0), ...make(b, 1)], size = (p: P) => kind(kindOf(p.sp)).size
  for (const p of [...all].sort((x, y) => size(y) - size(x) || x.side - y.side || x.sci.localeCompare(y.sci))) {
    if (p.eatenBy) continue
    const prey = all.filter(q => q.side !== p.side && !q.eatenBy && eats(p.sp, q.sp)).sort((x, y) => y.pts - x.pts || size(y) - size(x) || x.sci.localeCompare(y.sci))[0]
    if (prey) { prey.eatenBy = p.sci; p.ate = prey.sci }
  }
  const score = (side: 0 | 1): Score => { const pieces = all.filter(p => p.side === side).map(({ sp, side: _, ...p }) => ({ ...p, pts: p.eatenBy ? 0 : p.pts + (p.ate ? 2 : 0) })); return { pieces, total: pieces.reduce((s, p) => s + p.pts, 0) } }
  return [score(0), score(1)]
}
