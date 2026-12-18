import { cardKey, cardRank } from './cardGroups'
import type { Dive, Media } from '../types'
import type { Fauna, Species } from './data'


/** Niveles de rareza, de común a legendario. Se calculan en scripts/data/rarity.py. */
/** Cuenta de los raros de verdad, de más a menos: «2 llegendaris, 1 èpic». */
export const tally = (sp: Species[], t: (k: 'r_ultra' | 'r_epic' | 'r_legend' | 'p_ultra' | 'p_epic' | 'p_legend') => string) => ([[4, 'legend'], [3, 'epic'], [2, 'ultra']] as const).flatMap(([r, k]): [number, string][] => { const n = sp.filter(s => rarity(s) === r).length; return n ? [[n, n === 1 ? t(`r_${k}`).toLowerCase() : t(`p_${k}`)]] : [] })
export const RARE = ['r_common', 'r_rare', 'r_ultra', 'r_epic', 'r_legend'] as const
export const rarity = (s: Species) => cardRank(s)
export const keyOf = (s: Species) => cardKey(s.sci)
/** `ok`: verificado, porque sale en una foto o un vídeo tuyo. Sin verificar se ve en blanco y negro y no combate. */
export interface Got { sp: Species; n: number; first: Dive; last: Dive; ok: boolean }

/** Los animales que salen en tus fotos o vídeos: reconocidos en ellos o marcados por ti en un momento.
 *  Con `gift`, también los de las inmersiones regaladas que quien las regaló tiene verificados (`lent`: marca del regalo → nombres). */
export function proof(media: Media[], find: (n: string) => Species, gift?: { dives: Dive[]; lent: Record<string, string[]> }): Set<string> {
  const out = new Set<string>(); for (const m of media) { for (const n of m.seen ?? []) out.add(keyOf(find(n))); for (const [, n] of m.marks ?? []) out.add(keyOf(find(n))) }
  const marks = Object.entries(gift?.lent ?? {}); if (!marks.length) return out
  for (const d of gift!.dives) { const l = marks.find(([k]) => d.id.startsWith(k))?.[1]; if (!l) continue; const ok = new Set(l.map(n => keyOf(find(n)))); for (const n of d.species) { const k = keyOf(find(n)); if (ok.has(k)) out.add(k) } }
  return out
}

/** Los cromos que tienes: uno por animal visto, con las veces que lo has visto y la primera.
 *  Con `proven` se sabe cuáles están verificados; sin él (el diario de un amigo, que no trae fotos) cuentan todos como verificados. */
export function collect(dives: Dive[], find: (n: string) => Species, proven?: Set<string>): Map<string, Got> {
  const out = new Map<string, Got>()
  for (const d of [...dives].sort((a, b) => a.date.localeCompare(b.date))) for (const [k, sp] of new Map(d.species.map(n => { const s = find(n); return [keyOf(s), s] as const }))) {
    const g = out.get(k); if (g) { g.n++; g.last = d } else out.set(k, { sp, n: 1, first: d, last: d, ok: proven ? proven.has(k) : true })
  }
  return out
}

/** Lo ya avisado de cada cromo: 'u' conseguido sin verificar, 'v' verificado. */
export type Told = Record<string, 'u' | 'v'>
/** Cromo que hay que enseñar: nuevo (verificado o no) o que acaba de verificarse (`up`). */
export interface Won { sp: Species; ok: boolean; up?: boolean }
/** Qué avisar. Cada cromo se avisa una vez al conseguirlo y otra, como mucho, al verificarse; nunca más.
 *  Borrar la foto o la inmersión no hace olvidar lo avisado. `told` se actualiza aquí mismo. */
export function tell(told: Told, now: Map<string, Got>): Won[] {
  const out: Won[] = []
  for (const [k, g] of now) {
    for (const old of Object.keys(told)) { const canonical = cardKey(old); if (canonical !== old) { if (told[old] === 'v' || !told[canonical]) told[canonical] = told[old]; delete told[old] } }
    const was = told[k]; if (was === 'v' || (was === 'u' && !g.ok)) continue
    told[k] = g.ok ? 'v' : 'u'; if (g.sp.id) out.push({ sp: g.sp, ok: g.ok, ...(was === 'u' && { up: true }) })
  }
  return out
}
export const byRarity = (a: Species, b: Species) => rarity(b) - rarity(a) || a.sci.localeCompare(b.sci)

export const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0 }
export const dice = (seed: number) => () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }

/** Un sobre para la pizarra: nueve animales de la zona, de fácil a rarísimo. Primero los que faltan; dentro de cada nivel pesa lo que se ven aquí. */
const MIX = [4, 2, 1, 1, 1]
/** Reparte sin repetir: dentro de lo pedido pesa lo que se ve aquí, y se evita llenarlo de un solo grupo. */
function dealer(list: Fauna['list'], have: { has(k: string): boolean }, seed: number) {
  const roll = dice(seed), groups = new Map<string, number>(), out: Species[] = []
  const pool = list.filter(x => x.sp.photo).map(x => ({ sp: x.sp, w: Math.sqrt(x.n) * (have.has(keyOf(x.sp)) ? .04 : 1) }))
  const draw = (ok: (s: Species) => boolean) => {
    const c = pool.filter(x => ok(x.sp) && !out.some(s => keyOf(s) === keyOf(x.sp))), w = (x: typeof c[0]) => x.w / (1 + 2 * (groups.get(x.sp.group) ?? 0)), sum = c.reduce((s, x) => s + w(x), 0); if (!c.length) return false
    let r = roll() * sum; const hit = c.find(x => (r -= w(x)) <= 0) ?? c.at(-1)!; out.push(hit.sp); groups.set(hit.sp.group, (groups.get(hit.sp.group) ?? 0) + 1); return true
  }
  return { out, draw }
}
export function pack(list: Fauna['list'], have: { has(k: string): boolean }, seed: number, size = 9): Species[] {
  const { out, draw } = dealer(list, have, seed)
  for (let tier = 4; tier >= 0; tier--) for (let i = 0; i < MIX[tier]; i++) draw(s => rarity(s) === tier)
  while (out.length < size && draw(() => true));
  return out.slice(0, size).sort((a, b) => rarity(a) - rarity(b))
}

/** La misión de una inmersión: seis animales del punto para buscar bajo el agua, 3 comunes, 2 raros y 1 de los más raros.
 *  No depende de lo que ya tienes, así que es siempre la misma para la misma inmersión, en cualquier aparato. */
export const QUEST = 6
/** La inmersión ya está hecha y subida: viene de un ordenador de buceo, lleva profundidad, tiempo o perfil, o tiene fotos o vídeos.
 *  Hasta entonces los cromos de su sobre no se pueden marcar como encontrados: primero se baja, después se cuenta. */
export const logged = (d: Dive, media: Media[] = []) => d.source !== 'manual' || !!d.maxDepth || !!d.duration || !!d.profile?.length || media.some(m => m.diveId === d.id)
/** Sin sobre en cuevas, cenotes y lagos: la fauna de alrededor es la del mar de al lado y engañaría. */
export const questy = (site: { type: string | null; name: string }) => site.type !== 'cave' && site.type !== 'lake' && !/cenote|cueva|cave|grotta|lago|lake|quarry|cantera/i.test(site.name)
/** Los seis del sobre: solo animales que se mueven (los fijos al fondo ya los apunta quien quiera). Tres comunes, dos raros y uno más raro. */
export function mission(list: Fauna['list'], seed: number): Species[] {
  const { out, draw } = dealer(list.filter(x => !x.sp.f), { has: () => false }, seed)
  for (let i = 0; i < 3; i++) draw(s => rarity(s) === 0)
  for (let i = 0; i < 2; i++) draw(s => rarity(s) === 1)
  draw(s => rarity(s) >= 2)
  while (out.length < QUEST && draw(() => true));
  return out.slice(0, QUEST).sort((a, b) => rarity(a) - rarity(b))
}
