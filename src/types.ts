export type Tier = 'dive' | 'survey' | 'feature' | 'diveboard' | 'custom'
export interface Site {
  id: string; name: string; lat: number; lon: number; tier: Tier; type: string | null; cc: string
  depth: number | null; diff: number; src: string; alt: string[]; web?: string; wiki?: string
  surveys?: number; approx?: boolean; also: string[]; days?: number; sp?: [string, number][]
  /** Población más cercana y su región (vacío: ninguna a menos de 30 km). Se calcula al cargar, no se guarda. */
  town?: string; region?: string
}
export interface DiveTank { oxygen?: number; helium?: number; volume?: number; startPressure?: number; endPressure?: number; workPressure?: number; usedVolume?: number; sac?: number; gasUse?: string }
export interface DiveGas { oxygen?: number; helium?: number; gasUse?: string }
export interface DiveComputer { computer?: string; serial?: string; firmware?: string }
export interface DiveStop { at?: number; stopDepth?: number; stopTime?: number }
/** Magnitudes métricas; las paradas son las indicadas por el ordenador. */
export interface DiveAdvanced {
  sacBar?: number; sac?: number; rmv?: number; tankCount?: number
  model?: string; gfLow?: number; gfHigh?: number; ceiling?: number; cnsStart?: number; cnsEnd?: number; cns?: number; otu?: number; surfaceInterval?: number
  avgDepth?: number; minTemp?: number; maxTemp?: number; surfaceTemp?: number; airTemp?: number; visibility?: number; visibilityRating?: number; current?: string; waves?: string; weather?: string; altitude?: number; waterType?: string; density?: number; surfacePressure?: number; maxAscent?: number; maxDescent?: number
  mode?: string; suit?: string; sampleInterval?: number; diveNumber?: number
  tanks?: DiveTank[]; gases?: DiveGas[]; computers?: DiveComputer[]; stops?: DiveStop[]
}
export interface Dive {
  id: string; date: string; name: string; lat?: number; lon?: number; siteId?: string
  maxDepth?: number; duration?: number; temp?: number; buddy?: string; notes?: string
  /** Datos adicionales de la inmersión; el lastre se guarda en kg. */
  extra?: { weight?: number; adv?: DiveAdvanced; [key: string]: unknown }
  species: string[]; source: 'uddf' | 'subsurface' | 'fit' | 'csv' | 'manual'
  /** Perfil: [segundo, metros], reducido a unas 240 muestras. */
  profile?: [number, number][]
  /** Solo al importar: el archivo no trae la hora del sitio y se ha puesto la de este aparato. */
  deviceTime?: boolean
  /** Minutos que se corrige el reloj de la cámara al revivirla. */
  shift?: number
}
/** Foto o vídeo. El original vive en el almacén `blobs` con el mismo id; `full` dice si se pudo guardar. */
export interface Media {
  id: string; kind: 'photo' | 'video'; name: string; size: number; thumb?: Blob; full: boolean
  siteId?: string; diveId?: string; lat?: number; lon?: number
  /** Hora local de la cámara, sin zona: 2026-05-12T10:31:00 */
  taken?: string
  /** Hay copia ligera en la nube; `driveId`, el original en el Drive de su dueño. */
  small?: boolean; driveId?: string
  /** Animales reconocidos en ella. Vacío: ya se ha mirado y no sale ninguno. */
  seen?: string[]
  /** En qué segundo sale cada animal marcado (en las fotos, 0). */
  marks?: [number, string][]
  /** El original vive en un enlace compartido de Google Fotos o de GoPro. */
  link?: Link
}
/** `share`: el enlace compartido; `item`: el elemento dentro; `pic`: su imagen en la nube.
 *  `kept`: hay copia de poca calidad en nuestra nube por si el enlace se rompe (la foto a 1.600 px en `media`, el vídeo a 360p en `clips`). */
export interface Link { from: 'gphotos' | 'gopro'; share: string; item: string; pic: string; dur?: number; kept?: boolean }
