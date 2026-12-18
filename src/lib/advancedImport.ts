import type { DiveAdvanced, DiveStop, DiveTank } from '../types'
import { decimal } from './advanced'
import { norm } from './geo'

const arr = (x: any): any[] => Array.isArray(x) ? x : x == null || x === '' ? [] : [x]
const str = (x: unknown) => typeof x === 'string' || typeof x === 'number' ? String(x) : undefined
const scaled = (x: unknown, factor: number) => {
  const n = decimal(x)
  return n === undefined ? undefined : n * factor
}
const quantity = (x: unknown, units: RegExp) => decimal(str(x)?.trim().replace(units, '').trim())
const metres = (x: unknown) => /(?:ft|feet)$/i.test(str(x)?.trim() ?? '')
  ? scaled(quantity(x, /(?:ft|feet)$/i), 0.3048) : quantity(x, /m$/i)
const bar = (x: unknown) => /psi$/i.test(str(x)?.trim() ?? '') ? scaled(quantity(x, /psi$/i), 0.0689476) : quantity(x, /bar$/i)
const litres = (x: unknown) => /(?:ft³|cu ft)$/i.test(str(x)?.trim() ?? '')
  ? scaled(quantity(x, /(?:ft³|cu ft)$/i), 28.3168466) : quantity(x, /l$/i)
const percent = (x: unknown) => quantity(x, /%$/)
const celsius = (x: unknown) => {
  const raw = str(x)?.trim()
  const n = quantity(raw, /°?\s*[cf]$/i)
  return /f$/i.test(raw ?? '') && n !== undefined ? (n - 32) / 1.8 : n
}
const kelvin = (x: unknown) => {
  const n = decimal(x)
  return n !== undefined && n >= 268.15 && n <= 333.15 ? n - 273.15 : undefined
}
const secs = (x: unknown) => {
  const raw = str(x)?.trim() ?? '', m = raw.match(/^(\d+):(\d{2})(?::(\d{2}))?(?:\s*min)?$/)
  if (m) return m[3] ? +m[1] * 3600 + +m[2] * 60 + +m[3] : +m[1] * 60 + +m[2]
  return /min$/i.test(raw) ? scaled(quantity(raw, /min$/i), 60) : quantity(raw, /s$/i)
}
const max = (values: (number | undefined)[]) => values.reduce<number | undefined>((a, x) => x === undefined ? a : Math.max(a ?? x, x), undefined)
const min = (values: (number | undefined)[]) => values.reduce<number | undefined>((a, x) => x === undefined ? a : Math.min(a ?? x, x), undefined)
const temperatures = (samples: (number | undefined)[]) => ({ minTemp: min(samples), maxTemp: max(samples) })

/** Muestreo regular y velocidades entre muestras con tiempo y profundidad válidos. */
export function sampleMetrics(samples: readonly (readonly [number, number])[]): DiveAdvanced {
  const valid = samples.filter(([t, d]) => Number.isFinite(t) && t >= 0 && Number.isFinite(d) && d >= 0)
  let interval: number | undefined, regular = true, ascent: number | undefined, descent: number | undefined
  for (let i = 1; i < valid.length; i++) {
    const [t, depth] = valid[i], [prev, before] = valid[i - 1], elapsed = t - prev
    if (elapsed <= 0) continue
    interval ??= elapsed
    if (elapsed !== interval) regular = false
    const rate = (depth - before) * 60 / elapsed
    if (rate < 0 && rate >= -500) ascent = Math.max(ascent ?? 0, -rate)
    if (rate > 0 && rate <= 500) descent = Math.max(descent ?? 0, rate)
  }
  return { sampleInterval: regular ? interval : undefined, maxAscent: ascent, maxDescent: descent }
}

export function uddfAdvanced(u: any, d: any, site: any): DiveAdvanced {
  const b = d.informationbeforedive ?? {}, a = d.informationafterdive ?? {}, samples = arr(d.samples?.waypoint)
  const mixes = new Map(arr(u.gasdefinitions?.mix).map(m => [m['@id'], m]))
  const equipment = arr(u.diver?.owner?.equipment)
  const refs = new Set([...arr(a.equipmentused?.link), ...arr(b.equipmentused?.link), ...arr(b.link)].map(l => l['@ref']))
  const tankdata = arr(d.tankdata ?? a.tankdata ?? a.equipmentused?.tankdata)
  const usedMixes = new Set(samples.map(s => s.switchmix?.['@ref']).filter(Boolean))
  const mixValues = (mix: any) => ({ oxygen: scaled(mix?.o2, 100), helium: scaled(mix?.he, 100) })
  return {
    ...sampleMetrics(samples.map(s => [decimal(s.divetime) ?? NaN, decimal(s.depth) ?? NaN])),
    ...temperatures(samples.map(s => kelvin(s.temperature))),
    minTemp: kelvin(a.lowesttemperature) ?? min(samples.map(s => kelvin(s.temperature))),
    avgDepth: decimal(a.averagedepth), surfaceInterval: scaled((b.surfaceintervalbeforedive ?? d.surfaceintervalbeforedive)?.passedtime, 1 / 60),
    airTemp: kelvin(b.airtemperature), surfaceTemp: kelvin(b.surfacetemperature),
    visibility: decimal(a.visibility), altitude: decimal(b.altitude ?? site?.geography?.altitude),
    surfacePressure: scaled(b.surfacepressure, 1e-5), current: str(a.current),
    weather: str(b.weather?.conditions ?? b.weather), diveNumber: decimal(b.divenumber ?? b.internaldivenumber ?? a.divenumber),
    suit: str(equipment.flatMap(e => arr(e.suit)).find(s => refs.has(s['@id']))?.name),
    mode: str(samples.find(s => s.divemode?.['@type'])?.divemode['@type']),
    cns: max(samples.map(s => decimal(s.cns))), otu: max(samples.map(s => decimal(s.otu))),
    stops: uddfStops(samples),
    tanks: tankdata.map(t => ({
      ...mixValues(arr(t.link).map(l => mixes.get(l['@ref'])).find(Boolean)),
      volume: scaled(t.tankvolume, 1000), startPressure: scaled(t.tankpressurebegin, 1e-5), endPressure: scaled(t.tankpressureend, 1e-5),
      workPressure: scaled(t.tankworkingpressure, 1e-5), sac: scaled(t.breathingconsumptionvolume, 60000),
    })),
    tankCount: tankdata.length || undefined,
    gases: [...usedMixes].map(ref => mixValues(mixes.get(ref))),
    computers: equipment.flatMap(e => arr(e.divecomputer)).filter(c => refs.has(c['@id']))
      .map(c => ({ computer: str(c.model ?? c.name), serial: str(c.serialnumber) })),
  }
}

function uddfStops(samples: any[]): DiveStop[] {
  const active = new Map<number, DiveStop>(), result: DiveStop[] = []
  for (const sample of samples) {
    if (!sample.decostop) continue
    const seen = new Set<number>()
    for (const entry of arr(sample.decostop)) {
      const depth = decimal(entry['@decodepth'])
      if (depth === undefined || depth <= 0 || depth > 400) continue
      seen.add(depth)
      if (!active.has(depth)) {
        const stop = { at: decimal(sample.divetime), stopDepth: depth, stopTime: decimal(entry['@duration']) }
        active.set(depth, stop)
        result.push(stop)
      }
    }
    for (const depth of active.keys()) if (!seen.has(depth)) active.delete(depth)
  }
  return result
}

/** Conserva los cambios de parada indicada; el tiempo restante cambia en cada muestra. */
function stops(samples: any[], read: (s: any) => DiveStop | undefined): DiveStop[] {
  const result: DiveStop[] = []
  let depth: number | undefined
  for (const sample of samples) {
    const stop = read(sample)
    if (!stop) continue
    if (stop.stopDepth && stop.stopDepth !== depth) result.push(stop)
    depth = stop.stopDepth
  }
  return result
}

export function subsurfaceAdvanced(d: any, devices: any[] = []): DiveAdvanced {
  const computers = arr(d.divecomputer), dc = computers[0] ?? {}, samples = arr(dc.sample), tanks = arr(d.cylinder)
  const metadata = (c: any) => new Map(arr(c.extradata).map(x => [norm(x['@key'] ?? ''), x['@value']]))
  const info = metadata(dc)
  let inDeco = false
  const reported = stops(samples, s => {
    if (s['@in_deco'] !== undefined) inDeco = s['@in_deco'] === '1' || s['@in_deco'] === 'true'
    if (!inDeco) return { stopDepth: 0 }
    if (s['@stopdepth'] !== undefined) return { at: secs(s['@time']), stopDepth: metres(s['@stopdepth']), stopTime: secs(s['@stoptime']) }
  })
  const ratings = (value: unknown) => {
    const n = decimal(value)
    return n !== undefined && n >= 1 && n <= 5 ? `${n}/5` : undefined
  }
  return {
    ...sampleMetrics(samples.map(s => [secs(s['@time']) ?? NaN, metres(s['@depth']) ?? NaN])),
    ...temperatures(samples.map(s => celsius(s['@temp']))),
    avgDepth: metres(dc.depth?.['@mean']), airTemp: celsius(d.divetemperature?.['@air'] ?? dc.temperature?.['@air']),
    surfaceInterval: scaled(secs(dc.surfacetime), 1 / 60), surfacePressure: bar(dc.surface?.['@pressure'] ?? d['@surface']),
    density: quantity(dc.water?.['@salinity'], /g\/l$/i),
    cns: percent(d['@cns']) ?? max(samples.map(s => percent(s['@cns']))), otu: decimal(d['@otu']),
    sac: quantity(d['@sac'], /l\/min$/i), visibilityRating: decimal(d['@visibility']),
    current: ratings(d['@current']), waves: ratings(d['@wavesize']), suit: str(d.suit),
    mode: str(dc['@dctype']), diveNumber: decimal(d['@number']),
    gfLow: percent(info.get('gf low')), gfHigh: percent(info.get('gf high')), model: str(info.get('decompression model')),
    tankCount: tanks.length || undefined, tanks: tanks.map(t => ({
      oxygen: percent(t['@o2']), helium: percent(t['@he']), volume: litres(t['@size']),
      startPressure: bar(t['@start']), endPressure: bar(t['@end']), workPressure: bar(t['@workpressure']), gasUse: str(t['@use']),
    })),
    computers: computers.map(c => {
      const meta = metadata(c), device = devices.find(x => x['@deviceid'] && x['@deviceid'] === c['@deviceid'] && x['@model'] === c['@model'])
      return { computer: str(c['@model']), serial: str(device?.['@serial'] ?? meta.get('serial number') ?? meta.get('serial')), firmware: str(device?.['@firmware'] ?? meta.get('firmware version') ?? meta.get('firmware')) }
    }),
    stops: reported,
  }
}

export function maresAdvanced(d: any, profile: readonly (readonly [number, number, number?])[]): DiveAdvanced {
  const temps = profile.map(p => p[2])
  return {
    ...sampleMetrics(profile.map(([t, depth]) => [t, depth])),
    ...temperatures(temps), minTemp: decimal(d.minTemp) ?? min(temps), avgDepth: decimal(d.avgDepth), diveNumber: decimal(d.number),
  }
}

export function suuntoAdvanced(log: any): DiveAdvanced {
  const h = log.Header, d = h.Diving ?? {}, samples = arr(log.Samples), device = h.Device ?? log.Device ?? {}
  const t0 = Date.parse(h.DateTime), metrics = sampleMetrics(samples.map(s => [(Date.parse(s.TimeISO8601) - t0) / 1000, decimal(s.Depth) ?? NaN]))
  const offset = /^(Vaasa|Porvoo)$/i.test(device.Name ?? '') ? 0 : 1
  const gases = new Map(arr(d.Gases?.Gas ?? d.Gases).map((g, i) => [decimal(g.GasNumber) ?? i + offset, g]))
  const pressure = new Map<string, { id: number; second: boolean; startPressure: number; endPressure: number }>()
  const ventilation: number[] = []
  for (const s of samples) {
    let flow = decimal(s.Ventilation) ?? 0
    for (const c of arr(s.Cylinders?.Cylinder ?? s.Cylinders)) {
      const id = decimal(c.GasNumber)
      flow += decimal(c.Ventilation) ?? 0
      if (id === undefined || id < 0) continue
      for (const key of Object.keys(c).filter(k => /^Pressure(?:[2-9]|\d{2,})?$/.test(k))) {
        const p = scaled(c[key], 1e-5), ref = `${id}:${key}`
        if (p === undefined || p <= 0 || p > 700) continue
        pressure.set(ref, { id, second: key !== 'Pressure', startPressure: pressure.get(ref)?.startPressure ?? p, endPressure: p })
      }
    }
    if (flow > 0) ventilation.push(flow)
  }
  const mix = (g: any) => ({ oxygen: scaled(g?.Oxygen, 100), helium: scaled(g?.Helium, 100), gasUse: str(g?.State) })
  const tank = (g: any) => ({ ...mix(g), volume: scaled(g?.TankSize, 1000), workPressure: scaled(g?.TankFillPressure, 1e-5) })
  const tanks: DiveTank[] = [...pressure.values()].map(({ id, second, startPressure, endPressure }) => {
    const g = gases.get(id)
    return second ? { ...mix(g), startPressure, endPressure } : {
      ...tank(g), startPressure: scaled(g?.StartPressure, 1e-5) || startPressure, endPressure: scaled(g?.EndPressure, 1e-5) || endPressure,
    }
  })
  const measured = new Set([...pressure.values()].filter(p => !p.second).map(p => p.id))
  for (const [id, g] of gases) {
    if (!measured.has(id) && (g.StartPressure > 0 || g.EndPressure > 0)) tanks.push({
      ...tank(g), startPressure: scaled(g.StartPressure, 1e-5), endPressure: scaled(g.EndPressure, 1e-5),
    })
  }
  return {
    ...metrics, ...temperatures(samples.map(s => kelvin(s.Temperature))),
    avgDepth: decimal(h.Depth?.Avg), sampleInterval: decimal(h.SampleInterval) ?? metrics.sampleInterval,
    mode: str(d.DiveMode), model: str(d.Algorithm), surfaceInterval: scaled(d.SurfaceTime, 1 / 60),
    surfacePressure: scaled(d.SurfacePressure ?? samples.find(s => s.SurfacePressure > 0)?.SurfacePressure, 1e-5),
    ceiling: max(samples.map(s => decimal(s.Ceiling))),
    rmv: ventilation.length ? ventilation.reduce((a, n) => a + n, 0) * 60000000 / ventilation.length : undefined,
    gases: [...gases.values()].filter(g => !/^off$/i.test(str(g.State) ?? '')).map(mix),
    tanks, tankCount: tanks.length || undefined,
    computers: [{ computer: str(device.Name), serial: str(device.SerialNumber), firmware: str(device.Info?.SW) }],
  }
}

const fitMode: Record<string, string> = {
  single_gas_diving: 'OC', multi_gas_diving: 'OC', gauge_diving: 'Gauge',
  apnea_diving: 'Apnea', apnea_hunting: 'Apnea', ccr_diving: 'CCR',
}

export function fitAdvanced(f: any, s: any, sum: any, records: any[], one: boolean): DiveAdvanced {
  const settings = arr(f.messages?.dive_settings ?? f.dive_settings)[0] ?? {}
  const gases = arr(f.dive_gases ?? f.messages?.dive_gas ?? f.dive_gas).filter(g => g.status !== 'disabled')
  const tanks = one ? arr(f.tank_summaries ?? f.tank_summary) : []
  const devices = arr(f.device_infos ?? f.device_info).filter(d => d.device_index === 0 || d.device_index === 'creator' || d.device_index == null && d.serial_number === f.file_id?.serial_number)
  if (!devices.length && f.file_id) devices.push(f.file_id)
  const t0 = +new Date(s.start_time), elapsed = (r: any) => (+new Date(r.timestamp) - t0) / 1000
  const metrics = sampleMetrics(records.map(r => [elapsed(r), decimal(r.depth) ?? NaN]))
  const temps = temperatures(records.map(r => decimal(r.temperature)))
  return {
    ...metrics, minTemp: decimal(s.min_temperature) ?? temps.minTemp, maxTemp: decimal(s.max_temperature) ?? temps.maxTemp,
    avgDepth: decimal(sum.avg_depth ?? s.avg_depth), surfaceInterval: scaled(sum.surface_interval ?? s.surface_interval, 1 / 60),
    altitude: decimal(s.enhanced_avg_altitude ?? s.avg_altitude), model: str(settings.model),
    gfLow: decimal(settings.gf_low), gfHigh: decimal(settings.gf_high), mode: fitMode[s.sub_sport],
    waterType: str(settings.water_type), density: decimal(settings.water_density),
    cnsStart: decimal(sum.start_cns ?? s.start_cns), cnsEnd: decimal(sum.end_cns ?? s.end_cns), otu: decimal(sum.o2_toxicity ?? s.o2_toxicity),
    sacBar: decimal(sum.avg_pressure_sac), sac: decimal(sum.avg_volume_sac), rmv: decimal(sum.avg_rmv), diveNumber: decimal(sum.dive_number),
    maxAscent: scaled(sum.max_ascent_rate, 60) ?? metrics.maxAscent, maxDescent: scaled(sum.max_descent_rate, 60) ?? metrics.maxDescent,
    gases: gases.map(g => ({ oxygen: decimal(g.oxygen_content), helium: decimal(g.helium_content), gasUse: str(g.mode) })),
    tankCount: tanks.length || undefined, tanks: tanks.map(t => ({ startPressure: decimal(t.start_pressure), endPressure: decimal(t.end_pressure), usedVolume: decimal(t.volume_used) })),
    stops: stops(records, r => r.next_stop_depth === undefined ? undefined : { at: elapsed(r), stopDepth: decimal(r.next_stop_depth), stopTime: decimal(r.next_stop_time) }),
    computers: devices.map(d => ({ computer: str(d.product_name ?? d.garmin_product ?? d.product), serial: str(d.serial_number), firmware: str(d.software_version) })),
  }
}

const csvColumns: Record<string, string[]> = {
  avgDepth: ['average depth', 'avg depth', 'mean depth', 'profundidad media', 'profunditat mitjana'],
  minTemp: ['minimum temperature', 'min temperature', 'min temp', 'temperatura minima'],
  maxTemp: ['maximum temperature', 'max temperature', 'max temp', 'temperatura maxima'],
  surfaceTemp: ['surface temperature', 'surface temp', 'temperatura superficie'],
  airTemp: ['air temperature', 'air temp', 'temperatura aire', 'temperatura aire exterior'],
  surfaceInterval: ['surface interval', 'intervalo en superficie', 'interval en superficie'],
  visibility: ['visibility', 'visibilidad', 'visibilitat'], current: ['current', 'corriente', 'corrent'],
  waves: ['waves', 'oleaje', 'onatge'], weather: ['weather', 'clima', 'temps atmosferic'],
  altitude: ['altitude', 'altitud'], mode: ['dive mode', 'modo de buceo', 'mode de busseig'],
  maxAscent: ['max ascent rate', 'maximum ascent rate', 'ascenso maximo'],
  maxDescent: ['max descent rate', 'maximum descent rate', 'descenso maximo'],
  gfLow: ['gf low', 'gf bajo', 'gf baix'], gfHigh: ['gf high', 'gf alto', 'gf alt'],
  model: ['decompression model', 'modelo de descompresion', 'model de descompressio'],
  ceiling: ['max ceiling', 'maximum ceiling', 'techo maximo'], cns: ['cns', 'max cns'], otu: ['otu', 'otus'],
  cnsStart: ['start cns', 'initial cns'], cnsEnd: ['end cns', 'final cns'],
  oxygen: ['oxygen', 'o2', 'oxigeno', 'oxigen'], helium: ['helium', 'he', 'helio', 'heli'],
  volume: ['tank size', 'tank volume', 'cylinder size', 'cylinder volume', 'volumen botella'],
  startPressure: ['start pressure', 'initial pressure', 'presion inicial'],
  endPressure: ['end pressure', 'final pressure', 'presion final'],
  workPressure: ['working pressure', 'presion de trabajo'],
  tankCount: ['tank count', 'cylinder count', 'numero de botellas'],
  sac: ['sac'], rmv: ['rmv'], suit: ['suit', 'traje', 'vestit'],
  computer: ['dive computer', 'computer model', 'modelo del ordenador'],
  serial: ['serial number', 'serial', 'numero de serie'], firmware: ['firmware'],
  sampleInterval: ['sample interval', 'intervalo de muestreo'], diveNumber: ['dive number', 'numero de inmersion'],
}

export function csvAdvanced(row: Record<string, string>, cols: Record<string, string>): DiveAdvanced {
  const keys = new Map(Object.keys(row).filter(k => k !== cols.temp).map(k => [norm(k.replace(/[[(].*$/, '').trim()), k]))
  const val = (k: string, unit?: string) => {
    const header = csvColumns[k].map(a => keys.get(a)).find(Boolean)
    if (!header) return ''
    const value = row[header]?.trim() ?? ''
    const declared = header.match(/[[(]\s*([^\])]+)\s*[\])]/)?.[1]?.trim()
    return unit && declared && decimal(value) !== undefined ? `${value} ${declared}` : value
  }
  const rate = (k: string) => {
    const raw = val(k, 'm/min')
    return /ft\/min$/i.test(raw) ? scaled(quantity(raw, /ft\/min$/i), 0.3048) : quantity(raw, /m\/min$/i)
  }
  const interval = val('surfaceInterval', 'min')
  const sac = val('sac', 'L/min')
  return {
    avgDepth: metres(val('avgDepth', 'm')), minTemp: celsius(val('minTemp', 'C')), maxTemp: celsius(val('maxTemp', 'C')),
    surfaceTemp: celsius(val('surfaceTemp', 'C')), airTemp: celsius(val('airTemp', 'C')),
    visibility: metres(val('visibility', 'm')), altitude: metres(val('altitude', 'm')), ceiling: metres(val('ceiling', 'm')),
    surfaceInterval: /:|s$|min$/i.test(interval) ? scaled(secs(interval), 1 / 60) : decimal(interval),
    current: val('current'), waves: val('waves'), weather: val('weather'), mode: val('mode'), model: val('model'),
    cns: percent(val('cns', '%')), cnsStart: percent(val('cnsStart', '%')), cnsEnd: percent(val('cnsEnd', '%')), otu: decimal(val('otu')),
    gfLow: percent(val('gfLow', '%')), gfHigh: percent(val('gfHigh', '%')),
    maxAscent: rate('maxAscent'), maxDescent: rate('maxDescent'),
    sacBar: /bar\/min$/i.test(sac) ? quantity(sac, /bar\/min$/i) : undefined,
    sac: quantity(sac, /l\/min$/i), rmv: quantity(val('rmv', 'L/min'), /l\/min$/i), suit: val('suit'),
    diveNumber: decimal(val('diveNumber')), sampleInterval: secs(val('sampleInterval', 's')), tankCount: decimal(val('tankCount')),
    tanks: [{
      oxygen: percent(val('oxygen', '%')), helium: percent(val('helium', '%')), volume: litres(val('volume', 'L')),
      startPressure: bar(val('startPressure', 'bar')), endPressure: bar(val('endPressure', 'bar')), workPressure: bar(val('workPressure', 'bar')),
    }],
    computers: [{ computer: val('computer'), serial: val('serial'), firmware: val('firmware') }],
  }
}
