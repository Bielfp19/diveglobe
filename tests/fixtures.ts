/** Archivos mínimos con metadatos reales: JPEG con EXIF y MP4 con telemetría GoPro. */
const enc = new TextEncoder(), cat = (...a: (Uint8Array | number[])[]) => { const n = a.reduce((s, x) => s + x.length, 0), o = new Uint8Array(n); let i = 0; for (const x of a) { o.set(x, i); i += x.length } return o }
const u32 = (n: number) => { const b = new Uint8Array(4); new DataView(b.buffer).setInt32(0, n | 0); return b }, u16 = (n: number) => [n >> 8 & 255, n & 255]
const box = (t: string, ...b: (Uint8Array | number[])[]) => { const c = cat(...b); return cat(u32(c.length + 8), enc.encode(t), c) }
const klv = (k: string, type: string, size: number, rep: number, d: Uint8Array) => cat(enc.encode(k), [type ? type.charCodeAt(0) : 0, size], u16(rep), d, new Uint8Array((4 - d.length % 4) % 4))

export function gpmf(lat: number, lon: number, fix = 3) {
  const strm = cat(klv('GPSF', 'L', 4, 1, u32(fix)), klv('GPSP', 'S', 2, 1, new Uint8Array(u16(180))), klv('SCAL', 'l', 4, 5, cat(u32(1e7), u32(1e7), u32(1000), u32(1000), u32(100))), klv('GPS5', 'l', 20, 1, cat(u32(Math.round(lat * 1e7)), u32(Math.round(lon * 1e7)), u32(0), u32(0), u32(0))))
  const s = klv('STRM', '', 1, strm.length, strm); return klv('DEVC', '', 1, s.length, s)
}
/** `created` es la hora local tal como la escribe la cámara. Las primeras muestras van sin señal. */
export function goproMp4(created: string, lat: number, lon: number, noFix = false) {
  const samples = [gpmf(0, 0, 0), gpmf(lat, lon, noFix ? 0 : 3)], ftyp = box('ftyp', enc.encode('mp41')), mdat = box('mdat', ...samples), at = ftyp.length + 8
  const full = (n: number[] | Uint8Array) => cat([0, 0, 0, 0], n)
  const stbl = box('stbl', box('stsd', full(cat(u32(1), u32(16), enc.encode('gpmd'), new Uint8Array(8)))), box('stsc', full(cat(u32(1), u32(1), u32(1), u32(1)))), box('stsz', full(cat(u32(0), u32(2), u32(samples[0].length), u32(samples[1].length)))), box('stco', full(cat(u32(2), u32(at), u32(at + samples[0].length)))))
  const secs = Date.parse(created + 'Z') / 1000 + 2082844800
  return cat(ftyp, mdat, box('moov', box('mvhd', full(cat(u32(secs), u32(secs), new Uint8Array(88)))), box('trak', box('mdia', box('minf', stbl)))))
}
export function exifJpeg(date: string, lat?: number, lon?: number, body: Uint8Array = new Uint8Array([255, 217])) {
  const gps = lat !== undefined && lon !== undefined, t = new Uint8Array(300), d = new DataView(t.buffer); t.set([0x4d, 0x4d, 0, 42, 0, 0, 0, 8])
  const ent = (o: number, tag: number, ty: number, n: number, v: number | string) => { d.setUint16(o, tag); d.setUint16(o + 2, ty); d.setUint32(o + 4, n); if (typeof v === 'string') t.set(enc.encode(v), o + 8); else d.setUint32(o + 8, v) }
  d.setUint16(8, gps ? 2 : 1); ent(10, 0x8769, 4, 1, 60); if (gps) ent(22, 0x8825, 4, 1, 110)
  d.setUint16(60, 1); ent(62, 0x9003, 2, 20, 80); t.set(enc.encode(date), 80)
  if (gps) {
    d.setUint16(110, 4); ent(112, 1, 2, 2, lat! < 0 ? 'S' : 'N'); ent(124, 2, 5, 3, 180); ent(136, 3, 2, 2, lon! < 0 ? 'W' : 'E'); ent(148, 4, 5, 3, 210)
    const dms = (o: number, x: number) => { const a = Math.abs(x), g = Math.floor(a), m = Math.floor((a - g) * 60), s = Math.round(((a - g) * 60 - m) * 6e5); [[g, 1], [m, 1], [s, 10000]].forEach(([n, q], i) => { d.setUint32(o + i * 8, n); d.setUint32(o + i * 8 + 4, q) }) }
    dms(180, lat!); dms(210, lon!)
  }
  return cat([255, 216, 255, 225], u16(t.length + 8), enc.encode('Exif\0\0'), t, body[0] === 255 && body[1] === 216 ? body.slice(2) : body)
}
