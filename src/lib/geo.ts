export const norm = (s: string) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/['’`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

export function km(aLat: number, aLon: number, bLat: number, bLon: number) {
  const r = Math.PI / 180, dLat = (bLat - aLat) * r, dLon = (bLon - aLon) * r
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(dLon / 2) ** 2
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** Notación de carta náutica: 42°02.8′N 3°13.4′E */
export function chartCoords(lat: number, lon: number) {
  const f = (v: number, p: string, n: string) => {
    let d = Math.floor(Math.abs(v)), m = Math.round((Math.abs(v) - d) * 600) / 10
    if (m === 60) { d++; m = 0 }
    return `${d}°${m.toFixed(1).padStart(4, '0')}′${v < 0 ? n : p}`
  }
  return `${f(lat, 'N', 'S')} ${f(lon, 'E', 'W')}`
}

/** Arco de círculo máximo, con longitudes continuas para cruzar el antimeridiano. */
export function greatCircle(a: [number, number], b: [number, number]): [number, number][] {
  const r = Math.PI / 180, v = ([lon, lat]: [number, number]) => [Math.cos(lat * r) * Math.cos(lon * r), Math.cos(lat * r) * Math.sin(lon * r), Math.sin(lat * r)]
  const p = v(a), q = v(b), w = Math.acos(Math.max(-1, Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2])))
  if (w < 1e-6) return [a, b]
  const n = Math.max(2, Math.ceil(w / r / 2)), out: [number, number][] = []
  for (let i = 0; i <= n; i++) {
    const s = Math.sin((1 - i / n) * w) / Math.sin(w), t = Math.sin((i / n) * w) / Math.sin(w)
    const [x, y, z] = [0, 1, 2].map(k => s * p[k] + t * q[k])
    let lon = Math.atan2(y, x) / r; const prev = out.at(-1)?.[0]
    if (prev !== undefined) { while (lon - prev > 180) lon -= 360; while (lon - prev < -180) lon += 360 }
    out.push([lon, Math.atan2(z, Math.hypot(x, y)) / r])
  }
  return out
}
export const validCoord = (lat?: number, lon?: number) => lat !== undefined && lon !== undefined && Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && !(lat === 0 && lon === 0)

/** Centro de la mayor concentración de puntos. */
export function heart<T extends { lat: number; lon: number }>(sites: T[]): T {
  let best = sites[0], top = -1
  const step = Math.ceil(sites.length / 60)
  for (let i = 0; i < sites.length; i += step) {
    const a = sites[i], n = sites.filter(b => Math.abs(a.lat - b.lat) < 4 && km(a.lat, a.lon, b.lat, b.lon) < 300).length
    if (n > top) { top = n; best = a }
  }
  return best
}
