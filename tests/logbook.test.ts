import { describe, expect, it } from 'vitest'
import { zipSync, strToU8 } from 'fflate'
import { parseCSV, parseFile, parseMares, parseSubsurface, parseSuunto, parseUDDF, fitToDive } from '../src/lib/parsers'
import { buddyJoin, buddySplit, matchDive, splitNew, stats, toCSV, toUDDF } from '../src/lib/logbook'
import { chartCoords, greatCircle, km } from '../src/lib/geo'
import type { Dive, Site } from '../src/types'

const UDDF = `<?xml version="1.0"?><uddf xmlns="http://www.streit.cc/uddf/3.2/" version="3.2.1"><divesite><site id="a"><name>Dofí Nord</name><geography><latitude>42.0485</latitude><longitude>3.2262</longitude></geography></site></divesite>
<profiledata><repetitiongroup id="r"><dive id="1"><informationbeforedive><link ref="buddy1"/><link ref="a"/><datetime>2024-07-14T10:30:00</datetime></informationbeforedive><samples><waypoint><depth>5</depth><divetime>60</divetime><temperature>294.15</temperature></waypoint><waypoint><depth>28.4</depth><divetime>2700</divetime><temperature>288.15</temperature></waypoint></samples><informationafterdive><equipmentused><leadquantity>5,5</leadquantity></equipmentused></informationafterdive></dive>
<dive id="2"><informationbeforedive><datetime>2024-07-14T15:00:00</datetime></informationbeforedive><informationafterdive><greatestdepth>18.25</greatestdepth><diveduration>3000</diveduration></informationafterdive></dive></repetitiongroup></profiledata></uddf>`
const SSRF = `<divelog program='subsurface' version='3'><divesites><site uuid='1a2b' name='El Dofí' gps='42.04850 3.22620'/></divesites><dives><trip date='2023-08-01'><dive number='1' divesiteid='1a2b' date='2023-08-01' time='09:15:00' duration='47:30 min'><buddy>Anna</buddy><notes>Meros &amp; corall</notes><weightsystem weight='2 kg'/><weightsystem weight='1,5 kg'/><divecomputer model='X'><depth max='31.2 m' mean='15 m'/><temperature water='17.0 C'/></divecomputer></dive></trip><dive number='2' date='2023-08-02' time='10:00:00' duration='40:00 min'><divecomputer><sample time='1:00 min' depth='12.0 m'/></divecomputer></dive></dives></divelog>`
const MARES = `<?xml version="1.0" encoding="utf-8"?><exportTrak><locations><location id="1"><title>Dofí Nord</title><country>Spain</country></location></locations><logbooks><logbook>
<dive id="1"><number>1</number><start>2025-06-14T10:20:00</start><maxDepth>24.6</maxDepth><avgDepth>17.2</avgDepth><minTemp>17</minTemp><weight>6,0</weight><comment>Mero &amp; corall</comment><diveProfiles>
<diveProfile><diveProfileTime>0</diveProfileTime><diveProfileDepth>0</diveProfileDepth><diveProfileTemperature>21</diveProfileTemperature></diveProfile><diveProfile><diveProfileTime>60000</diveProfileTime><diveProfileDepth>12.5</diveProfileDepth><diveProfileTemperature>19</diveProfileTemperature></diveProfile>
<diveProfile><diveProfileTime>1500000</diveProfileTime><diveProfileDepth>24.6</diveProfileDepth><diveProfileTemperature>17</diveProfileTemperature></diveProfile><diveProfile><diveProfileTime>2760000</diveProfileTime><diveProfileDepth>0</diveProfileDepth><diveProfileTemperature>18</diveProfileTemperature></diveProfile></diveProfiles></dive>
<dive id="2"><number>2</number><start>2025-06-14T12:45:00</start><maxDepth>30,2</maxDepth><comment/></dive></logbook></logbooks></exportTrak>`
const site = (id: string, name: string, lat: number, lon: number, tier: Site['tier'] = 'dive'): Site => ({ id, name, lat, lon, tier, type: null, cc: 'ES', depth: null, diff: 0, src: 'x', alt: [], also: [] })

describe('importadores', () => {
  it('UDDF: metros, segundos y kelvin', () => {
    const [a, b] = parseUDDF(UDDF)
    expect(a).toMatchObject({ date: '2024-07-14T10:30', name: 'Dofí Nord', lat: 42.0485, lon: 3.2262, maxDepth: 28.4, duration: 45, temp: 15, extra: { weight: 5.5 } })
    expect(b).toMatchObject({ name: '', maxDepth: 18.3, duration: 50 }); expect(b.lat).toBeUndefined(); expect(b.extra).toBeUndefined()
  })
  it('UDDF: lastre en equipmentused antes y después; conserva respaldo antiguo', () => {
    const src = `<uddf><profiledata><repetitiongroup><dive><informationbeforedive><datetime>2024-07-14T10:30:00</datetime><equipmentused><leadquantity unit="kg">4</leadquantity></equipmentused></informationbeforedive></dive><dive><informationbeforedive><datetime>2024-07-14T11:30:00</datetime></informationbeforedive><informationafterdive><leadquantity>3</leadquantity></informationafterdive></dive></repetitiongroup></profiledata></uddf>`
    expect(parseUDDF(src).map(d => d.extra?.weight)).toEqual([4, 3])
  })
  it('Subsurface, con viajes y sin punto', () => {
    const r = parseSubsurface(SSRF); expect(r).toHaveLength(2)
    expect(r.find(d => d.date === '2023-08-01T09:15')).toMatchObject({ name: 'El Dofí', lat: 42.0485, maxDepth: 31.2, duration: 48, temp: 17, buddy: 'Anna', notes: 'Meros & corall', extra: { weight: 3.5 } })
    expect(r.find(d => d.date === '2023-08-02T10:00')).toMatchObject({ maxDepth: 12, duration: 40, extra: { adv: { diveNumber: 2 } } })
  })
  it('CSV en español con ; y coma decimal', () => {
    expect(parseCSV('Fecha;Hora;Lugar;Profundidad (m);Duración;Temperatura;Lastre (kg)\n14/07/2024;9:05;Cap de Creus;22,5;48;19;6,5')[0]).toMatchObject({ date: '2024-07-14T09:05', name: 'Cap de Creus', maxDepth: 22.5, duration: 48, temp: 19, extra: { weight: 6.5 } })
    expect(parseCSV('Fecha;Lugar;Peso\n14/07/2024;Cap de Creus;')[0].extra).toBeUndefined()
  })
  it('CSV imperial y fecha con mes delante', () => {
    const r = parseCSV('Date,Site,Max Depth (ft),Water Temp (F),Duration\n07/14/2024,Molasses Reef,60,80.6,0:45:00\n07/02/2024,French Reef,30,80.6,40')
    expect(r[0]).toMatchObject({ date: '2024-07-14', maxDepth: 18.3, temp: 27, duration: 45 }); expect(r[1].date).toBe('2024-07-02')
  })
  it('FIT de Garmin', () => {
    expect(fitToDive({ sessions: [{ sport: 'diving', start_time: new Date(2024, 6, 14, 10, 30), start_position_lat: 42.05, start_position_long: 3.22, total_elapsed_time: 3100 }], dive_summaries: [{ reference_mesg: 'session', max_depth: 24.36, bottom_time: 2820 }], records: [{ depth: 3, temperature: 21 }, { depth: 24, temperature: 16 }] })[0])
      .toMatchObject({ date: '2024-07-14T10:30', maxDepth: 24.4, duration: 47, temp: 16, lat: 42.05 })
    expect(fitToDive({ sessions: [{ sport: 'running', start_time: new Date() }] })).toEqual([])
  })
  it('Mares Dive Organizer (exportTrak): perfil en milisegundos', async () => {
    const r = parseMares(MARES); expect(r).toHaveLength(2)
    expect(r[0]).toMatchObject({ date: '2025-06-14T10:20', name: 'Dofí Nord', maxDepth: 24.6, duration: 46, temp: 17, notes: 'Mero & corall', source: 'uddf' })
    expect(r[0].profile).toEqual([[0, 0], [60, 12.5], [1500, 24.6], [2760, 0]])
    expect(r[0].extra).toMatchObject({ weight: 6, adv: { avgDepth: 17.2, minTemp: 17, maxTemp: 21, diveNumber: 1 } })
    expect(r[1]).toMatchObject({ date: '2025-06-14T12:45', name: '', maxDepth: 30.2 }); expect(r[1].duration).toBeUndefined()
    expect(await parseFile('mares.xml', strToU8(MARES))).toHaveLength(2)
  })
  it('JSON de la app de Suunto', async () => {
    const j = { DeviceLog: { Header: { DateTime: '2024-10-06T09:33:51.530+02:00', Depth: { Avg: 13.2, Max: 22.65 }, Duration: 3970 }, Samples: [{ Events: [], TimeISO8601: '2024-10-06T09:33:51.530+02:00' }, { Depth: 1.5, Temperature: 302.85, TimeISO8601: '2024-10-06T09:34:01.530+02:00' }, { Depth: 18, Temperature: 300, TimeISO8601: '2024-10-06T09:40:01.530+02:00' }, { Depth: 22, Temperature: 299.15, TimeISO8601: '2024-10-06T09:50:01.530+02:00' }, { Depth: 0, Temperature: 300, TimeISO8601: '2024-10-06T09:55:01.530+02:00' }] } }
    const [d] = parseSuunto(j); expect(d).toMatchObject({ date: '2024-10-06T09:33', maxDepth: 22.7, duration: 66, temp: 26 }); expect(d.profile).toEqual([[10, 1.5], [370, 18], [970, 22], [1270, 0]])
    expect(await parseFile('log.json', strToU8(JSON.stringify(j)))).toHaveLength(1)
    expect(d.extra?.adv).toMatchObject({ avgDepth: 13.2, minTemp: 26, maxTemp: 29.7 })
    await expect(parseFile('x.json', strToU8('{"otra":1}'))).rejects.toThrow('format')
  })
  it('detecta el formato y abre zip', async () => {
    expect(await parseFile('x.zip', zipSync({ 'a/b.uddf': strToU8(UDDF), 'foto.jpg': strToU8('x') }))).toHaveLength(2)
    await expect(parseFile('x.xml', strToU8('<html></html>'))).rejects.toThrow('format')
  })
})
describe('diario', () => {
  it('separa los amigos marcados de lo escrito a mano y los vuelve a juntar', () => {
    expect(buddySplit('ona, Pau,  Marta', ['Ona', 'Biel'])).toEqual({ picked: ['Ona'], other: 'Pau, Marta' })
    expect(buddySplit(undefined, ['Ona'])).toEqual({ picked: [], other: '' })
    expect(buddyJoin(['Ona', 'Biel'], ' Pau ')).toBe('Ona, Biel, Pau')
    expect(buddyJoin([], '  ')).toBeUndefined()
  })
  const S = [site('a', 'Dofí Nord', 42.0486, 3.2263), site('f', 'Escull', 42.0485, 3.2262, 'feature'), site('b1', 'Blue Hole', 28.57, 34.54), site('b2', 'Blue Hole', 17.3, -87.5)]
  it('empareja por GPS y prefiere puntos confirmados', () => expect(matchDive({ ...parseUDDF(UDDF)[0], name: '' }, S)).toMatchObject({ how: 'gps', site: { id: 'a' } }))
  it('por nombre nunca asigna, solo propone', () => { const m = matchDive({ id: '1', date: '2024-01-01', name: 'blue hole', species: [], source: 'csv' }, S); expect(m.site).toBeUndefined(); expect(m.candidates).toHaveLength(2) })
  it('a más de 1 km no asigna solo: propone el más cercano hasta 6 km', () => {
    const d: Dive = { id: '9', date: '2024-01-01', name: '', lat: 42.0486, lon: 3.26, species: [], source: 'fit' }, m = matchDive(d, S)
    expect(m.site).toBeUndefined(); expect(m.candidates.map(x => x.id)).toEqual(['a', 'f'])
    expect(matchDive({ ...d, lon: 3.4 }, S).candidates).toEqual([])
  })
  it('Garmin sin GPS al bajar: usa la salida', () => {
    const f = { sessions: [{ sport: 'diving', start_time: '2023-08-16T20:51:59Z', end_position_lat: 11.587149, end_position_long: 165.510555, total_elapsed_time: 3000 }], records: [{ timestamp: '2023-08-16T20:52:59Z', depth: 12 }] }
    expect(fitToDive(f)[0]).toMatchObject({ lat: 11.587149, lon: 165.510555, maxDepth: 12 })
    // la hora del sitio (Islas Marshall, UTC+12), no la de quien importa
    expect(fitToDive({ ...f, activity: { timestamp: '2023-08-16T22:29:54Z', local_timestamp: '2023-08-17T10:29:54Z' } })[0].date).toBe('2023-08-17T08:51')
    expect(fitToDive({ ...f, sessions: [{ ...f.sessions[0], end_position_lat: undefined }], records: [{ timestamp: '2023-08-17T08:52:59Z', depth: 12, position_lat: 0, position_long: 0 }, { timestamp: '2023-08-17T09:40:00Z', depth: 0, position_lat: 11.5, position_long: 165.5 }] })[0]).toMatchObject({ lat: 11.5, lon: 165.5 })
  })
  it('sin nombre ni GPS no falla', () => expect(matchDive(parseUDDF(UDDF)[1], S)).toMatchObject({ how: 'none', candidates: [] }))
  it('reimportar no duplica', () => { const a = parseUDDF(UDDF); expect(splitNew(a, parseUDDF(UDDF))).toMatchObject({ added: [], duplicates: 2 }) })
  it('ida y vuelta sin pérdidas', () => {
    const d: Dive = { id: '1', date: '2024-07-14T10:30', name: 'L’Illa <"Gran"> & co', lat: 42.0485, lon: 3.2262, maxDepth: 28.4, duration: 45, temp: 15, notes: 'línia 1\nlínia 2, "cita"', buddy: 'Anna', species: ['Muraena helena', 'Mola mola'], source: 'csv' }
    const { id: _1, buddy: _b, species: _s, source: _o, ...core } = d
    expect(parseUDDF(toUDDF([d]))[0]).toMatchObject(core); const { id: _2, ...all } = d; expect(parseCSV(toCSV([d]))[0]).toMatchObject(all)
  })
  it('estadísticas con diario vacío', () => expect(stats([], () => undefined)).toMatchObject({ count: 0, minutes: 0, deep: undefined }))
})
describe('geo', () => {
  it('coordenadas náuticas', () => { expect(chartCoords(42.047, 3.224)).toBe('42°02.8′N 3°13.4′E'); expect(chartCoords(-0.9999, -90.5)).toBe('1°00.0′S 90°30.0′W') })
  it('distancia y antimeridiano', () => { expect(km(0, 179.5, 0, -179.5)).toBeCloseTo(111.2, 0); const g = greatCircle([179, 0], [-179, 0]); expect(Math.abs(g.at(-1)![0] - g[0][0])).toBeLessThan(3) })
})
