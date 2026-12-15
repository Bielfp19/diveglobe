import { useEffect, useMemo, useRef, useState } from 'react'
import { Search, Swords, X } from 'lucide-react'
import { country, placeLine, useStore, useT } from '../store'
import { commonName, faunaFor, type Species } from '../lib/data'
import { collect, keyOf, rarity } from '../lib/cards'
import { broken, fight, homePoints, TEAM, type Broken, type Fauna, type Pick, type Piece } from '../lib/duel'
import { rpc } from '../lib/cloud'
import { useSpecies } from './Species'
import { Face } from './Card'
import { Pal } from './Friends'
import { Hand } from './Gear'
import type { Site } from '../types'

export interface Duel { id: string; mine: boolean; rival: { id: string; name: string; color: string }; site: { id: string; name: string; lat: number; lon: number; cc: string }; fauna: Fauna; a: Pick[] | null; b: Pick[] | null; made: string; done: string | null }

/** Los combates de la cuenta. Se miran a menudo mientras haya uno esperando; si no, de vez en cuando. */
export async function pullDuels() { try { useStore.getState().set({ duels: await rpc<Duel[]>('duels_mine') }) } catch (e) { console.warn('duels', e) } }
export function useDuelWatch() {
  const acct = useStore(s => !!s.acct), busy = useStore(s => s.duels.some(d => !d.done) || !!s.duel)
  useEffect(() => {
    if (!acct) return; void pullDuels(); const h = setInterval(() => { if (document.visibilityState === 'visible') void pullDuels() }, busy ? 5000 : 30000)
    const wake = () => { if (document.visibilityState === 'visible') void pullDuels() }; document.addEventListener('visibilitychange', wake); return () => { clearInterval(h); document.removeEventListener('visibilitychange', wake) }
  }, [acct, busy])
}
/** Quién gana, visto desde aquí. */
export function outcome(d: Duel, find: (n: string) => Species) {
  if (!d.done || !d.a || !d.b) return null; const [a, b] = fight(d.a, d.b, d.fauna, find), me = d.mine ? a : b, them = d.mine ? b : a
  return { me, them, end: me.total > them.total ? 'win' as const : me.total < them.total ? 'lose' as const : 'draw' as const }
}
export const turn = (d: Duel) => !d.done && !d.mine

/** Un combate: elegir punto (quien reta), elegir equipo a ciegas, esperar y ver qué pasa. */
export function DuelBox() {
  const s = useStore(), t = useT(), { ready, find } = useSpecies(), ref = useRef<HTMLDialogElement>(null), want = s.duel!, d = s.duels.find(x => x.id === want.id)
  const rival = d?.rival ?? s.friends.find(f => f.id === want.rival), [site, setSite] = useState<Site | null>(null), [fauna, setFauna] = useState<Fauna | null>(null), [q, setQ] = useState('')
  const [team, setTeam] = useState<Species[]>([]), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [bad, setBad] = useState(false)
  useEffect(() => { ref.current?.showModal() }, [])
  const shut = () => ref.current?.close(), here = d?.fauna ?? fauna
  // los puntos propuestos: donde habéis buceado los dos, luego los tuyos y luego los suyos
  const spots = useMemo(() => {
    const theirs = s.friends.find(f => f.id === rival?.id)?.dives ?? [], n = (l: { siteId?: string }[], id: string) => l.filter(x => x.siteId === id).length
    const ids = [...new Set([...s.dives, ...theirs].flatMap(x => x.siteId && s.byId.has(x.siteId) ? [x.siteId] : []))]
    return ids.map(id => ({ x: s.byId.get(id)!, both: n(s.dives, id) > 0 && n(theirs, id) > 0, k: n(s.dives, id) + n(theirs, id) })).sort((a, b) => +b.both - +a.both || b.k - a.k).slice(0, 10)
  }, [rival?.id])
  const choose = (x: Site) => {
    setSite(x); setFauna(null); setBad(false); const ac = new AbortController()
    // lo que los dos habéis apuntado allí también vive allí, aunque iNaturalist no lo tenga: cuenta como lo más raro
    const logged = [...s.dives, ...s.friends.find(f => f.id === rival?.id)?.dives ?? []].filter(d => d.siteId === x.id).flatMap(d => d.species.map(n => find(n).sci))
    faunaFor(x, s.lang, ac.signal).then(f => { const l: Fauna = [...f.list].sort((a, b) => b.n - a.n).slice(0, 500).map(e => [e.sp.sci, e.n]), has = new Set(l.map(([n]) => keyOf({ sci: n } as Species))); for (const n of new Set(logged)) if (!has.has(keyOf({ sci: n } as Species))) l.push([n, 1]); if (l.length) setFauna(l); else setBad(true) }, () => setBad(true))
  }
  const mine = useMemo(() => ready ? [...collect(s.dives, find).values()].map(g => g.sp) : [], [ready, s.dives])
  const pics = useMemo(() => new Set(s.media.flatMap(m => m.seen ?? [])), [s.media]), worth = (sp: Species) => here ? homePoints(sp.sci, here) : 0
  const deck = useMemo(() => [...mine].sort((a, b) => worth(b) - worth(a) || rarity(b) - rarity(a) || a.sci.localeCompare(b.sci)), [mine, here])
  const why: Record<Broken, string> = { dup: t('duelDup'), legend: t('duelLegend'), epic: t('duelEpic'), group: t('duelGroup'), many: t('duelMany') }
  const flip = (sp: Species) => { setErr(''); if (team.some(x => keyOf(x) === keyOf(sp))) return setTeam(team.filter(x => keyOf(x) !== keyOf(sp))); const next = [...team, sp], no = broken(next); if (no) return setErr(why[no]); setTeam(next) }
  const send = async () => {
    setBusy(true); setErr(''); const picks: Pick[] = team.map(sp => ({ sci: sp.sci, ...(pics.has(sp.sci) && { photo: true }) }))
    try {
      const x = d ? await rpc<Duel>('duel_pick', { id: d.id, team: picks }) : await rpc<Duel>('duel_make', { rival: rival!.id, site: { id: site!.id, name: site!.name, lat: site!.lat, lon: site!.lon, cc: site!.cc }, fauna, team: picks })
      s.set({ duels: [x, ...useStore.getState().duels.filter(y => y.id !== x.id)], duel: { id: x.id } })
    } catch (e) { console.warn('duel', e); setErr(t('duelFail')) } setBusy(false)
  }
  const drop = async () => { if (!d) return; setBusy(true); await rpc('duel_drop', { id: d.id }).catch(() => {}); s.set({ duels: useStore.getState().duels.filter(y => y.id !== d.id) }); setBusy(false); shut() }
  const where = d?.site ?? site, name = (n: string) => { const x = find(n); return commonName(x, s.lang) ?? x.sci }, end = d && ready ? outcome(d, find) : null
  const step = !rival ? 'gone' : end ? 'end' : d ? (d.mine ? 'wait' : 'team') : !site ? 'site' : 'team'
  const hits = q.trim().length > 1 ? s.search(q, 6) : []

  const line = (p: Piece, mineSide: boolean) => { const sp = find(p.sci); return <li key={p.sci} className={p.eatenBy ? 'eaten' : ''}>{sp.photo ? <img src={sp.photo} alt="" /> : <i className="noimg" />}<span><b>{name(p.sci)}</b><small>{[p.here ? `+${p.here} ${t('duelHere')}` : t('duelAway'), p.photo && `+1 ${t('duelPhoto')}`, p.ate && `+2: ${t('duelEats')} ${name(p.ate)}`, p.eatenBy && `${t('duelEaten')} ${name(p.eatenBy)}`].filter(Boolean).join(' · ')}</small></span><em className={mineSide ? 'ours' : ''}>{p.pts}</em></li> }

  return <dialog ref={ref} className="modal slate duelbox" onClose={() => s.set({ duel: null })} aria-label={t('duelT')}>
    <button className="icon shut2" onClick={shut} aria-label={t('close')}><X /></button>
    <header className="vs2">{rival && <><Pal color={s.acct?.color ?? '#ffd426'} size={56} /><Swords aria-hidden="true" /><Pal color={rival.color} size={56} /></>}<div><h2>{t('duelT')}{where && <> · {where.name}</>}</h2>{rival && <p>{t('duelWith')} <b>{rival.name}</b>{where?.cc && <>, {country(where.cc, s.lang)}</>}</p>}</div></header>
    {step === 'gone' && <p className="msg">{t('duelGone')}</p>}
    {step === 'site' && <><h3>{t('duelWhere')}</h3><p className="note">{t('duelWhereHint')}</p>
      <div className="pills">{spots.map(({ x, both }) => <button key={x.id} onClick={() => choose(x)}>{x.name}{both && <small>{t('duelBoth')}</small>}</button>)}</div>
      <label className="find2"><Search aria-hidden="true" /><input className="field" value={q} onChange={e => setQ(e.target.value)} placeholder={t('duelSearch')} aria-label={t('duelSearch')} /></label>
      {hits.length > 0 && <div className="pills">{hits.map(x => <button key={x.id} onClick={() => choose(x)}>{x.name}<small>{placeLine(x, s.lang)}</small></button>)}</div>}</>}
    {step === 'team' && <>{!here ? <p className="msg" role="status">{bad ? t('duelNoFauna') : t('duelFauna')}</p> : <>
      <h3>{t('duelPick')} <small>{team.length}/{Math.min(TEAM, deck.length)}</small></h3><p className="note">{t('duelRules')}</p>
      {!d && <button className="link" onClick={() => { setSite(null); setFauna(null); setTeam([]) }}>{t('duelOther')}</button>}
      {d && <p className="say">{d.rival.name} {t('duelTurn')}</p>}
      {!deck.length ? <p className="msg">{t('duelFew')}</p> : <ul className="cards pickc">{deck.map(sp => { const on = team.some(x => keyOf(x) === keyOf(sp)), h = worth(sp); return <li key={keyOf(sp)}><button className="cbtn" aria-pressed={on} onClick={() => flip(sp)}><Face sp={sp} plain />{on && <Hand sign="ok" size={70} />}<span className={`away ${h ? 'home' : ''}`}>{h ? `+${h} ${t('duelHere')}` : t('duelAway')}{pics.has(sp.sci) ? ' · +1' : ''}</span></button></li> })}</ul>}
      {err && <p className="msg" role="alert">{err}</p>}
      <div className="row stick"><button className="btn primary" disabled={busy || !team.length || (team.length < Math.min(TEAM, deck.length))} onClick={() => void send()}><Swords />{t(d ? 'duelPlay' : 'duelSend')}</button>{d && <button className="btn" disabled={busy} onClick={() => void drop()}>{t('duelNo')}</button>}</div></>}</>}
    {step === 'wait' && d && <><p className="say big">{t('duelWait')} {d.rival.name}.</p><p className="note">{t('duelWaitHint')}</p><ul className="tally">{(d.a ?? []).map(p => <li key={p.sci}>{find(p.sci).photo ? <img src={find(p.sci).photo} alt="" /> : <i className="noimg" />}<span><b>{name(p.sci)}</b></span></li>)}</ul>
      <div className="row"><button className="btn" disabled={busy} onClick={() => void drop()}>{t('duelDrop')}</button></div></>}
    {step === 'end' && end && d && <><p className={`say big verdict ${end.end}`}>{end.end === 'win' ? t('duelWin') : end.end === 'lose' ? `${t('duelLose')} ${d.rival.name}` : t('duelDraw')} <b>{end.me.total}–{end.them.total}</b></p>
      <div className="sides"><section><h3>{t('you')} <b>{end.me.total}</b></h3><ul className="tally">{end.me.pieces.map(p => line(p, true))}</ul></section><section><h3>{d.rival.name} <b>{end.them.total}</b></h3><ul className="tally">{end.them.pieces.map(p => line(p, false))}</ul></section></div>
      <div className="row"><button className="btn primary" onClick={() => s.set({ duel: { rival: d.rival.id } })}><Swords />{t('duelAgain')}</button></div></>}
  </dialog>
}

/** Los combates en la página de amigos: los que te tocan, los que esperan y el marcador con cada uno. */
export function DuelList() {
  const s = useStore(), t = useT(), { ready, find } = useSpecies()
  if (!s.acct) return null
  const rows = s.duels.map(d => ({ d, end: ready ? outcome(d, find) : null })), score = new Map<string, { name: string; color: string; w: number; l: number; e: number }>()
  for (const { d, end } of rows) if (end) { const x = score.get(d.rival.id) ?? { name: d.rival.name, color: d.rival.color, w: 0, l: 0, e: 0 }; x[end.end === 'win' ? 'w' : end.end === 'lose' ? 'l' : 'e']++; score.set(d.rival.id, x) }
  const live = s.friends.filter(f => f.live)
  return <><h3>{t('duelList')}</h3>{!rows.length ? <p>{t(live.length ? 'duelNone' : 'duelNoFriends')}</p> : <ul className="duels">{rows.slice(0, 12).map(({ d, end }) => <li key={d.id}><button className={`go ${turn(d) ? 'turn' : ''}`} onClick={() => s.set({ duel: { id: d.id } })}><Pal color={d.rival.color} size={40} /><span><b>{d.site.name}</b><small>{d.rival.name} · {end ? `${t(end.end === 'win' ? 'duelWonShort' : end.end === 'lose' ? 'duelLostShort' : 'duelDraw')} ${end.me.total}–${end.them.total}` : turn(d) ? t('duelYours') : t('duelWaiting')}</small></span></button></li>)}</ul>}
    {score.size > 0 && <table className="score2"><thead><tr><th>{t('duelScore')}</th><td>{t('duelW')}</td><td>{t('duelL')}</td></tr></thead><tbody>{[...score.values()].sort((a, b) => b.w - b.l - (a.w - a.l)).map(x => <tr key={x.name}><th>{x.name}</th><td className={x.w > x.l ? 'win' : ''}>{x.w}</td><td>{x.l}</td></tr>)}</tbody></table>}</>
}
