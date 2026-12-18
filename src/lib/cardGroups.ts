import type { Species } from './data'
import { norm } from './geo'

const keys = new Map<string, string>(), ranks = new Map<string, number>(), ambiguous = new Set<string>()
const names = (s: Species) => [s.ca ?? s.es ?? s.en, s.es ?? s.en ?? s.ca, s.en ?? s.es ?? s.ca]
/** Construye componentes conexas por nombre mostrado y género. */
export function groupCards(all: Species[]) {
  keys.clear(); ranks.clear(); ambiguous.clear()
  const parent = all.map((_, i) => i), root = (i: number): number => parent[i] === i ? i : parent[i] = root(parent[i])
  const seen = new Map<string, number>(), genera = new Map<string, Set<string>>()
  all.forEach((s, i) => { const genus = norm(s.sci).split(' ')[0]; names(s).forEach((n, l) => { if (!n) return; const k = `${l}:${norm(n)}`, g = genera.get(k) ?? new Set<string>(); g.add(genus); genera.set(k, g); const kg = `${k}:${genus}`, j = seen.get(kg); if (j !== undefined) parent[root(i)] = root(j); else seen.set(kg, i) }) })
  for (const [k, g] of genera) if (g.size > 1) ambiguous.add(k)
  const groups = new Map<number, Species[]>()
  all.forEach((s, i) => { const r = root(i), a = groups.get(r) ?? []; a.push(s); groups.set(r, a) })
  for (const group of groups.values()) { const key = group.map(s => norm(s.sci)).sort()[0], rank = Math.max(...group.map(s => s.r ?? 0)); for (const s of group) { keys.set(norm(s.sci), key); ranks.set(norm(s.sci), rank) } }
  return [...groups.values()].filter(g => g.length > 1)
}
export const cardKey = (s: string) => keys.get(norm(s)) ?? norm(s)
export const cardRank = (s: Species) => ranks.get(norm(s.sci)) ?? s.r ?? 0
export const ambiguousCard = (s: Species, lang: 'ca' | 'es' | 'en') => { const i = ['ca', 'es', 'en'].indexOf(lang), n = names(s)[i]; return !!n && ambiguous.has(`${i}:${norm(n)}`) }
