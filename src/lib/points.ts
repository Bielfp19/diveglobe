/** Lo que devuelve el servidor de los puntos (supabase/migrations/20261220120000_puntos.sql). Las cuentas las hace él. */
export interface Score { points: number; dives: number; scored: number; zones: number; countries: number; missions: number; unverified: number; home?: string }
export interface Mine { all: Score; verified: Score; ranking: boolean | null }
export interface Pal extends Score { id: string; name: string; color: string; photo?: string; me: boolean }
export interface Row { rank: number; name: string; color: string; photo?: string; points: number; missions: number; me: boolean }
export interface World { total: number; shown: boolean | null; top: Row[]; near: Row[]; rank?: number; would?: number; home?: string; homeRank?: number; homeTotal?: number }
export interface Board { mine: Mine; friends: Pal[]; world: World }
/** Los puntos de este año y los de siempre, con la hora en que se pidieron. */
export interface Points { year: number; now: Board; ever: Board; at: number }

export const POINTS = { dive: 1, zone: 3, country: 10, mission: 10 } as const
