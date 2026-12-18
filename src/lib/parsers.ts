import { XMLParser } from 'fast-xml-parser'
import Papa from 'papaparse'
import { unzipSync, gunzipSync } from 'fflate'
import type { Dive } from '../types'
import { norm, validCoord } from './geo'
import { withAdvanced } from './advanced'
import { csvAdvanced, fitAdvanced, maresAdvanced, subsurfaceAdvanced, suuntoAdvanced, uddfAdvanced } from './advancedImport'

const arr = <T,>(x: T | T[] | undefined | null): T[] => x === undefined || x === null || (x as unknown) === '' ? [] : Array.isArray(x) ? x : [x]
const num = (x: unknown) => { const m = String(x ?? '').replace(',', '.').match(/-?\d+(\.\d+)?/); return m ? Number(m[0]) : undefined }
const r1 = (x?: number) => x === undefined || !Number.isFinite(x) ? undefined : Math.round(x * 10) / 10
const mass = (x: any): number | undefined => {
  const raw = typeof x === 'object' && x !== null ? x['@weight'] ?? x['#text'] ?? x.weight ?? x.value : x
  const n = num(raw); if (n === undefined) return undefined
  const unit = String(typeof x === 'object' && x !== null ? x['@unit'] ?? x.unit ?? raw : raw).toLowerCase()
  return /\b(lb|lbs|pound)\b/.test(unit) ? n * 0.45359237 : /\b(g|gram)\b/.test(unit) && !/kg/.test(unit) ? n / 1000 : n
}
const ballast = (kg?: number) => kg !== undefined && kg >= 0 && kg <= 40 ? { weight: r1(kg) } : undefined
/** Reduce el perfil a un máximo de 240 muestras sin perder el punto más profundo. */
export function thin(p: [number, number][], max = 240): [number, number][] | undefined {
  const ok = p.filter(([t, d]) => Number.isFinite(t) && Number.isFinite(d) && t >= 0 && d >= 0).map(([t, d]): [number, number] => [Math.round(t), Math.round(d * 10) / 10])
  if (ok.length < 4) return undefined; if (ok.length <= max) return ok
  const n = ok.length / (max / 2), out: [number, number][] = []
  for (let i = 0; i < max / 2; i++) { const b = ok.slice(Math.floor(i * n), Math.floor((i + 1) * n)), hi = b.reduce((a, x) => x[1] > a[1] ? x : a), lo = b.reduce((a, x) => x[1] < a[1] ? x : a); out.push(...(hi === lo ? [hi] : hi[0] < lo[0] ? [hi, lo] : [lo, hi])) }
  return out
}
const uid = () => crypto.randomUUID()
const text = (x: any): string => x === undefined || x === null ? '' : typeof x === 'object' ? arr(x.para ?? x['#text']).map(text).join('\n') : String(x)
const place = (lat?: number, lon?: number) => validCoord(lat, lon) ? { lat, lon } : {}
const xml = () => new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', parseTagValue: false, parseAttributeValue: false, removeNSPrefix: true, processEntities: true, htmlEntities: true })
const clean = (d: Dive): Dive => Object.fromEntries(Object.entries(d).filter(([k, v]) => k === 'name' || (v !== undefined && v !== ''))) as unknown as Dive

/** UDDF: metros, segundos y kelvin. */
export function parseUDDF(src: string): Dive[] {
  const u = xml().parse(src).uddf; if (!u) throw new Error('format')
  const sites = new Map(arr<any>(u.divesite?.site).map(s => [s['@id'], s]))
  return arr<any>(u.profiledata?.repetitiongroup).flatMap(g => arr<any>(g.dive)).flatMap(d => {
    const b = d.informationbeforedive ?? {}, a = d.informationafterdive ?? {}, w = arr<any>(d.samples?.waypoint)
    const site = arr<any>(b.link).map(l => sites.get(l['@ref'])).find(Boolean), g = site?.geography ?? {}
    const date = String(b.datetime ?? '').slice(0, 16); if (!/^\d{4}-\d\d-\d\d/.test(date)) return []
    const depths = w.map(p => num(p.depth)).filter((x): x is number => x !== undefined)
    const temps = w.map(p => num(p.temperature)).filter((x): x is number => x !== undefined && x > 200)
    const k = num(a.lowesttemperature) ?? (temps.length ? Math.min(...temps) : undefined)
    const secs = num(a.diveduration) ?? num(w.at(-1)?.divetime)
    return [clean({
      id: uid(), date, name: (text(site?.name) || text(g.location)).trim(), ...place(num(g.latitude), num(g.longitude)),
      maxDepth: r1(num(a.greatestdepth) ?? (depths.length ? Math.max(...depths) : undefined)), duration: secs ? Math.round(secs / 60) : undefined,
      extra: withAdvanced(ballast(mass(a.equipmentused?.leadquantity ?? b.equipmentused?.leadquantity ?? a.leadquantity ?? b.leadquantity)), uddfAdvanced(u, d, site)),
      temp: k !== undefined && k > 200 ? r1(k - 273.15) : undefined, notes: text(a.notes).trim(), species: [], source: 'uddf', profile: thin(w.map(p => [num(p.divetime) ?? NaN, num(p.depth) ?? NaN])),
    })]
  })
}

export function parseSubsurface(src: string): Dive[] {
  const L = xml().parse(src).divelog; if (!L) throw new Error('format')
  const sites = new Map(arr<any>(L.divesites?.site).map(s => [String(s['@uuid']).trim(), s]))
  const dives = [...arr<any>(L.dives?.dive), ...arr<any>(L.dives?.trip).flatMap(t => arr<any>(t.dive))]
  return dives.flatMap(d => {
    if (!d['@date']) return []
    const s = sites.get(String(d['@divesiteid'] ?? '').trim()), dc = arr<any>(d.divecomputer)[0] ?? {}, loc = d.location
    const gps = String(s?.['@gps'] ?? loc?.['@gps'] ?? '').trim().split(/[\s,]+/).map(Number)
    const [m, sec] = String(d['@duration'] ?? '').split(':').map(x => num(x) ?? 0), ms = arr<any>(dc.sample).map(x => num(x['@depth'])).filter((x): x is number => x !== undefined)
    const t = num(dc.temperature?.['@water'] ?? d.divetemperature?.['@water'])
    const weights = [...arr<any>(d.weightsystem), ...arr<any>(dc.weightsystem)].map(mass).filter((x): x is number => x !== undefined)
    return [clean({
      id: uid(), date: d['@date'] + (d['@time'] ? 'T' + String(d['@time']).slice(0, 5) : ''), name: String(s?.['@name'] ?? text(loc)).trim(), ...(gps.length === 2 ? place(gps[0], gps[1]) : {}),
      maxDepth: r1(num(dc.depth?.['@max']) ?? (ms.length ? Math.max(...ms) : undefined)), duration: m || sec ? Math.round(m + sec / 60) : undefined,
      extra: withAdvanced(ballast(weights.length ? weights.reduce((sum, x) => sum + x, 0) : undefined), subsurfaceAdvanced(d, arr(L.settings?.divecomputerid))),
      temp: r1(t), buddy: text(d.buddy).trim(), notes: text(d.notes).trim(), species: [], source: 'subsurface',
      profile: thin(arr<any>(dc.sample).filter(x => x['@depth']).map(x => { const [a, b] = String(x['@time'] ?? '').split(':').map(v => num(v) ?? 0); return [a * 60 + (b ?? 0), num(x['@depth'])!] })),
    })]
  })
}

/** Mares Dive Organizer («exportTrak»): metros, °C y el perfil en milisegundos. El punto es la «location» con el mismo id que la inmersión (así lo lee Subsurface). */
export function parseMares(src: string): Dive[] {
  const x = xml().parse(src).exportTrak; if (!x) throw new Error('format')
  const where = new Map(arr<any>(x.locations?.location).map(l => [String(l['@id']), text(l.title).trim()]))
  return arr<any>(x.logbooks?.logbook).flatMap(b => arr<any>(b.dive)).flatMap(d => {
    const date = String(d.start ?? '').slice(0, 16); if (!/^\d{4}-\d\d-\d\d/.test(date)) return []
    const p = arr<any>(d.diveProfiles?.diveProfile).map(s => [(num(s.diveProfileTime) ?? NaN) / 1000, num(s.diveProfileDepth) ?? NaN, num(s.diveProfileTemperature)] as const).filter(s => Number.isFinite(s[0]) && Number.isFinite(s[1]))
    const temps = p.map(s => s[2]).filter((k): k is number => k !== undefined && k > 0), last = p.length ? Math.max(...p.map(s => s[0])) : 0
    return [clean({
      id: uid(), date, name: where.get(String(d['@id'])) ?? '', maxDepth: r1(num(d.maxDepth) ?? (p.length ? Math.max(...p.map(s => s[1])) : undefined)),
      duration: last ? Math.round(last / 60) : undefined, temp: r1(num(d.minTemp) ?? (temps.length ? Math.min(...temps) : undefined)), notes: text(d.comment).trim(), species: [], source: 'uddf',
      profile: thin(p.map(s => [s[0], s[1]])),
      extra: withAdvanced(ballast(mass(d.weight)), maresAdvanced(d, p)),
    })]
  })
}

/** JSON de la app de Suunto («DeviceLog»): metros, segundos y kelvin; cada muestra lleva su hora. */
export function parseSuunto(j: any): Dive[] {
  const h = j?.DeviceLog?.Header; if (!h) throw new Error('format')
  const date = String(h.DateTime ?? '').slice(0, 16); if (!/^\d{4}-\d\d-\d\d/.test(date)) return []
  const t0 = Date.parse(h.DateTime), s = arr<any>(j.DeviceLog.Samples).filter(x => Number.isFinite(x.Depth))
  const temps = s.map(x => x.Temperature).filter((k): k is number => Number.isFinite(k) && k > 200)
  return [clean({
    id: uid(), date, name: '', maxDepth: r1(num(h.Depth?.Max) ?? (s.length ? Math.max(...s.map(x => x.Depth)) : undefined)), duration: num(h.Duration) ? Math.round(num(h.Duration)! / 60) : undefined,
    temp: temps.length ? r1(Math.min(...temps) - 273.15) : undefined, species: [], source: 'uddf', profile: thin(s.map(x => [(Date.parse(x.TimeISO8601) - t0) / 1000, x.Depth])),
    extra: withAdvanced(undefined, suuntoAdvanced(j.DeviceLog)),
  })]
}

const COLS: Record<string, string[]> = {
  date: ['date', 'data', 'fecha', 'datum', 'dive date', 'start time', 'datetime', 'date time'], time: ['time', 'hora', 'entry time', 'time in', 'start'],
  name: ['site', 'dive site', 'sitename', 'site name', 'location', 'lloc', 'lugar', 'punto', 'punt', 'nombre', 'nom', 'name', 'dive spot', 'spot', 'punto de buceo', 'title'],
  lat: ['lat', 'latitude', 'latitud'], lon: ['lon', 'lng', 'long', 'longitude', 'longitud'], gps: ['gps', 'coordinates', 'coordenadas', 'coordenades'],
  maxDepth: ['maxdepth', 'max depth', 'maximum depth', 'depth', 'profundidad', 'profunditat', 'prof max', 'profundidad maxima', 'profunditat maxima'],
  duration: ['duration', 'dive time', 'divetime', 'bottom time', 'duracion', 'durada', 'temps', 'tiempo', 'minutes'],
  temp: ['watertemp', 'water temp', 'water temperature', 'temperature', 'temp', 'temperatura', 'min temp', 'temperatura agua'], buddy: ['buddy', 'company', 'companero', 'company de busseig', 'buddies'],
  weight: ['weight', 'weight kg', 'weightsystem', 'leadquantity', 'ballast', 'lastre', 'lastre kg', 'peso', 'pes'],
  notes: ['notes', 'notas', 'comments', 'comentaris', 'comentarios', 'observaciones'], species: ['species', 'especies', 'fauna', 'wildlife', 'marine life'],
}
export function detectColumns(headers: string[]): Record<string, string> {
  const out: Record<string, string> = {}, used = new Set<string>(), base = (h: string) => norm(h.replace(/[[(].*$/, ''))
  for (const [k, names] of Object.entries(COLS)) for (const n of names) { const h = headers.find(x => !used.has(x) && base(x) === n); if (h) { out[k] = h; used.add(h); break } }
  return out
}
const minutes = (v: string) => { const p = v.match(/^(\d+):(\d\d)(?::(\d\d))?/); return p ? p[3] ? +p[1] * 60 + +p[2] + +p[3] / 60 : +p[1] + +p[2] / 60 : num(v) }

/** `onSkip` avisa de cada fila descartada por no tener una fecha legible. */
export function parseCSV(src: string, onSkip?: () => void): Dive[] {
  const { data, meta } = Papa.parse<Record<string, string>>(src.replace(/^﻿/, ''), { header: true, skipEmptyLines: 'greedy' })
  const c = detectColumns(meta.fields ?? []); if (!c.date) throw new Error('csv-date')
  const g = (r: Record<string, string>, k: string) => (c[k] ? r[c[k]] ?? '' : '').trim(), unit = (k: string, re: RegExp) => re.test(c[k] ?? '')
  const slash = data.map(r => g(r, 'date').match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/)).filter(Boolean) as RegExpMatchArray[]
  const monthFirst = slash.some(m => +m[2] > 12) && !slash.some(m => +m[1] > 12)
  return data.flatMap(r => {
    const raw = g(r, 'date'); let date = ''
    const iso = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/), dm = raw.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/), p = (x: string) => x.padStart(2, '0')
    if (iso) date = `${iso[1]}-${p(iso[2])}-${p(iso[3])}`
    else if (dm) date = monthFirst ? `${dm[3]}-${p(dm[1])}-${p(dm[2])}` : `${dm[3]}-${p(dm[2])}-${p(dm[1])}`
    if (!date || Number.isNaN(Date.parse(date))) { onSkip?.(); return [] }
    const t = (g(r, 'time') || raw.slice(10)).match(/(\d{1,2}):(\d\d)(?::\d\d)?\s*([ap]m)?/i)
    if (t) { let h = +t[1] % (t[3] ? 12 : 24); if (/pm/i.test(t[3] ?? '')) h += 12; date += `T${p(String(h))}:${t[2]}` }
    let d = num(g(r, 'maxDepth')), temp = num(g(r, 'temp'))
    if (d !== undefined && (unit('maxDepth', /ft|feet|pies|peus/i) || /ft|feet/i.test(g(r, 'maxDepth')))) d *= 0.3048
    if (temp !== undefined && (unit('temp', /[°(\[ ]f[)\] ]*$|fahr/i) || /°?\s*f$/i.test(g(r, 'temp')))) temp = (temp - 32) / 1.8
    const gps = g(r, 'gps').split(/[\s,;]+/).map(Number)
    return [clean({
      id: uid(), date, name: g(r, 'name'), ...(c.lat && c.lon ? place(num(g(r, 'lat')), num(g(r, 'lon'))) : gps.length === 2 ? place(gps[0], gps[1]) : {}),
      maxDepth: r1(d), duration: g(r, 'duration') ? Math.round(minutes(g(r, 'duration')) ?? 0) || undefined : undefined, temp: r1(temp), buddy: g(r, 'buddy'), notes: g(r, 'notes'),
      extra: withAdvanced(ballast(mass(g(r, 'weight'))), csvAdvanced(r, c)),
      species: g(r, 'species').split(/[;|]/).map(s => s.trim()).filter(Boolean), source: 'csv',
    })]
  })
}

/** Dónde fue: la entrada; si el reloj no tenía GPS al bajar, la salida (los Garmin Descent a menudo solo guardan esa), y si no, cualquier punto del registro. */
export function fitPlace(s: any, laps: any[], rec: any[]) {
  const all: [number, number][] = [[s.start_position_lat, s.start_position_long], ...laps.map(l => [l.start_position_lat, l.start_position_long] as [number, number]), [s.end_position_lat, s.end_position_long], ...laps.map(l => [l.end_position_lat, l.end_position_long] as [number, number]), ...rec.map(r => [r.position_lat, r.position_long] as [number, number])]
  const hit = all.find(([a, b]) => validCoord(a, b)); return hit ? { lat: +hit[0].toFixed(6), lon: +hit[1].toFixed(6) } : {}
}
/** Convierte la salida de fit-file-parser (modo lista) en una inmersión. */
export function fitToDive(f: any): Dive[] {
  const ses = arr<any>(f.sessions ?? f.activity?.sessions), sums = arr<any>(f.dive_summaries ?? f.messages?.dive_summary ?? f.dive_summary), rec = arr<any>(f.records)
  // la hora del sitio de la inmersión: el reloj guarda UTC y, aparte, su hora local; sin ella, la de este aparato
  const act = arr<any>(f.activity)[0] ?? {}, off = +new Date(act.local_timestamp) - +new Date(act.timestamp), shift = Number.isFinite(off) && Math.abs(off) <= 14 * 36e5 ? off : null
  return ses.flatMap((s, i) => {
    const sessions = sums.filter(x => x.reference_mesg === 'session' || x.reference_mesg === 18)
    const sum = sessions.find(x => x.reference_index === (s.message_index ?? i))
      ?? sessions.filter(x => x.reference_index === undefined)[i] ?? sums.filter(x => x.reference_mesg === undefined)[i] ?? {}
    if (!/div|apnea/i.test(`${s.sport} ${s.sub_sport}`) && !Object.keys(sum).length && !(ses.length === 1 && sums.length)) return []
    const records = ses.length === 1 ? rec : rec.filter(r => {
      const time = +new Date(r.timestamp)
      return time >= +new Date(s.start_time) && time < +(new Date(ses[i + 1]?.start_time ?? s.timestamp))
    })
    const depths = records.map(r => r.depth).filter(Number.isFinite), temps = records.map(r => r.temperature).filter(Number.isFinite)
    const d = new Date(s.start_time), p = (n: number) => String(n).padStart(2, '0'), secs = sum.bottom_time ?? s.total_elapsed_time
    const at = shift === null ? `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}` : new Date(+d + shift).toISOString().slice(0, 16)
    return [clean({
      id: uid(), date: at, ...shift === null && { deviceTime: true }, name: '', ...fitPlace(s, ses.length === 1 ? arr<any>(f.laps) : [], ses.length === 1 ? rec : []),
      maxDepth: r1(sum.max_depth ?? s.max_depth ?? (depths.length ? Math.max(...depths) : undefined)), duration: secs ? Math.round(secs / 60) : undefined,
      temp: r1(temps.length ? Math.min(...temps) : s.min_temperature ?? s.avg_temperature), species: [], source: 'fit',
      profile: ses.length === 1 ? thin(rec.filter(r => Number.isFinite(r.depth)).map(r => [(+new Date(r.timestamp) - +new Date(s.start_time)) / 1000, r.depth])) : undefined,
      extra: withAdvanced(undefined, fitAdvanced(f, s, sum, records, ses.length === 1)),
    })]
  })
}
export async function parseFIT(buf: ArrayBuffer): Promise<Dive[]> {
  const { default: FitParser } = await import('fit-file-parser')
  const parser = new FitParser({ force: true, mode: 'list', lengthUnit: 'm', speedUnit: 'm/s', temperatureUnit: 'celsius' } as any)
  return new Promise((ok, ko) => (parser as any).parse(buf, (e: any, d: any) => e ? ko(new Error('format')) : ok(fitToDive(d))))
}

export async function parseFile(name: string, bytes: Uint8Array, onSkip?: () => void): Promise<Dive[]> {
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    const out: Dive[] = []
    for (const [n, b] of Object.entries(unzipSync(bytes))) if (b.length && /\.(fit|uddf|xml|ssrf|csv|json|gz|zip)$/i.test(n)) { try { out.push(...await parseFile(n, b, onSkip)) } catch { /* otros ficheros del zip */ } }
    if (!out.length) throw new Error('empty'); return out
  }
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) return parseFile(name.replace(/\.gz$/i, ''), gunzipSync(bytes), onSkip)
  if (String.fromCharCode(...bytes.slice(8, 12)) === '.FIT') { const c = new Uint8Array(bytes); return parseFIT(c.buffer) }
  let s = new TextDecoder().decode(bytes); if (s.includes('�')) s = new TextDecoder('windows-1252').decode(bytes)
  if (/<uddf[\s>]/i.test(s)) return parseUDDF(s)
  if (/<divelog[\s>]/i.test(s)) return parseSubsurface(s)
  if (/<exportTrak[\s>]/.test(s)) return parseMares(s)
  if (/^\s*\{/.test(s)) { let j: any; try { j = JSON.parse(s) } catch { throw new Error('format') } return parseSuunto(j) }
  if (/^\s*</.test(s)) throw new Error('format')
  return parseCSV(s, onSkip)
}
