import { useEffect, useMemo, useRef, useState } from 'react'
import { LocateFixed, Trash2, X } from 'lucide-react'
import { country, useStore, useT } from '../store'
import { around, compass, dropZone, forecast, lastSea, saveZone, zones, type Sea, type Zone } from '../lib/boat'
import { DiveForm } from './DiveForm'
import { Hand } from './Gear'
import type { Dive } from '../types'

/** Aguja: la mitad naranja apunta al rumbo, con el norte arriba. */
const Needle = ({ deg }: { deg: number }) => <svg className="needle" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21" fill="#fff" stroke="#0b1a20" strokeWidth="4" /><path d="M24 3.500V9" stroke="#0b1a20" strokeWidth="4" /><g transform={`rotate(${deg} 24 24)`}><path d="M24 8 31 25H17Z" fill="#ff5126" stroke="#0b1a20" strokeWidth="3" strokeLinejoin="round" /><path d="M24 40 31 25H17Z" fill="#0b1a20" stroke="#0b1a20" strokeWidth="3" strokeLinejoin="round" /></g></svg>
const stamp = (ms: number) => { const d = new Date(ms), p = (n: number) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}` }

/** Para la cubierta: sol de cara, manos mojadas y cobertura dudosa. Letra enorme, negro sobre blanco y pocos botones. */
export function Boat() {
  const s = useStore(), t = useT(), ref = useRef<HTMLDialogElement>(null), [gps, setGps] = useState<'ask' | 'ok' | 'no'>('ask'), [tries, setTries] = useState(0), [sea, setSea] = useState<Sea | null | undefined>(), [form, setForm] = useState<Partial<Dive> | null>(null)
  const [have, setHave] = useState<Zone[]>(zones), [step, setStep] = useState<number | null>(null), [fail, setFail] = useState(false), job = useRef<AbortController | null>(null), count = useRef(s.dives.length)
  useEffect(() => { ref.current?.showModal(); return () => job.current?.abort() }, [])
  useEffect(() => {
    if (!navigator.geolocation) return setGps('no'); setGps(g => g === 'ok' ? g : 'ask')
    const id = navigator.geolocation.watchPosition(p => { setGps('ok'); s.set({ here: { lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy } }) }, () => setGps(g => g === 'ok' ? g : 'no'), { enableHighAccuracy: true, timeout: 15000, maximumAge: 20000 })
    return () => navigator.geolocation.clearWatch(id)
  }, [tries])
  useEffect(() => { // que no se apague la pantalla mientras se mira
    let l: any, live = true; const on = () => { if (document.visibilityState === 'visible') (navigator as any).wakeLock?.request('screen').then((x: any) => { if (live) l = x; else void x.release() }, () => {}) }
    on(); document.addEventListener('visibilitychange', on); return () => { live = false; document.removeEventListener('visibilitychange', on); void l?.release?.() }
  }, [])
  const lat = s.here?.lat ?? s.center[0], lon = s.here?.lon ?? ((s.center[1] + 540) % 360) - 180, key = `${lat.toFixed(2)},${lon.toFixed(2)}`
  const near = useMemo(() => around([...s.custom, ...s.sites], lat, lon), [lat.toFixed(4), lon.toFixed(4), s.sites, s.custom])
  useEffect(() => {
    if (gps === 'ask') return; const c = new AbortController(), old = lastSea(lat, lon); setSea(old); if (old && Date.now() - old.at < 18e5) return
    forecast(lat, lon, c.signal).then(x => !c.signal.aborted && setSea(x), () => !c.signal.aborted && setSea(old ?? null)); return () => c.abort()
  }, [key, gps])
  // si se apunta la inmersión desde aquí, se pasa a su ficha
  useEffect(() => { if (s.dives.length > count.current) { const d = s.dives.at(-1)!; s.set({ boat: false }); s.openDive(d.id) } count.current = s.dives.length }, [s.dives.length])

  const num = (x: number, d = 1) => x.toLocaleString(s.lang, { minimumFractionDigits: d, maximumFractionDigits: d }), far = (d: number) => d < 1 ? `${Math.round(d * 100) * 10} m` : `${num(d, d < 10 ? 1 : 0)} km`
  const skip = sea ? sea.hours.findIndex((_, i, a) => Date.now() - sea.at < 36e5 * (i + 1) || i === a.length - 1) : 0, hours = sea?.hours.slice(Math.max(0, skip)) ?? [], now = hours[0], cols = hours.filter((_, i) => i % 3 === 0).slice(0, 9), top = Math.max(1, ...cols.map(h => h.wave ?? 0)), old = sea ? Math.floor((Date.now() - sea.at) / 6e4) : 0
  const out = () => { const n = near[0]?.d < 3 ? near[0].s : undefined; setForm({ name: n?.name ?? '', siteId: n?.id, lat: n?.lat ?? (gps === 'ok' ? +lat.toFixed(5) : undefined), lon: n?.lon ?? (gps === 'ok' ? +lon.toFixed(5) : undefined), date: stamp(Date.now() - 3e6) }) }
  const get = async () => { const c = job.current = new AbortController(); setFail(false); setStep(0); let seen = 0; try { await saveZone(near[0]?.s.name ?? `${num(lat, 2)}, ${num(lon, 2)}`, lat, lon, s.sites, p => { if (p - seen > .01 || p === 1) { seen = p; setStep(p) } }, c.signal); setHave(zones()) } catch { if (!c.signal.aborted) setFail(true) } if (!c.signal.aborted) setStep(null) }
  return <dialog ref={ref} className="boat" onClose={e => { if (e.target === ref.current) s.set({ boat: false }) }} aria-labelledby="boat-t"><div className="deck2">
    <header><h2 id="boat-t">{t('boat')}</h2><button className="icon" onClick={() => ref.current?.close()} aria-label={t('close')}><X /></button></header>
    <button className="btn primary huge" onClick={out}><Hand sign="up" size={58} />{t('outNow')}</button>
    <p className="fix" role="status">{gps === 'ask' ? t('finding') : gps === 'no' ? t('noGps') : <><LocateFixed />{num(Math.abs(lat), 4)}° {lat < 0 ? 'S' : 'N'}, {num(Math.abs(lon), 4)}° {lon < 0 ? (s.lang === 'en' ? 'W' : 'O') : 'E'} <small>{t('ofGps')} {Math.round(s.here!.acc)} m</small></>}</p>
    {gps === 'no' && <button className="btn" onClick={() => setTries(tries + 1)}><LocateFixed />{t('tryGps')}</button>}

    {gps !== 'ask' && <section><h3>{t('near')}</h3>{near.length ? <ul className="around">{near.map(({ s: x, d, b }) => <li key={x.id}><button onClick={() => { s.set({ boat: false }); s.select(x) }}><Needle deg={b} /><span><b>{x.name}</b><small>{[x.depth && `${x.depth} m`, x.type && t(x.type as 'reef')].filter(Boolean).join(', ') || country(x.cc, s.lang)}</small></span><span className="dist"><b>{far(d)}</b><small>{compass(b, s.lang)}</small></span></button></li>)}</ul> : <p>{t('nearNone')}</p>}</section>}

    {gps !== 'ask' && <section><h3>{t('seaT')}</h3>{sea === undefined ? <p role="status">{t('loading')}</p> : !sea ? <p>{t('seaFail')}</p> : <>
      <dl className="now">{now?.wave !== undefined && <div><dt>{t('waves')}</dt><dd>{num(now.wave)}<small>m</small></dd></div>}{now?.wind !== undefined && <div><dt>{t('wind')}{now.windFrom !== undefined && ` ${compass(now.windFrom, s.lang)}`}</dt><dd>{Math.round(now.wind)}<small>kn</small></dd>{now.gust !== undefined && <dd className="g">{t('gusts')} {Math.round(now.gust)}</dd>}</div>}{sea.temp !== undefined && <div><dt>{t('water')}</dt><dd>{num(sea.temp, 0)}<small>°C</small></dd></div>}</dl>
      <div className="hours" tabIndex={0} role="group" aria-label={t('seaT')}><table><thead><tr><td />{cols.map((h, i) => <th key={h.t} scope="col">{i ? `${+h.t.slice(11, 13)} h` : t('nowW')}</th>)}</tr></thead><tbody>{cols.some(h => h.wave !== undefined) && <tr className="wv"><th scope="row">{t('waves')}, m</th>{cols.map(h => <td key={h.t}>{h.wave !== undefined && <i style={{ height: `${h.wave / top * 100}%` }} />}<b>{h.wave === undefined ? '–' : num(h.wave)}</b></td>)}</tr>}<tr><th scope="row">{t('wind')}, kn</th>{cols.map(h => <td key={h.t}><b>{h.wind === undefined ? '–' : Math.round(h.wind)}</b><small>{h.windFrom !== undefined && compass(h.windFrom, s.lang)}</small></td>)}</tr></tbody></table></div>
      <p className={old > 180 ? 'aged' : ''}>{old < 20 ? t('agoNow') : `${t('ago')} ${old < 120 ? `${old} min` : `${Math.round(old / 60)} h`}`}. {t('seaModel')} <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a></p></>}</section>}

    {'caches' in window && <section><h3>{t('offT')}</h3><p>{t('offHint')}</p>{step !== null ? <div className="getting"><progress value={step} max={1} aria-label={t('offGet')} /><b>{Math.round(step * 100)} %</b><button className="btn" onClick={() => { job.current?.abort(); setStep(null) }}>{t('cancel')}</button></div> : <button className="btn" disabled={gps === 'ask'} onClick={get}>{t('offGet')}</button>}{fail && <p className="msg" role="alert">{t('offFail')}</p>}
      {have.length > 0 && <><h4>{t('offHave')}</h4><ul className="zones">{have.map(z => <li key={z.id}><button className="go" onClick={() => { s.set({ boat: false }); s.open(null); s.go(z.lat, z.lon, 12) }}><b>{z.name}</b><small>{new Date(z.at).toLocaleDateString(s.lang, { dateStyle: 'medium' })}, {num(z.mb, 0)} MB</small></button><button className="icon" onClick={() => void dropZone(z.id).then(() => setHave(zones()))} aria-label={`${t('remove')}: ${z.name}`}><Trash2 /></button></li>)}</ul></>}</section>}
  </div>{form && <DiveForm initial={form} onClose={() => setForm(null)} />}</dialog>
}
