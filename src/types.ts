export type Tier = 'dive' | 'survey' | 'feature' | 'diveboard' | 'custom'
export interface Site {
  id: string; name: string; lat: number; lon: number; tier: Tier; type: string | null; cc: string
  depth: number | null; diff: number; src: string; alt: string[]; web?: string; wiki?: string
  surveys?: number; approx?: boolean; also: string[]; days?: number; sp?: [string, number][]
}
export interface Dive {
  id: string; date: string; name: string; lat?: number; lon?: number; siteId?: string
  maxDepth?: number; duration?: number; temp?: number; buddy?: string; notes?: string
  species: string[]; source: 'uddf' | 'subsurface' | 'fit' | 'csv' | 'manual'
}
