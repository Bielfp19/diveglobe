/** Lugares geográficos: Photon (OpenStreetMap). El texto buscado se envía a photon.komoot.io. */
export interface Place { name: string; detail: string; lat: number; lon: number; zoom: number }
const ZOOM: Record<string, number> = { country: 5, state: 7, region: 7, county: 9, island: 11, city: 11.5, town: 12, village: 12.5, sea: 5, ocean: 3, bay: 13, beach: 13.5, cape: 13, islet: 13.5, archipelago: 8, peninsula: 10 }
export async function findPlaces(q: string, near: [number, number] | null, signal: AbortSignal): Promise<Place[]> {
  const p = new URLSearchParams({ q, limit: '12' }); if (near) { p.set('lat', near[0].toFixed(2)); p.set('lon', near[1].toFixed(2)); p.set('location_bias_scale', '0.2') }
  const r = await fetch(`https://photon.komoot.io/api/?${p}`, { signal }); if (!r.ok) return []
  const seen = new Set<string>()
  return ((await r.json()).features as any[]).flatMap(f => {
    const a = f.properties, [lon, lat] = f.geometry.coordinates; if (!a.name || !['place', 'natural', 'boundary', 'waterway', 'leisure', 'tourism', 'water'].includes(a.osm_key) || ['house', 'hotel', 'guest_house', 'apartment', 'hostel', 'pitch', 'playground', 'tree'].includes(a.osm_value)) return []
    const detail = [a.city !== a.name && a.city, a.state !== a.name && a.state, a.country !== a.name && a.country].filter(Boolean).slice(0, 2).join(', '), k = `${a.name}|${detail}`; if (seen.has(k)) return []; seen.add(k)
    let zoom = ZOOM[a.osm_value] ?? ZOOM[a.type] ?? 12.5
    if (a.extent) { const w = Math.max(Math.abs(a.extent[2] - a.extent[0]), Math.abs(a.extent[1] - a.extent[3]) * 1.4, .004); zoom = Math.min(14, Math.max(3, Math.log2(360 / w) + .6)) }
    return [{ name: a.name, detail, lat, lon, zoom }]
  }).slice(0, 5)
}
