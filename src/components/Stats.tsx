import { useMemo, useState, type ReactNode } from 'react'
import { country, useStore, useT } from '../store'
import type { Dive } from '../types'
import type { Key } from '../i18n'
import { stats } from '../lib/logbook'
import { buddyOf, passport, perYear, records } from '../lib/numbers'
import { POINTS, type Board, type Row } from '../lib/points'
import { logged } from '../lib/cards'
import { norm } from '../lib/geo'
import { showInWorld } from '../account'
import { Band, Panel } from './Panel'
import { LogNav, ReefFloor } from './Album'
import { Stamp, inkDate } from './Gear'
import { Face } from './Friends'
import { questOf, useMine } from './Card'
import { useSpecies } from './Species'
import { GoogleButton, useGate } from './Account'
import { yearLabelIndices } from '../lib/yearLabels'

/** «Cifras»: lo que cuenta un buceador. Pasaporte, récords, los años y, con cuenta, los puntos y las clasificaciones. */
export function StatsPanel() {
  const s = useStore(), t = useT(), gate = useGate(), { find } = useSpecies(), cards = useMine()
  const pass = useMemo(() => passport(s.dives, s.byId), [s.dives, s.byId]), rec = useMemo(() => records(s.dives, s.byId), [s.dives, s.byId])
  const years = useMemo(() => perYear(s.dives), [s.dives]), pal = useMemo(() => buddyOf(s.dives), [s.dives]), st = useMemo(() => stats(s.dives, () => undefined), [s.dives])
  const first = useMemo(() => s.dives.reduce<Dive | undefined>((m, d) => !m || d.date < m.date ? d : m, undefined), [s.dives])
  // misiones completadas: los seis del sobre en una inmersión hecha (no solo apuntada)
  const done = useMemo(() => s.dives.filter(d => { const q = questOf(d); if (!q || !logged(d, s.media)) return false; const k = new Set(d.species.map(n => norm(find(n).sci))); return q.every(n => k.has(norm(n))) }).length, [s.dives, s.media, find])
  const n = (x: number, one: Key, many: Key) => <><b>{x.toLocaleString(s.lang)}</b>{' '}{t(x === 1 ? one : many)}</>
  const m = (x?: number) => x === undefined ? '' : `${x.toLocaleString(s.lang)} m`, hours = st.minutes >= 60 ? `${Math.floor(st.minutes / 60)} h${st.minutes % 60 ? ` ${st.minutes % 60} min` : ''}` : `${st.minutes} min`
  const zones = pass.reduce((a, c) => a + c.zones, 0)

  return <Panel title={t('statsT')} sub={<LogNav at="stats" />} bed={<ReefFloor />} className="log nums" line={s.dives.length > 0}>
    <Band k={1} className="sum">
      <p className="say big">{s.dives.length ? <>{n(st.count, 'dive1', 'dives')}{pass.length > 0 && <>, {n(pass.length, 'country1', 'countriesN')}, {n(zones, 'zone1', 'zonesN')}</>}{done > 0 && <>, {n(done, 'missionDone1', 'missionsDone')}</>}.</> : t('noStats')}</p>
      {s.points && <p className="pts"><b>{s.points.ever.mine.all.points.toLocaleString(s.lang)}</b> {t('pointsN')}</p>}
    </Band>

    {pass.length > 0 && <Band k="note" className="pass"><h3>{t('passportT')}</h3>
      <div className="stamps">{pass.map(c => <Stamp key={c.cc} name={country(c.cc, s.lang)} place={[`${c.n} ${t(c.n === 1 ? 'dive1' : 'dives')}`, c.zones > 1 && `${c.zones} ${t('zonesN')}`].filter(Boolean).join(' · ')} date={inkDate(c.first, s.lang)} type={c.type} cc={c.cc} depth={m(c.deep)} />)}</div>
    </Band>}

    {s.dives.length > 0 && <Band k="note" className="recs"><h3>{t('recordsT')}</h3>
      <dl>{([['recDeep', rec.deep, m(rec.deep?.maxDepth)], ['recLong', rec.long, rec.long && `${rec.long.duration} min`], ['recCold', rec.cold, rec.cold && `${rec.cold.temp} °C`], ['recWarm', rec.warm, rec.warm && rec.warm !== rec.cold && `${rec.warm.temp} °C`]] as const).map(([k, d, v]) => d && v ? <Rec key={k} k={k} v={v} d={d} /> : null)}
        {rec.fav && <div><dt>{t('recFav')}</dt><dd><button className="go" disabled={!rec.fav.siteId} onClick={() => { const x = rec.fav?.siteId && s.byId.get(rec.fav.siteId); if (x) s.select(x) }}><b>{rec.fav.n} {t('timesN')}</b><small>{rec.fav.name}</small></button></dd></div>}</dl>
    </Band>}

    {years.length > 0 && <Band k={2} className="yrs"><h3>{t('yearsT')}</h3>
      <Years l={years} label={t('perYearT')} unit={(x: number) => `${x} ${t(x === 1 ? 'dive1' : 'dives')}`} />
      <dl className="nfacts">
        {st.minutes > 0 && <div><dt>{t('hours')}</dt><dd>{hours}</dd></div>}
        {first && <div><dt>{t('firstDive')}</dt><dd><button className="go" onClick={() => s.openDive(first.id)}>{inkDate(first.date, s.lang)}<small>{first.name || (first.siteId && s.byId.get(first.siteId)?.name)}</small></button></dd></div>}
        {pal && pal.n > 1 && <div><dt>{t('buddyT')}</dt><dd>{pal.name}<small>{pal.n} {t('dives')}</small></dd></div>}
        {st.species > 0 && <div><dt>{t('species')}</dt><dd>{st.species}</dd></div>}
        {cards.size > 0 && <div><dt>{t('cardsN')}</dt><dd>{cards.size}</dd></div>}
      </dl>
    </Band>}

    {gate ? <Band k={3}><h3>{t('pointsT')}</h3><p>{t('pointsIn')}</p><GoogleButton /></Band> : s.acct && <Points />}
  </Panel>
}

function Rec({ k, v, d }: { k: Key; v: string; d: Dive }) {
  const s = useStore(), t = useT(), name = d.name || (d.siteId && s.byId.get(d.siteId)?.name) || ''
  return <div><dt>{t(k)}</dt><dd><button className="go" onClick={() => s.openDive(d.id)}><b>{v}</b><small>{[name, inkDate(d.date, s.lang)].filter(Boolean).join(' · ')}</small></button></dd></div>
}

/** Barras de inmersiones por año: etiquetas espaciadas y extremos siempre visibles. */
function Years({ l, label, unit }: { l: [number, number][]; label: string; unit: (x: number) => string }) {
  const top = Math.max(...l.map(x => x[1])), best = l.findIndex(x => x[1] === top), ticks = yearLabelIndices(l.length)
  return <figure className="bars"><figcaption>{label}</figcaption>
    <ol className={l.length > 6 ? 'dense' : ''}>{l.map(([y, x], i) => <li key={y} tabIndex={0} aria-label={`${y}: ${unit(x)}`} className={`${i === best ? 'lab ' : ''}${ticks.has(i) ? 'tick ' : ''}${i === 0 ? 'year-first ' : ''}${i === l.length - 1 ? 'year-last' : ''}`}>
      <b>{x}</b><i style={{ height: `${x / top * 100}%` }} /><small>{y}</small></li>)}</ol>
  </figure>
}

/** Los puntos, cómo se ganan y las dos clasificaciones. Las cuentas vienen del servidor. */
function Points() {
  const s = useStore(), t = useT(), [ever, setEver] = useState(false), [busy, setBusy] = useState(false), p = s.points
  if (!p) return <Band k={3}><h3>{t('pointsT')}</h3><p>{t('pointsWait')}</p></Band>
  const b: Board = ever ? p.ever : p.now, a = b.mine.all, shown = !!s.acct?.ranking
  const line = (x: number, one: Key, many: Key, per: number) => <li><span><b>{x}</b> {t(x === 1 ? one : many)}</span><i>×{per}</i><em>{x * per}</em></li>
  const flip = async (on: boolean) => { setBusy(true); try { await showInWorld(on) } catch (e) { console.warn('ranking', e) } finally { setBusy(false) } }
  const w = b.world, place = w.home ? country(w.home, s.lang) : ''
  return <>
    <Band k={3} className="pts-b"><h3>{t('pointsT')}</h3>
      <div className="seg" role="group">{([[false, 'thisYear'], [true, 'everT']] as const).map(([v, k]) => <button key={k} className="btn" aria-pressed={ever === v} onClick={() => setEver(v)}>{k === 'thisYear' ? p.year : t(k)}</button>)}</div>
      <p className="hero"><b>{a.points.toLocaleString(s.lang)}</b> {t(a.points === 1 ? 'point1' : 'pointsN')}</p>
      <ul className="ptsum">{line(a.scored, 'dive1', 'dives', POINTS.dive)}{line(a.zones, 'zone1', 'zonesN', POINTS.zone)}{line(a.countries, 'country1', 'countriesN', POINTS.country)}{line(a.missions, 'missionDone1', 'missionsDone', POINTS.mission)}</ul>
      <p className="note">{t('ptCap')}</p>
      {a.unverified > 0 && <p className="note nwarn"><b>{a.unverified}</b> {t(a.unverified === 1 ? 'unverified1' : 'unverifiedN')}: {t('unverifiedHint')}</p>}
    </Band>
    <Band k={4} className="board"><h3>{t('friendsBoard')}</h3>
      {b.friends.length > 1 ? <ol className="ranks">{b.friends.map((f, i) => <Rank key={f.id} r={{ rank: i + 1, name: f.name, color: f.color, photo: f.photo, points: f.points, missions: f.missions, me: f.me }} />)}</ol> : <p>{t('friendsBoardNone')}</p>}
    </Band>
    <Band k={5} className="board"><h3>{t('worldBoard')}</h3>
      <p className="note">{t('worldHint')}</p>
      <label className="check"><input type="checkbox" checked={shown} disabled={busy} onChange={e => void flip(e.target.checked)} /><span><b>{t('worldOn')}</b></span></label>
      {shown && w.rank ? <p className="say">{t('worldRank')} <b>{w.rank}</b> {t('ofN')} {w.total}{w.homeRank && w.homeTotal && place ? <>; <b>{w.homeRank}</b> {t('ofN')} {w.homeTotal} {t('inPlace')} {place}</> : null}.</p>
        : w.would ? <p className="say">{t('worldWould')} <b>{w.would}</b> {t('ofN')} {w.total + (shown ? 0 : 1)}.</p>
        : <p>{t('worldNoPoints')}</p>}
      {w.top.length > 0 ? <ol className="ranks">{w.top.map(r => <Rank key={`t${r.rank}${r.name}`} r={r} />)}{w.near.length > 0 && <li className="gap" aria-hidden="true">···</li>}{w.near.map(r => <Rank key={`n${r.rank}${r.name}`} r={r} />)}</ol> : <p>{t('worldEmpty')}</p>}
    </Band>
  </>
}

function Rank({ r }: { r: Row }): ReactNode {
  const t = useT(), lang = useStore(s => s.lang)
  return <li className={r.me ? 'you' : ''}><i className="nrk">{r.rank}</i><Face color={r.color} photo={r.photo} size={40} /><span><b>{r.name}{r.me && <small> ({t('youT')})</small>}</b><small>{r.missions > 0 && `${r.missions} ${t(r.missions === 1 ? 'missionDone1' : 'missionsDone')}`}</small></span><em>{r.points.toLocaleString(lang)}</em></li>
}
