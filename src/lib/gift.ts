export interface GiftData { n: string; f?: string; m?: string }
export const encodeGift = (g: GiftData) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(g)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
export function decodeGift(hash: string): GiftData | null {
  const m = hash.match(/^#regal=([\w-]+)$/); if (!m) return null
  try {
    const raw = atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), g = JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, c => c.charCodeAt(0))))
    const cut = (x: unknown, n: number) => typeof x === 'string' && x ? x.slice(0, n) : undefined, n = cut(g?.n, 60)
    return n ? { n, f: cut(g.f, 60), m: cut(g.m, 600) } : null
  } catch { return null }
}
