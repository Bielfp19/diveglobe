/** Lee cuándo y dónde se grabó una foto o un vídeo, sin cargar el archivo entero en memoria. */
import { validCoord } from './geo'
export interface Meta { taken?: string; lat?: number; lon?: number }

const p2 = (n: number) => String(n).padStart(2, '0')
const utcParts = (d: Date) => `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}T${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}:${p2(d.getUTCSeconds())}`
const localParts = (d: Date) => utcParts(new Date(d.getTime() - d.getTimezoneOffset() * 60000))
const sane = (t?: string) => { const y = Number(t?.slice(0, 4)); return t && y >= 1990 && y <= new Date().getFullYear() + 1 ? t : undefined }

export async function photoMeta(f: Blob): Promise<Meta> {
  const { default: exifr } = await import('exifr')
  const x = await exifr.parse(await f.arrayBuffer(), { gps: true, reviveValues: false, pick: ['DateTimeOriginal', 'CreateDate', 'GPSLatitude', 'GPSLongitude', 'GPSLatitudeRef', 'GPSLongitudeRef'] } as any).catch(() => null)
  const m = String(x?.DateTimeOriginal ?? x?.CreateDate ?? '').match(/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/)
  return { taken: sane(m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}` : undefined), ...(validCoord(x?.latitude, x?.longitude) ? { lat: x.latitude, lon: x.longitude } : {}) }
}

interface Box { type: string; start: number; body: number; end: number }
/** De dónde se leen los bytes: un archivo del aparato o uno en la nube, a trozos. `size` puede no saberse (Infinity). */
export interface Src { size: number; get(a: number, b: number): Promise<ArrayBuffer> }
const fromBlob = (f: Blob): Src => ({ size: f.size, get: (a, b) => f.slice(a, b).arrayBuffer() })
/** Un archivo en la nube que deja pedir trozos (`Range`). */
export const fromUrl = (u: string): Src => ({ size: Infinity, get: async (a, b) => { const r = await fetch(u, { headers: { range: `bytes=${a}-${b - 1}` } }); if (r.status !== 206 && r.status !== 200) throw new Error('range'); const x = await r.arrayBuffer(); return r.status === 200 ? x.slice(a, b) : x } })
const view = async (f: Src, a: number, b: number) => new DataView(await f.get(a, Math.min(b, f.size)))
const four = (d: DataView, o: number) => String.fromCharCode(d.getUint8(o), d.getUint8(o + 1), d.getUint8(o + 2), d.getUint8(o + 3))
function boxes(d: DataView, from: number, to: number): Box[] {
  const out: Box[] = []
  for (let o = from; o + 8 <= to;) {
    let n = d.getUint32(o), h = 8; if (n === 1 && o + 16 <= to) { n = Number(d.getBigUint64(o + 8)); h = 16 } else if (n === 0) n = to - o
    if (n < h) break
    out.push({ type: four(d, o + 4), start: o, body: o + h, end: Math.min(o + n, to) }); o += n
  }
  return out
}
const find = (d: DataView, at: Box | undefined, ...path: string[]): Box | undefined => path.reduce<Box | undefined>((b, t) => b && boxes(d, b.body, b.end).find(x => x.type === t), at)
const iso6709 = (s: string) => { const m = s.match(/([+-]\d{1,2}\.\d+)([+-]\d{1,3}\.\d+)/); return m && validCoord(+m[1], +m[2]) ? { lat: +m[1], lon: +m[2] } : {} }

/** Primera posición con señal de la telemetría GoPro (GPMF). Bajo el agua no hay GPS: suele venir de la superficie. */
export function gpmfGps(d: DataView): { lat?: number; lon?: number; utc?: string } {
  let lat: number | undefined, lon: number | undefined
  const walk = (a: number, b: number) => {
    let scale: number[] = [], fix = 3, dop = 0
    for (let o = a; o + 8 <= b;) {
      const key = four(d, o), type = d.getUint8(o + 4), size = d.getUint8(o + 5), rep = d.getUint16(o + 6), len = size * rep, body = o + 8, next = body + Math.ceil(len / 4) * 4
      if (next > b + 3 || !/^[\w ]{4}$/.test(key)) return
      if (type === 0) walk(body, Math.min(b, body + len))
      else if (key === 'SCAL') scale = Array.from({ length: type === 0x6c || type === 0x4c ? len / 4 : len / 2 }, (_, i) => type === 0x6c || type === 0x4c ? d.getInt32(body + i * 4) : d.getInt16(body + i * 2))
      else if (key === 'GPSF' && len >= 4) fix = d.getUint32(body)
      else if (key === 'GPSP' && len >= 2) dop = d.getUint16(body) / 100
      else if ((key === 'GPS5' || key === 'GPS9') && lat === undefined && len >= 20) {
        for (let i = 0; i < rep && lat === undefined; i++) {
          const s = body + i * size, ok = key === 'GPS9' ? d.getUint16(s + size - 2) >= 2 : fix >= 2 && dop < 10
          const y = d.getInt32(s) / (scale[0] || 1e7), x = d.getInt32(s + 4) / (scale[1] || 1e7); if (ok && validCoord(y, x)) { lat = y; lon = x }
        }
      }
      o = next
    }
  }
  walk(0, d.byteLength); return { lat, lon }
}

export async function videoMeta(file: Blob | Src): Promise<Meta> {
  const f = file instanceof Blob ? fromBlob(file) : file; let moov: DataView | undefined
  for (let o = 0, k = 0; o + 8 <= f.size && k < 64; k++) { // recorre las cajas de primer nivel; `moov` puede ir al final
    const h = await view(f, o, o + 16); if (h.byteLength < 8) break; let n = h.getUint32(0); if (n === 1 && h.byteLength >= 16) n = Number(h.getBigUint64(8)); else if (n === 0) { if (!Number.isFinite(f.size)) break; n = f.size - o }
    if (n < 8) break
    if (four(h, 4) === 'moov') { if (n < 2e8) moov = await view(f, o, o + n); break }
    o += n
  }
  if (!moov) return {}
  const d = moov, root = boxes(d, 0, d.byteLength)[0], out: Meta = {}
  const text = new TextDecoder('latin1').decode(d.buffer as ArrayBuffer)
  const mvhd = find(d, root, 'mvhd'), secs = mvhd ? d.getUint8(mvhd.body) === 1 ? Number(d.getBigUint64(mvhd.body + 4)) : d.getUint32(mvhd.body + 4) : 0
  const tracks = root ? boxes(d, root.body, root.end).filter(b => b.type === 'trak') : []
  const gpmd = tracks.find(t => { const s = find(d, t, 'mdia', 'minf', 'stbl', 'stsd'); return s && s.body + 16 <= s.end && four(d, s.body + 12) === 'gpmd' })
  const gopro = !!gpmd || /GoPro|GPMF/.test(text)
  if (secs > 2082844800) { const t = new Date((secs - 2082844800) * 1000); out.taken = gopro ? utcParts(t) : localParts(t) } // GoPro escribe su hora local como si fuera UTC
  const apple = text.match(/(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)[+-]\d\d:?\d\d/); if (apple) out.taken = apple[1]
  const xyz = text.match(/[+-]\d{2}\.\d{3,}[+-]\d{3}\.\d{3,}/); if (xyz) Object.assign(out, iso6709(xyz[0]))
  if (out.lat === undefined && gpmd) {
    const st = find(d, gpmd, 'mdia', 'minf', 'stbl')!, sz = find(d, st, 'stsz'), co = find(d, st, 'stco'), c64 = find(d, st, 'co64'), sc = find(d, st, 'stsc')
    if (sz && (co || c64)) {
      const fixed = d.getUint32(sz.body + 4), chunks = d.getUint32((co ?? c64)!.body + 4), per = sc ? d.getUint32(sc.body + 12) || 1 : 1
      // en la nube cada trozo es una petición: se miran menos
      const far = !(file instanceof Blob), step = Math.max(1, Math.floor(chunks / (far ? 6 : 80))), first = far ? 4 : 20
      for (let i = 0; i < chunks; i += i < first ? 1 : step) {
        const at = co ? d.getUint32(co.body + 8 + i * 4) : Number(d.getBigUint64(c64!.body + 8 + i * 8)), n = fixed || d.getUint32(sz.body + 12 + Math.min(i * per, d.getUint32(sz.body + 8) - 1) * 4)
        if (!n || n > 5e6) continue
        const g = gpmfGps(await view(f, at, at + n)); if (g.lat !== undefined) { out.lat = g.lat; out.lon = g.lon; break }
      }
    }
  }
  return { ...out, taken: sane(out.taken) }
}
export const isVideo = (f: File) => /^video\//.test(f.type) || /\.(mp4|mov|lrv|m4v|360|webm)$/i.test(f.name)
export const isPhoto = (f: File) => !isVideo(f) && (/^image\//.test(f.type) || /\.(jpe?g|heic|heif|png|webp|gpr|avif)$/i.test(f.name))
export const readMeta = (f: File): Promise<Meta> => (isVideo(f) ? videoMeta(f) : photoMeta(f)).catch(() => ({}))
