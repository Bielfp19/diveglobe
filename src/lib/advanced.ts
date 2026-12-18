import type { Key } from '../i18n'
import type { Dive, DiveAdvanced } from '../types'

interface Field { key: string; label: Key; unit?: string; min?: number; max?: number }

export const fields = {
  gas: [
    { key: 'sacBar', label: 'advSacBar', unit: 'bar/min', min: 0, max: 100 },
    { key: 'sac', label: 'advSac', unit: 'L/min', min: 0, max: 1000 },
    { key: 'rmv', label: 'advRmv', unit: 'L/min', min: 0, max: 1000 },
    { key: 'tankCount', label: 'advTankCount', unit: '', min: 0, max: 1000 },
  ],
  deco: [
    { key: 'model', label: 'advModel' },
    { key: 'gfLow', label: 'advGfLow', unit: '%', min: 0, max: 100 },
    { key: 'gfHigh', label: 'advGfHigh', unit: '%', min: 0, max: 100 },
    { key: 'ceiling', label: 'advCeiling', unit: 'm', min: 0, max: 400 },
    { key: 'cnsStart', label: 'advCnsStart', unit: '%', min: 0, max: 10000 },
    { key: 'cnsEnd', label: 'advCnsEnd', unit: '%', min: 0, max: 10000 },
    { key: 'cns', label: 'advCns', unit: '%', min: 0, max: 10000 },
    { key: 'otu', label: 'advOtu', unit: '', min: 0, max: 100000 },
    { key: 'surfaceInterval', label: 'advSurfaceInterval', unit: 'min', min: 0, max: 10000000 },
  ],
  water: [
    { key: 'avgDepth', label: 'advAvgDepth', unit: 'm', min: 0, max: 400 },
    { key: 'minTemp', label: 'advMinTemp', unit: '°C', min: -5, max: 60 },
    { key: 'maxTemp', label: 'advMaxTemp', unit: '°C', min: -5, max: 60 },
    { key: 'surfaceTemp', label: 'advSurfaceTemp', unit: '°C', min: -5, max: 60 },
    { key: 'airTemp', label: 'advAirTemp', unit: '°C', min: -90, max: 65 },
    { key: 'visibility', label: 'advVisibility', unit: 'm', min: 0, max: 300 },
    { key: 'visibilityRating', label: 'advVisibilityRating', unit: '', min: 0, max: 5 },
    { key: 'current', label: 'advCurrent' },
    { key: 'waves', label: 'advWaves' },
    { key: 'weather', label: 'advWeather' },
    { key: 'altitude', label: 'advAltitude', unit: 'm', min: -500, max: 9000 },
    { key: 'waterType', label: 'advWaterType' },
    { key: 'density', label: 'advDensity', unit: 'kg/m³', min: 900, max: 1300 },
    { key: 'surfacePressure', label: 'advSurfacePressure', unit: 'bar', min: 0, max: 2 },
    { key: 'maxAscent', label: 'advMaxAscent', unit: 'm/min', min: 0, max: 500 },
    { key: 'maxDescent', label: 'advMaxDescent', unit: 'm/min', min: 0, max: 500 },
  ],
  equipment: [
    { key: 'mode', label: 'advMode' },
    { key: 'suit', label: 'advSuit' },
    { key: 'sampleInterval', label: 'advSampleInterval', unit: 's', min: 0, max: 3600 },
    { key: 'diveNumber', label: 'advDiveNumber', unit: '', min: 0, max: 10000000 },
  ],
  tanks: [
    { key: 'oxygen', label: 'advOxygen', unit: '%', min: 0, max: 100 },
    { key: 'helium', label: 'advHelium', unit: '%', min: 0, max: 100 },
    { key: 'volume', label: 'advVolume', unit: 'L', min: 0, max: 100 },
    { key: 'startPressure', label: 'advStartPressure', unit: 'bar', min: 0, max: 700 },
    { key: 'endPressure', label: 'advEndPressure', unit: 'bar', min: 0, max: 700 },
    { key: 'workPressure', label: 'advWorkPressure', unit: 'bar', min: 0, max: 700 },
    { key: 'usedVolume', label: 'advUsedVolume', unit: 'L', min: 0, max: 50000 },
    { key: 'sac', label: 'advSac', unit: 'L/min', min: 0, max: 1000 },
    { key: 'gasUse', label: 'advGasUse' },
  ],
  gases: [
    { key: 'oxygen', label: 'advOxygen', unit: '%', min: 0, max: 100 },
    { key: 'helium', label: 'advHelium', unit: '%', min: 0, max: 100 },
    { key: 'gasUse', label: 'advGasUse' },
  ],
  computers: [
    { key: 'computer', label: 'advComputer' },
    { key: 'serial', label: 'advSerial' },
    { key: 'firmware', label: 'advFirmware' },
  ],
  stops: [
    { key: 'at', label: 'advAt', unit: 's', min: 0, max: 120000 },
    { key: 'stopDepth', label: 'advStopDepth', unit: 'm', min: 0, max: 400 },
    { key: 'stopTime', label: 'advStopTime', unit: 's', min: 0, max: 72000 },
  ],
} satisfies Record<string, Field[]>

export const advancedGroups = {
  gas: 'advGas', deco: 'advDeco', water: 'advWater', equipment: 'advEquipment',
} as const
export const advancedLists = {
  tanks: 'advTanks', gases: 'advGases', stops: 'advStops', computers: 'advComputers',
} as const
export type AdvancedList = keyof typeof advancedLists
export const listGroup = { tanks: 'gas', gases: 'gas', stops: 'deco', computers: 'equipment' } as const
export const scalarGroups = Object.keys(advancedGroups) as (keyof typeof advancedGroups)[]
export const listGroups = Object.keys(advancedLists) as AdvancedList[]

/** Un número completo, con coma decimal opcional. Las unidades se convierten en el importador. */
export function decimal(value: unknown): number | undefined {
  if (typeof value === 'string') {
    const raw = value.trim().replace(',', '.')
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw)) return
    value = Number(raw)
  }
  if (typeof value === 'number' && Number.isFinite(value)) return value
}

function values(spec: Field[], input: unknown) {
  const result: Record<string, string | number> = {}
  if (!input || typeof input !== 'object') return result
  for (const { key, min, max } of spec) {
    const raw = (input as Record<string, unknown>)[key]
    if (min === undefined) {
      if (typeof raw === 'string' && raw.trim()) result[key] = raw.trim().slice(0, 120)
    } else {
      const n = decimal(raw)
      if (n !== undefined && n >= min && n <= max!) result[key] = Math.round(n * 1000) / 1000
    }
  }
  return result
}

export function cleanAdvanced(raw?: DiveAdvanced): DiveAdvanced | undefined {
  const result: DiveAdvanced = Object.assign({}, ...scalarGroups.map(group => values(fields[group], raw)))
  for (const list of listGroups) {
    const input = raw?.[list]
    if (!Array.isArray(input)) continue
    const rows = input.map(row => values(fields[list], row)).filter(row => Object.keys(row).length)
    if (rows.length) Object.assign(result, { [list]: rows })
  }
  return Object.keys(result).length ? result : undefined
}

export function withAdvanced(extra: Dive['extra'], raw?: DiveAdvanced): Dive['extra'] {
  const result = { ...extra }, adv = cleanAdvanced(raw)
  if (adv) result.adv = adv
  else delete result.adv
  return Object.keys(result).length ? result : undefined
}
