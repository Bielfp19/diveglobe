import { FitBaseType, FitEncoder } from 'fit-file-parser/encoder'
import { expect, it } from 'vitest'
import { parseCSV, parseFile, parseSubsurface, parseSuunto, parseUDDF, fitToDive } from '../src/lib/parsers'

it('FIT binario: resumen, mezclas, ajustes y presión de botella en mensajes separados', async () => {
  const u8 = (number: number, value: number) => ({ number, value, size: 1, baseType: FitBaseType.Uint8 })
  const u16 = (number: number, value: number) => ({ number, value, size: 2, baseType: FitBaseType.Uint16 })
  const u32 = (number: number, value: number) => ({ number, value, size: 4, baseType: FitBaseType.Uint32 })
  const en = (number: number, value: number) => ({ ...u8(number, value), baseType: FitBaseType.Enum })
  const fit = new FitEncoder()
    .writeMessage(18, [u32(2, 1100000000), en(5, 53), en(6, 53)])
    .writeMessage(268, [u16(0, 18), u32(2, 12500), u16(14, 1820), u32(23, 150)])
    .writeMessage(258, [u8(2, 30), u8(3, 80)])
    .writeMessage(259, [u8(0, 0), u8(1, 32)])
    .writeMessage(323, [u16(1, 21000), u16(2, 7500)])
    .close()
  const [d] = await parseFile('ejemplo.fit', fit)
  expect(d.extra?.adv).toMatchObject({
    avgDepth: 12.5, rmv: 18.2, maxAscent: 9, gfLow: 30, gfHigh: 80,
    gases: [{ oxygen: 32, helium: 0 }], tanks: [{ startPressure: 210, endPressure: 75 }],
  })
})

it('FIT no cruza resúmenes ni temperaturas de dos sesiones', () => {
  const sessions = [0, 1].map(message_index => ({
    message_index, sport: 'diving', start_time: `2025-01-01T1${message_index}:00:00Z`, timestamp: `2025-01-01T1${message_index}:45:00Z`,
  }))
  const [a, b] = fitToDive({
    sessions,
    dive_summaries: [1, 0].map(reference_index => ({ reference_mesg: 'session', reference_index, avg_depth: 10 + reference_index })),
    records: [0, 1].map(i => ({ timestamp: `2025-01-01T1${i}:15:00Z`, depth: 12, temperature: 20 + i })),
  })
  expect(a.extra?.adv).toMatchObject({ avgDepth: 10, maxTemp: 20 })
  expect(b.extra?.adv).toMatchObject({ avgDepth: 11, maxTemp: 21 })
})

it('UDDF: mezcla referenciada, SI a litros y bar, registros viejos sin datos extra', () => {
  const [a, b] = parseUDDF(`<uddf><gasdefinitions><mix id="nx"><o2>0.32</o2><he>0</he></mix></gasdefinitions>
    <profiledata><repetitiongroup><dive><informationbeforedive><datetime>2025-01-01</datetime></informationbeforedive>
    <tankdata><link ref="nx"/><tankvolume>0.012</tankvolume><tankpressurebegin>21000000</tankpressurebegin><tankpressureend>7500000</tankpressureend><breathingconsumptionvolume>0.0003</breathingconsumptionvolume></tankdata>
    <samples><waypoint><divetime>40</divetime><divemode type="opencircuit"/><cns>5</cns><decostop kind="mandatory" decodepth="3" duration="60"/></waypoint></samples>
    <informationafterdive><averagedepth>12.5</averagedepth><lowesttemperature>290.15</lowesttemperature></informationafterdive></dive>
    <dive><informationbeforedive><datetime>2025-01-02</datetime></informationbeforedive></dive></repetitiongroup></profiledata></uddf>`)
  expect(a.extra?.adv).toMatchObject({
    avgDepth: 12.5, minTemp: 17, tankCount: 1, mode: 'opencircuit', cns: 5,
    tanks: [{ oxygen: 32, helium: 0, volume: 12, startPressure: 210, endPressure: 75, sac: 18 }],
    stops: [{ at: 40, stopDepth: 3, stopTime: 60 }],
  })
  expect(b.extra).toBeUndefined()
})

it('Suunto Ocean JSON: dos sensores para el mismo gas y sus unidades SI', () => {
  const [d] = parseSuunto({ DeviceLog: {
    Header: {
      DateTime: '2025-01-01T10:00:00Z', SampleInterval: 10, Device: { Name: 'Porvoo', SerialNumber: 'DEMO' },
      Diving: { SurfacePressure: 100000, Algorithm: 'Bühlmann', Gases: [{ GasNumber: 0, Oxygen: 0.32, TankSize: 0.012 }] },
    },
    Samples: [
      { TimeISO8601: '2025-01-01T10:00:00Z', Depth: 10, Ceiling: 3, Cylinders: [{ GasNumber: 0, Pressure: 20000000, Pressure2: 19000000 }] },
      { TimeISO8601: '2025-01-01T10:00:10Z', Depth: 9, Ceiling: 4, Cylinders: [{ GasNumber: 0, Pressure: 18000000, Pressure2: 17000000 }] },
    ],
  } })
  expect(d.extra?.adv).toMatchObject({
    sampleInterval: 10, surfacePressure: 1, ceiling: 4, model: 'Bühlmann',
    tanks: [{ oxygen: 32, volume: 12, startPressure: 200, endPressure: 180 }, { oxygen: 32, startPressure: 190, endPressure: 170 }],
    computers: [{ computer: 'Porvoo', serial: 'DEMO' }],
  })
})

it('Subsurface conserva dos ordenadores, dos botellas y las paradas indicadas', () => {
  const [d] = parseSubsurface(`<divelog><dives><dive date="2025-01-01" visibility="4">
    <cylinder o2="32%" size="12 l" start="200 bar"/><cylinder o2="50%" size="7 l" end="650 psi"/>
    <divecomputer model="Modelo A"><extradata key="Firmware Version" value="2.3"/><depth mean="10 m"/>
    <sample time="10:00 min" depth="6 m" in_deco="1" stopdepth="3 m" stoptime="2:00 min"/>
    <sample time="10:10 min" depth="5 m" cns="12%"/></divecomputer>
    <divecomputer model="Modelo B"><extradata key="Serial Number" value="DEMO"/></divecomputer>
    </dive></dives></divelog>`)
  expect(d.extra?.adv).toMatchObject({
    avgDepth: 10, visibilityRating: 4, cns: 12, sampleInterval: 10, maxAscent: 6,
    tanks: [{ oxygen: 32, volume: 12, startPressure: 200 }, { oxygen: 50, volume: 7, endPressure: 44.816 }],
    computers: [{ computer: 'Modelo A', firmware: '2.3' }, { computer: 'Modelo B', serial: 'DEMO' }],
    stops: [{ at: 600, stopDepth: 3, stopTime: 120 }],
  })
})

it('CSV: unidades de cabecera y descarte de números absurdos o texto mezclado', () => {
  const [valid, invalid] = parseCSV('Fecha;Average Depth (ft);Maximum Temperature (F);O2 (%);Start Pressure (psi);GF Low;Lastre\n'
    + '2025-01-01;50;68;32;3000;0;4\n2025-01-02;-50;texto;101;bar 200;40 error;')
  expect(valid.extra).toMatchObject({
    weight: 4, adv: { avgDepth: 15.24, maxTemp: 20, gfLow: 0, tanks: [{ oxygen: 32, startPressure: 206.843 }] },
  })
  expect(invalid.extra).toBeUndefined()
})
