import { describe, expect, it } from 'vitest'
import type { Dive, Media, Site } from '../src/types'
import type { Species } from '../src/lib/data'
import { collect, logged, mission, pack, rarity } from '../src/lib/cards'
import { edgeFill, readable } from '../src/lib/edges'
import { TIPS, tipFor } from '../src/lib/tips'
import { size, tipsAbout, weight } from '../src/lib/about'
import { compare, decodeDiary, encodeDiary } from '../src/lib/friends'
import { depthAt, moments, trackOf } from '../src/lib/replay'
import { around, bearing, compass, tilesAround } from '../src/lib/boat'
import { deflateSync, strToU8 } from 'fflate'

const dive = (o: Partial<Dive>): Dive => ({ id: Math.random().toString(36), date: '2025-06-14', name: '', species: [], source: 'manual', ...o })
const site = (id: string, lat: number, lon: number, o: Partial<Site> = {}) => ({ id, name: id, lat, lon, tier: 'dive', type: null, cc: 'ES', depth: null, diff: 0, src: 'openstreetmap', alt: [], also: [], ...o }) as Site
const SP: Species[] = [{ id: 7, sci: 'Muraena helena', group: 'fish', ca: 'Morena', r: 0 }, { id: 9, sci: 'Mola mola', group: 'fish', ca: 'Peix lluna', r: 4 }]
const find = (n: string): Species => SP.find(s => s.sci === n || s.ca === n) ?? { id: 0, sci: n, group: 'other' }

describe('cromos', () => {
  it('uno por animal aunque se apunte con dos nombres, con la primera vez y las repeticiones', () => {
    const c = collect([dive({ date: '2025-08-01', species: ['Morena'] }), dive({ date: '2024-05-02', species: ['Muraena helena', 'Morena'] }), dive({ species: ['Bicho raro'] })], find)
    expect(c.size).toBe(2); expect(c.get('muraena helena')).toMatchObject({ n: 2, first: { date: '2024-05-02' }, last: { date: '2025-08-01' } })
  })
  it('el sobre trae nueve distintos, de fácil a raro, prefiere los que faltan y es el mismo con la misma semilla', () => {
    const list = Array.from({ length: 60 }, (_, i) => ({ n: 60 - i, sp: { id: i, sci: `Sp ${i}`, group: ['fish', 'slug', 'crab'][i % 3], photo: 'x', r: i < 30 ? 0 : i < 45 ? 1 : i < 54 ? 2 : i < 58 ? 3 : 4 } as Species }))
    const a = pack(list, new Set(), 5); expect(a.map(rarity)).toEqual([0, 0, 0, 0, 1, 1, 2, 3, 4]); expect(new Set(a.map(s => s.id)).size).toBe(9); expect(pack(list, new Set(), 5)).toEqual(a); expect(pack(list, new Set(), 6)).not.toEqual(a)
    const have = new Set(Array.from({ length: 57 }, (_, i) => `sp ${i}`)); let fresh = 0; for (let s = 0; s < 40; s++) if (pack(list, have, s).some(x => x.id === 57)) fresh++; expect(fresh).toBeGreaterThan(30)
  })
  it('la misión trae seis: 3 comunes, 2 raros y uno de los más raros; siempre la misma para la misma inmersión', () => {
    const list = Array.from({ length: 60 }, (_, i) => ({ n: 60 - i, sp: { id: i, sci: `Sp ${i}`, group: ['fish', 'slug', 'crab'][i % 3], photo: 'x', r: i < 30 ? 0 : i < 45 ? 1 : i < 54 ? 2 : i < 58 ? 3 : 4 } as Species }))
    const a = mission(list, 11); expect(a.map(rarity).slice(0, 5)).toEqual([0, 0, 0, 1, 1]); expect(rarity(a[5])).toBeGreaterThanOrEqual(2); expect(new Set(a.map(s => s.id)).size).toBe(6)
    expect(mission(list, 11)).toEqual(a); expect(mission(list, 12)).not.toEqual(a)
    expect(mission(list.filter(x => x.sp.r === 0).slice(0, 4), 1)).toHaveLength(4)
  })
  it('en la misión no salen animales fijos al fondo', () => {
    const list = Array.from({ length: 60 }, (_, i) => ({ n: 100 - i, sp: { id: i, sci: `Sp ${i}`, group: i % 2 ? 'coral' : 'fish', photo: 'x', r: i % 4 === 1 ? 0 : i < 30 ? 0 : i < 45 ? 1 : 2, ...i % 2 && { f: true } } as Species }))
    for (let k = 0; k < 20; k++) expect(mission(list, k).filter(s => s.f)).toEqual([])
  })
  it('las frases están en los tres idiomas y la misma semilla dice la misma', () => {
    for (const [k, ...l] of TIPS) { expect(['r', 'f']).toContain(k); for (const x of l) expect(x.length).toBeGreaterThan(15) }
    expect(tipFor(5)).toBe(tipFor(5)); expect(tipFor(5, 'r')[0]).toBe('r'); expect(tipFor(9, 'f')[0]).toBe('f')
  })
  it('el dorso: curiosidades que hablan de ese animal y no de su vecino', () => {
    const en = (sp: Species) => tipsAbout(sp).map(x => x[3]).join(' ')
    expect(en({ id: 1, sci: 'Mola mola', group: 'fish', en: 'Ocean Sunfish' })).toMatch(/sunfish/i)
    const manta = en({ id: 2, sci: 'Mobula alfredi', group: 'ray', en: 'Reef Manta Ray' }); expect(manta).toMatch(/shark and ray/i); expect(manta).not.toMatch(/whale shark/i)
    expect(en({ id: 3, sci: 'Muraena helena', group: 'fish', en: 'Mediterranean Moray' })).toMatch(/moray/i); expect(tipsAbout({ id: 4, sci: 'Chromis chromis', group: 'fish', en: 'Damselfish' })).toEqual([])
    expect(size(230, 'ca')).toBe('2,3 m'); expect(size(23, 'es')).toBe('23 cm'); expect(weight(1300, 'en')).toBe('1.3 t'); expect(weight(.4, 'ca')).toBe('400 g')
  })
  it('con poca fauna no se cuelga ni repite', () => { expect(pack([{ n: 1, sp: { ...SP[0], photo: 'x' } }], new Set(), 1)).toHaveLength(1); expect(pack([], new Set(), 1)).toEqual([]) })
})

describe('amigos', () => {
  const byId = new Map([site('dofi', 42.04, 3.22), site('carall', 42.05, 3.24), site('meu', 10, 10, { tier: 'custom', name: 'La cala secreta' })].map(s => [s.id, s]))
  const mine = [dive({ date: '2025-06-14T10:30', name: 'dofi', siteId: 'dofi', lat: 42.04, lon: 3.22, maxDepth: 24.5, duration: 47, species: ['Morena', 'Peix estrany'], notes: 'privado', buddy: 'Pau', profile: [[0, 0], [9, 9]] }), dive({ siteId: 'meu', name: 'La cala secreta' })]
  const sci = (id: number) => SP.find(s => s.id === id)?.sci
  it('ida y vuelta, sin notas, compañero ni perfil', () => {
    const code = encodeDiary({ id: 'abc-123', name: 'Núria' }, mine, byId, find, '2025-07-01'), f = decodeDiary(code, byId, sci)!
    expect(f).toMatchObject({ id: 'abc-123', name: 'Núria', at: '2025-07-01' }); const d = f.dives.find(x => x.siteId === 'dofi')!
    expect(d).toMatchObject({ date: '2025-06-14', name: 'dofi', maxDepth: 24.5, duration: 47, species: ['Muraena helena', 'Peix estrany'] }); expect(d.notes ?? d.buddy ?? d.profile).toBeUndefined()
    expect(f.dives.find(x => !x.siteId)).toMatchObject({ name: 'La cala secreta', lat: 10, lon: 10 }); expect(JSON.stringify(f)).not.toMatch(/privado|Pau/)
  })
  it('un punto que el otro no tiene conserva las coordenadas', () => { const f = decodeDiary(encodeDiary({ id: 'abc-123', name: 'N' }, mine, byId, find), new Map(), sci)!; expect(f.dives.map(d => d.lat)).toContain(42.04) })
  it('rechaza enlaces rotos o manipulados', () => {
    const bad = (o: unknown) => Buffer.from(deflateSync(strToU8(JSON.stringify(o)))).toString('base64url')
    for (const c of ['', 'zzzzzzzzzzzzzz', '<script>', bad({}), bad({ v: 1, i: 'x"><img>', n: 'a', s: [], d: [] }), bad({ v: 1, i: 'abc-123', n: '', s: [], d: [] })]) expect(decodeDiary(c, byId, sci)).toBeNull()
    const f = decodeDiary(bad({ v: 1, i: 'abc-123', n: 'A', s: [{}], d: [['20259999', 0, 0, 0, 0, 0, 0, []], ['20250101', { a: 1 }, 5, '1', 999, -4, 'x', [0, 8]], null, 'x'] }), byId, sci)!
    expect(f.dives).toHaveLength(1); expect(f.dives[0]).toMatchObject({ name: '', species: [] }); expect(f.dives[0].lat ?? f.dives[0].maxDepth).toBeUndefined()
  })
  it('un enlace de cien inmersiones cabe en un mensaje', () => {
    const many = Array.from({ length: 100 }, (_, i) => dive({ date: `202${i % 5}-0${i % 9 + 1}-1${i % 9}`, siteId: i % 2 ? 'dofi' : 'carall', maxDepth: 10 + i / 4, duration: 40 + i % 9, species: ['Morena', 'Peix lluna'] }))
    expect(encodeDiary({ id: 'abc-123', name: 'N' }, many, byId, find).length).toBeLessThan(4000)
  })
  it('separa coincidencias, mismo día y lo de cada uno', () => {
    const c = compare(mine, [dive({ siteId: 'dofi' }), dive({ siteId: 'carall' }), dive({ name: 'Cerca', lat: 10.001, lon: 10.001, date: '2020-01-01' })], byId)
    expect(c.both.map(s => [s.name, s.same])).toEqual([['dofi', ['2025-06-14']], ['La cala secreta', []]]); expect(c.onlyTheirs.map(s => s.name)).toEqual(['carall']); expect(c.onlyMine).toEqual([])
  })
})

describe('revivir la inmersión', () => {
  const pic = (taken?: string) => ({ id: taken ?? '?', kind: 'photo', name: '', size: 1, full: true, taken }) as Media
  it('usa el perfil real y cierra en la superficie; sin perfil lo dibuja; sin nada no hay', () => {
    const t = trackOf(dive({ profile: [[0, 3], [60, 10], [600, 20], [1200, 6]] }))!; expect(t.real).toBe(true); expect(t.pts[0]).toEqual([0, 0]); expect(t.pts.at(-1)![1]).toBe(0); expect(depthAt(t.pts, 330)).toBeCloseTo(15); expect(depthAt(t.pts, -5)).toBe(0)
    for (const [m, min] of [[30, 45], [5, 10], [60, 4], [3, undefined]] as const) { const s = trackOf(dive({ maxDepth: m, duration: min }))!; expect(s.real).toBe(false); expect(Math.max(...s.pts.map(p => p[1]))).toBe(m); expect(s.pts.every((p, i) => !i || p[0] >= s.pts[i - 1][0])).toBe(true) }
    expect(trackOf(dive({}))).toBeNull()
  })
  it('pone cada foto en su minuto', () => { const r = moments([pic('2025-06-14T10:40:00'), pic('2025-06-14T10:31:30')], dive({ date: '2025-06-14T10:30' }), 2400); expect(r.list.map(x => [x.at, x.exact])).toEqual([[90, true], [600, true]]); expect(r.shift).toBe(0) })
  it('corrige una cámara con la hora de casa', () => { const r = moments([pic('2025-06-14T03:40:00'), pic('2025-06-14T03:50:00')], dive({ date: '2025-06-14T10:30' }), 2400); expect(r.shift).toBe(420); expect(r.list.map(x => x.at)).toEqual([600, 1200]) })
  it('sin hora las reparte y lo dice; el ajuste a mano mueve las demás', () => {
    expect(moments([pic('2025-06-14'), pic()], dive({}), 1000).list.map(x => [Math.round(x.at), x.exact])).toEqual([[325, false], [675, false]])
    expect(moments([pic('2025-06-14T10:40:00')], dive({ date: '2025-06-14T10:30' }), 2400, 2).list[0].at).toBe(720)
  })
})

describe('modo barco', () => {
  it('rumbo y distancia', () => {
    expect(bearing(42, 3, 43, 3)).toBeCloseTo(0); expect(bearing(42, 3, 42, 4)).toBeGreaterThan(88); expect(bearing(42, 3, 42, 4)).toBeLessThan(90); expect(compass(225, 'ca')).toBe('SO'); expect(compass(359, 'en')).toBe('N')
    const l = around([site('lejos', 45, 3), site('b', 42.1, 3), site('a', 42.01, 3), site('pecio', 42, 3, { tier: 'feature' })], 42, 3); expect(l.map(x => x.s.id)).toEqual(['a', 'b']); expect(l[0].d).toBeCloseTo(1.11, 1)
  })
  it('una zona de 10 km son unos cientos de teselas, también en el antimeridiano', () => { const t = tilesAround(42.05, 3.2, 10, 6, 14); expect(t.length).toBeGreaterThan(150); expect(t.length).toBeLessThan(420); for (const [z, x] of tilesAround(-17, 179.99, 10, 6, 14)) expect(x >= 0 && x < 2 ** z).toBe(true) })
})

describe('cromos y misión', () => {
  it('el relleno del cromo sale de los colores de los bordes de la foto', () => {
    // 4×4: fila de arriba roja, de abajo azul, columna izquierda verde
    const w = 4, h = 4, px = new Uint8ClampedArray(w * h * 4)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; px[i + 3] = 255; if (y === 0) px[i] = 255; else if (y === h - 1) px[i + 2] = 255; else if (x === 0) px[i + 1] = 255 }
    const wide = edgeFill(px, w, h, true, 2)
    expect(wide).toMatch(/linear-gradient\(to right, #ff0000, #ff0000\) top/); expect(wide).toMatch(/linear-gradient\(to right, #0000ff, #0000ff\) bottom/); expect(wide).toMatch(/^linear-gradient\(to bottom, #d10000, #d1000000 92%\) top/)
    const tall = edgeFill(px, w, h, false, 4)
    expect(tall).toMatch(/linear-gradient\(to bottom, #ff0000, #00ff00, #00ff00, #0000ff\) left/)
    expect(readable('https://inaturalist-open-data.s3.amazonaws.com/photos/1/small.jpg')).toBe(true); expect(readable('https://static.inaturalist.org/photos/1/small.jpg')).toBe(false)
  })
  it('los cromos del sobre solo se marcan cuando la inmersión está subida', () => {
    const plan = dive({ id: 'hoy' })
    expect(logged(plan)).toBe(false)
    expect(logged({ ...plan, maxDepth: 18 })).toBe(true); expect(logged({ ...plan, duration: 45 })).toBe(true); expect(logged({ ...plan, source: 'fit' })).toBe(true)
    expect(logged(plan, [{ id: 'm', kind: 'photo', name: 'a.jpg', size: 1, full: true, diveId: 'hoy' }])).toBe(true)
    expect(logged(plan, [{ id: 'm', kind: 'photo', name: 'a.jpg', size: 1, full: true, diveId: 'otra' }])).toBe(false)
  })
})
