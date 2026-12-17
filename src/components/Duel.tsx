import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Check, MapPin, Send, Shuffle, Sparkles, Swords, X } from 'lucide-react'
import { country, placeLine, useStore, useT } from '../store'
import { commonName, drawSite, faunaFor, richCells, type Species } from '../lib/data'
import { collect, keyOf, proof, rarity } from '../lib/cards'
import { autoTeam, broken, fight, homePoints, TEAM, type Broken, type Fauna, type Pick, type Piece } from '../lib/duel'
import { rpc } from '../lib/cloud'
import { useSpecies } from './Species'
import { Face } from './Card'
import { Face as ProfileFace } from './Friends'
import { Hand } from './Gear'
import { Band, Panel, useCalm } from './Panel'
import { GoogleButton } from './Account'
import type { Site } from '../types'

export interface Duel { id: string; mine: boolean; rival: { id: string; name: string; color: string; photo?: string }; site: { id: string; name: string; lat: number; lon: number; cc: string }; fauna: Fauna; a: Pick[] | null; b: Pick[] | null; made: string; done: string | null }

/** El combate que pide un enlace `?duel=…`: se guarda hasta tener la cuenta y la lista, aunque entre medio haya que entrar con Google. */
const WANT = 'duelWant', want = () => { try { return sessionStorage.getItem(WANT) } catch { return null } }, unwant = () => { try { sessionStorage.removeItem(WANT) } catch { /* modo privado */ } }
let pulled = false
/** Los combates de la cuenta. Se miran a menudo mientras haya uno esperando; si no, de vez en cuando. */
export async function pullDuels() {
  try {
    const duels = await rpc<Duel[]>('duels_mine'), st = useStore.getState(); pulled = true; st.set({ duels })
    const w = want(); if (w) { unwant(); st.set(duels.some(d => d.id === w) ? { duel: { id: w } } : { panel: 'duels', site: null }) }
  } catch (e) { console.warn('duels', e) }
}
export function useDuelWatch() {
  const acct = useStore(s => !!s.acct), busy = useStore(s => s.duels.some(d => !d.done) || !!s.duel)
  useEffect(() => {
    if (!acct) return; void pullDuels(); const h = setInterval(() => { if (document.visibilityState === 'visible') void pullDuels() }, busy ? 5000 : 30000)
    const wake = () => { if (document.visibilityState === 'visible') void pullDuels() }; document.addEventListener('visibilitychange', wake); return () => { clearInterval(h); document.removeEventListener('visibilitychange', wake) }
  }, [acct, busy])
}
/** Abre el combate de un enlace `?duel=<id>` y lo quita de la dirección. Sin cuenta, la pantalla de combates explica que hay que entrar. */
export function useDuelLink() {
  const ready = useStore(s => s.status === 'ready')
  useEffect(() => {
    if (!ready) return; const p = new URLSearchParams(location.search), id = p.get('duel'); if (!id) return
    p.delete('duel'); const q = p.toString(); history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + location.hash); if (!/^[\w-]{8,64}$/.test(id)) return
    try { sessionStorage.setItem(WANT, id) } catch { /* modo privado */ } const st = useStore.getState(); if (st.acct) void pullDuels(); else st.open('duels')
  }, [ready])
}
/** Quién gana, visto desde aquí. */
export function outcome(d: Duel, find: (n: string) => Species) {
  if (!d.done || !d.a || !d.b) return null; const [a, b] = fight(d.a, d.b, d.fauna, find), me = d.mine ? a : b, them = d.mine ? b : a
  return { me, them, end: me.total > them.total ? 'win' as const : me.total < them.total ? 'lose' as const : 'draw' as const }
}
export const turn = (d: Duel) => !d.done && !d.mine
/** Un resultado de esta semana que aún no has mirado. */
const fresh = (d: Duel, seen: string[]) => !!d.done && !seen.includes(d.id + ':r') && Date.now() - Date.parse(d.done) < 7 * 864e5
/** Lo ya visto se apunta en este aparato: `<id>:t` el aviso de un reto, `<id>:r` un resultado. */
export function seeDuel(k: string) { const st = useStore.getState(); if (st.duelSeen.includes(k)) return; const duelSeen = [...st.duelSeen, k].slice(-300); st.set({ duelSeen }); try { localStorage.setItem('duelSeen', JSON.stringify(duelSeen)) } catch { /* modo privado */ } }
/** El globo del botón «Combat»: retos que te tocan y resultados nuevos. */
export const useDuelBadge = () => useStore(s => s.duels.filter(d => turn(d) || fresh(d, s.duelSeen)).length)

const How = () => { const t = useT(); return <ol className="how3"><li>{t('duelHow1')}</li><li>{t('duelHow2')}</li><li>{t('duelHow3')}</li></ol> }

/** Un combate: amigo, punto y equipo (quien reta); equipo a ciegas (quien recibe); esperar y ver qué pasa. */
export function DuelBox() {
  const s = useStore(), t = useT(), { ready, find } = useSpecies(), ref = useRef<HTMLDialogElement>(null), ask = s.duel!, d = s.duels.find(x => x.id === ask.id)
  const [rid, setRid] = useState(ask.rival), rival = d?.rival ?? s.friends.find(f => f.id === rid && f.live), live = s.friends.filter(f => f.live)
  const [site, setSite] = useState<Site | null>(null), [fauna, setFauna] = useState<Fauna | null>(null), [go, setGo] = useState(false), [tries, setTries] = useState(0)
  const [team, setTeam] = useState<Species[]>([]), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [bad, setBad] = useState(false), [note, setNote] = useState('')
  useEffect(() => { ref.current?.showModal() }, [])
  // al cambiar de punto deprisa, la respuesta de uno anterior no debe colarse en el nuevo
  const now = useRef('')
  const shut = () => ref.current?.close(), here = d?.fauna ?? fauna
  const choose = (x: Site) => {
    setSite(x); setFauna(null); setBad(false); setTeam([]); now.current = x.id; const ac = new AbortController()
    // lo que los dos habéis apuntado allí también vive allí, aunque iNaturalist no lo tenga: cuenta como lo más raro
    const logged = [...s.dives, ...s.friends.find(f => f.id === rival?.id)?.dives ?? []].filter(d => d.siteId === x.id).flatMap(d => d.species.map(n => find(n).sci))
    faunaFor(x, s.lang, ac.signal).then(f => { if (now.current !== x.id) return; if (f.list.length < 15) return setBad(true); const l: Fauna = [...f.list].sort((a, b) => b.n - a.n).slice(0, 500).map(e => [e.sp.sci, e.n]), has = new Set(l.map(([n]) => keyOf({ sci: n } as Species))); for (const n of new Set(logged)) if (!has.has(keyOf({ sci: n } as Species))) l.push([n, 1]); if (l.length) setFauna(l); else setBad(true) }, () => { if (now.current === x.id) setBad(true) })
  }
  // el punto sale al azar, entre los de mar con vida de sobra: el combate es también una manera de descubrir sitios
  const draw = () => { setBad(false); setTries(n => n + 1); void richCells().then(r => { const x = drawSite(s.sites, r, 40, Math.random, site?.id); if (x) choose(x); else setBad(true) }, () => setBad(true)) }
  useEffect(() => { if (rival && !d && !site) draw() }, [rival?.id])
  // un punto sin bastante vida conocida se cambia solo, unas cuantas veces
  useEffect(() => { if (bad && !d && site && tries < 5) draw() }, [bad])
  // solo combaten los cromos verificados: los que salen en una foto o un vídeo tuyo
  const mine = useMemo(() => ready ? [...collect(s.dives, find, proof(s.media, find, s)).values()].filter(g => g.ok).map(g => g.sp) : [], [ready, s.dives, s.media, s.lent])
  // no se dice qué vive allí: cuenta lo que sepas del sitio. Los cromos, de más raro a menos
  const none = () => 0, deck = useMemo(() => [...mine].sort((a, b) => rarity(b) - rarity(a) || a.sci.localeCompare(b.sci)), [mine])
  // cuántos caben como mucho: con pocos cromos, o todos del mismo grupo, pueden ser menos de 5
  const most = useMemo(() => Math.min(TEAM, autoTeam(deck, none).length), [deck])
  const why: Record<Broken, string> = { dup: t('duelDup'), legend: t('duelLegend'), epic: t('duelEpic'), group: t('duelGroup'), many: t('duelMany') }
  const flip = (sp: Species) => { setErr(''); if (team.some(x => keyOf(x) === keyOf(sp))) return setTeam(team.filter(x => keyOf(x) !== keyOf(sp))); const next = [...team, sp], no = broken(next); if (no) return setErr(why[no]); setTeam(next) }
  const send = async () => {
    setBusy(true); setErr(''); const picks: Pick[] = team.map(sp => ({ sci: sp.sci }))
    try {
      const x = d ? await rpc<Duel>('duel_pick', { id: d.id, team: picks }) : await rpc<Duel>('duel_make', { rival: rival!.id, site: { id: site!.id, name: site!.name, lat: site!.lat, lon: site!.lon, cc: site!.cc }, fauna, team: picks })
      s.set({ duels: [x, ...useStore.getState().duels.filter(y => y.id !== x.id)], duel: { id: x.id } })
    } catch (e) { console.warn('duel', e); setErr(t('duelFail')) } setBusy(false)
  }
  const drop = async () => { if (!d) return; setBusy(true); await rpc('duel_drop', { id: d.id }).catch(() => {}); s.set({ duels: useStore.getState().duels.filter(y => y.id !== d.id) }); setBusy(false); shut() }
  /** Un enlace que abre este combate: por WhatsApp o por mensaje en el móvil, copiado en el ordenador. */
  const tell = async () => {
    if (!d) return; const u = new URL(location.pathname, location.origin); u.searchParams.set('duel', d.id); const text = `${s.acct?.name ?? ''} ${t('duelShare')} ${d.site.name}`.trim(); setNote('')
    if (navigator.share && matchMedia('(pointer: coarse)').matches) try { await navigator.share({ title: 'DiveGlobe', text, url: u.href }); return } catch (e) { if ((e as Error).name === 'AbortError') return }
    await navigator.clipboard.writeText(`${text}: ${u.href}`).then(() => setNote(t('copied')), () => setNote(u.href))
  }
  const where = d?.site ?? site, name = (n: string) => { const x = find(n); return commonName(x, s.lang) ?? x.sci }, end = d && ready ? outcome(d, find) : null
  const step = ask.id && !d ? (pulled ? 'gone' : 'load') : d?.done ? (end ? 'end' : 'load') : d ? (d.mine ? 'wait' : 'team') : !rival ? 'friend' : !go ? 'site' : 'team'
  const spot = s.byId.get(d?.site.id ?? site?.id ?? ''), discover = () => { if (!spot) return; shut(); s.select(spot) }
  // el reto ya visto, y el resultado en cuanto se ve aquí
  useEffect(() => { if (!d) return; if (turn(d)) seeDuel(d.id + ':t'); if (step === 'end') seeDuel(d.id + ':r') }, [d?.id, step])
  const at = step === 'friend' ? 0 : step === 'site' ? 1 : 2, back = (i: number) => { setErr(''); setTeam([]); if (i < 2) setGo(false); if (i < 1) { setSite(null); setFauna(null); setTries(0); setRid(undefined) } }

  const line = (p: Piece, mineSide: boolean) => { const sp = find(p.sci); return <li key={p.sci} className={p.eatenBy ? 'eaten' : ''}>{sp.photo ? <img src={sp.photo} alt="" /> : <i className="noimg" />}<span><b>{name(p.sci)}</b><small>{[p.here ? `+${p.here} ${t('duelHere')}` : t('duelAway'), p.photo && `+1 ${t('duelPhoto')}`, p.ate && `+2: ${t('duelEats')} ${name(p.ate)}`, p.eatenBy && `${t('duelEaten')} ${name(p.eatenBy)}`].filter(Boolean).join(' · ')}</small></span><em className={mineSide ? 'ours' : ''}>{p.pts}</em></li> }

  return <dialog ref={ref} className="modal slate duelbox" onClose={() => s.set({ duel: null })} aria-label={t('duelT')}>
    <button className="icon shut2" onClick={shut} aria-label={t('close')}><X /></button>
    <header className="vs2"><ProfileFace color={s.acct?.color ?? '#ffd426'} photo={s.acct?.photo} size={56} /><Swords aria-hidden="true" />{rival ? <ProfileFace color={rival.color} photo={rival.photo} size={56} /> : <i className="who" aria-hidden="true">?</i>}<div><h2>{t('duelT')}{where && <> · {where.name}</>}</h2>{rival && <p>{t('duelWith')} <b>{rival.name}</b>{where?.cc && <>, {country(where.cc, s.lang)}</>}</p>}</div></header>
    {!d && step !== 'load' && step !== 'gone' && <ol className="steps3">{(['duelStep1', 'duelStep2', 'duelStep3'] as const).map((k, i) => <li key={k} className={i < at ? 'done' : ''} aria-current={i === at ? 'step' : undefined}><button disabled={i >= at} onClick={() => back(i)}>{i < at ? <Check /> : <b>{i + 1}</b>}{t(k)}</button></li>)}</ol>}
    {step === 'load' && <p className="msg" role="status">{t('loading')}</p>}
    {step === 'gone' && <p className="msg">{t('duelGone')}</p>}
    {step === 'friend' && <><h3>{t('duelWho')}</h3>{live.length ? <ul className="duels">{live.map(f => <li key={f.id}><button className="go" onClick={() => setRid(f.id)}><ProfileFace color={f.color} photo={f.photo} size={44} /><span><b>{f.name}</b><small>{f.dives.length} {t(f.dives.length === 1 ? 'dive1' : 'dives')}</small></span><Swords /></button></li>)}</ul>
      : <><p>{t('duelNoFriends')}</p><button className="btn primary" onClick={() => { shut(); s.open('friends') }}><Send />{t('duelInvite')}</button></>}</>}
    {step === 'site' && <><h3>{t('duelWhere')}</h3>
      {!site || (!here && !bad) ? <p className="msg" role="status">{t('duelDrawing')}</p> : bad ? <p className="msg">{t('duelNoFauna')}</p>
        : <div className="drawsite"><MapPin aria-hidden="true" /><p><b>{site.name}</b><small>{placeLine(site, s.lang)}</small></p></div>}
      <p className="note">{t('duelWhereHint')}</p>
      <div className="row"><button className="btn primary" disabled={!here} onClick={() => setGo(true)}><Swords />{t('duelStart')}</button><button className="btn" onClick={() => { setTries(0); draw() }}><Shuffle />{t('duelReroll')}</button></div></>}
    {step === 'team' && <>{!here ? <p className="msg" role="status">{bad ? t('duelNoFauna') : t('duelFauna')}</p> : <>
      {d && <p className="say">{d.rival.name} {t('duelTurn')}</p>}
      <div className="pickhead"><h3>{t('duelPick')} <small>{team.length}/{most}</small></h3>{deck.length > 0 && <button className="btn auto" onClick={() => { setErr(''); setTeam(autoTeam(deck, none)) }}><Sparkles />{t('duelAuto')}</button>}</div>
      <p className="note">{t('duelRules')}</p>
      {!deck.length ? <p className="msg">{t('duelFew')}</p> : <ul className="cards pickc">{deck.map(sp => { const on = team.some(x => keyOf(x) === keyOf(sp)); return <li key={keyOf(sp)}><button className="cbtn" aria-pressed={on} onClick={() => flip(sp)}><Face sp={sp} plain />{on && <Hand sign="ok" size={70} />}</button></li> })}</ul>}
      {err && <p className="msg" role="alert">{err}</p>}
      <div className="row stick"><button className="btn primary" disabled={busy || !team.length || team.length < most} onClick={() => void send()}><Swords />{t(d ? 'duelPlay' : 'duelSend')}</button>{d && <button className="btn" disabled={busy} onClick={() => void drop()}>{t('duelNo')}</button>}</div></>}</>}
    {step === 'wait' && d && <><p className="say big">{t('duelWait')} {d.rival.name}.</p><p className="note">{t('duelTellHint')}</p>
      <div className="row"><button className="btn primary" onClick={() => void tell()}><Send />{t('duelTell')} {d.rival.name}</button></div>{note && <p className="msg" role="status">{note}</p>}
      <p className="note">{t('duelWaitHint')}</p><ul className="tally">{(d.a ?? []).map(p => <li key={p.sci}>{find(p.sci).photo ? <img src={find(p.sci).photo} alt="" /> : <i className="noimg" />}<span><b>{name(p.sci)}</b></span></li>)}</ul>
      <div className="row"><button className="btn" disabled={busy} onClick={() => void drop()}>{t('duelDrop')}</button></div></>}
    {step === 'end' && end && d && <><p className={`say big verdict ${end.end}`}>{end.end === 'win' ? t('duelWin') : end.end === 'lose' ? `${t('duelLose')} ${d.rival.name}` : t('duelDraw')} <b>{end.me.total}–{end.them.total}</b></p>
      <div className="sides"><section><h3>{t('you')} <b>{end.me.total}</b></h3><ul className="tally">{end.me.pieces.map(p => line(p, true))}</ul></section><section><h3>{d.rival.name} <b>{end.them.total}</b></h3><ul className="tally">{end.them.pieces.map(p => line(p, false))}</ul></section></div>
      <div className="row"><button className="btn primary" onClick={() => s.set({ duel: { rival: d.rival.id } })}><Swords />{t('duelAgain')}</button>{spot && <button className="btn" onClick={discover}><MapPin />{t('duelDiscover')} {spot.name}</button>}</div></>}
  </dialog>
}

/** Al abrir la web: «L’Ana et repta a Ras Mohammed», o el resultado de un reto tuyo. Uno cada vez. */
export function DuelNews() {
  const s = useStore(), t = useT(), { ready, find } = useSpecies(), ref = useRef<HTMLDialogElement>(null)
  const d = s.duels.find(x => turn(x) && !s.duelSeen.includes(x.id + ':t')) ?? (ready ? s.duels.find(x => fresh(x, s.duelSeen)) : undefined), end = d && ready ? outcome(d, find) : null
  const busy = !!s.duel || !!s.guide || !!s.errand || s.invite !== null || s.status !== 'ready' || !!s.card || s.fresh.length > 0
  const calm = useCalm()
  useEffect(() => { if (d && !busy && !ref.current?.open && !document.querySelector('dialog[open]')) ref.current?.showModal() }, [d?.id, busy, calm])
  if (!d) return null
  const dare = turn(d), k = d.id + (dare ? ':t' : ':r'), go = () => { seeDuel(k); ref.current?.close(); s.set({ duel: { id: d.id } }) }
  return <dialog ref={ref} className="hello duelnews" style={{ '--pal': d.rival.color } as CSSProperties} onClose={() => seeDuel(k)} aria-labelledby="dn">
    <div className="duo" aria-hidden="true"><ProfileFace color={s.acct?.color ?? '#ffd426'} photo={s.acct?.photo} size={104} /><Swords className="x" /><ProfileFace color={d.rival.color} photo={d.rival.photo} size={104} /></div>
    {dare ? <><h2 id="dn">{d.rival.name}</h2><p className="say big">{t('duelAt')} {d.site.name}</p></>
      : <><h2 id="dn">{end ? `${t(end.end === 'win' ? 'duelNewsWin' : end.end === 'lose' ? 'duelNewsLose' : 'duelDraw')} ${end.me.total}–${end.them.total}` : t('duelT')}</h2><p className="say big">{t('duelWith')} {d.rival.name}, {d.site.name}</p></>}
    <div className="row"><button className="btn primary" autoFocus onClick={go}><Swords />{t(dare ? 'duelPlay' : 'duelSee')}</button><button className="btn" onClick={() => ref.current?.close()}>{t('later')}</button></div>
  </dialog>
}

/** La pantalla «Combat» de la barra de arriba: los retos que te tocan, retar a un amigo y lo que ya ha pasado. */
export function DuelsPanel() {
  const s = useStore(), t = useT(), [how, setHow] = useState(() => { try { return !localStorage.getItem('duelHow') } catch { return true } })
  const gotIt = () => { setHow(false); try { localStorage.setItem('duelHow', '1') } catch { /* modo privado */ } }
  const dares = s.duels.filter(turn), live = s.friends.filter(f => f.live), other = s.duels.some(d => !turn(d))
  return <Panel title={t('duelList')} className="duels-p">
    {how && <Band k={1}><h3>{t('duelHow')}</h3><How /><button className="btn" onClick={gotIt}><Check />{t('duelGotIt')}</button></Band>}
    {!s.acct ? <Band k={2}><p className="say">{t('duelNeedAcct')}</p><GoogleButton /></Band> : <>
      {dares.length > 0 && <Band k={2} className="dares"><h3>{t('duelChallenged')} <small>{dares.length}</small></h3><ul className="duels">{dares.map(d => <li key={d.id} className="dare"><ProfileFace color={d.rival.color} photo={d.rival.photo} size={56} /><span><b>{d.rival.name}</b> {t('duelAt')} <b>{d.site.name}</b></span><button className="btn primary" onClick={() => s.set({ duel: { id: d.id } })}><Swords />{t('duelPlay')}</button></li>)}</ul></Band>}
      <Band k={3} className="dare-new"><h3>{t('duelPickFriend')}</h3>{live.length ? <ul className="duels">{live.map(f => <li key={f.id}><button className="go" onClick={() => s.set({ duel: { rival: f.id } })}><ProfileFace color={f.color} photo={f.photo} size={44} /><span><b>{f.name}</b><small>{f.dives.length} {t(f.dives.length === 1 ? 'dive1' : 'dives')}</small></span><Swords /></button></li>)}</ul>
        : <><p>{t('duelNoFriends')}</p><button className="btn primary" onClick={() => s.open('friends')}><Send />{t('duelInvite')}</button></>}</Band>
      {other && <Band k={4}><DuelList /></Band>}</>}
    {!how && <Band k="mine"><details className="how"><summary>{t('duelHow')}</summary><How /></details></Band>}
  </Panel>
}

/** Los que esperan y los resultados, con el marcador con cada amigo. Los que te tocan van aparte, arriba. */
export function DuelList() {
  const s = useStore(), t = useT(), { ready, find } = useSpecies()
  const rows = s.duels.filter(d => !turn(d)).map(d => ({ d, end: ready ? outcome(d, find) : null })), score = new Map<string, { name: string; color: string; w: number; l: number; e: number }>()
  for (const { d, end } of rows) if (end) { const x = score.get(d.rival.id) ?? { name: d.rival.name, color: d.rival.color, w: 0, l: 0, e: 0 }; x[end.end === 'win' ? 'w' : end.end === 'lose' ? 'l' : 'e']++; score.set(d.rival.id, x) }
  return <><h3>{t('duelResults')}</h3><ul className="duels">{rows.slice(0, 12).map(({ d, end }) => <li key={d.id}><button className={`go ${fresh(d, s.duelSeen) ? 'new' : ''}`} onClick={() => s.set({ duel: { id: d.id } })}><ProfileFace color={d.rival.color} photo={d.rival.photo} size={40} /><span><b>{d.site.name}</b><small>{d.rival.name} · {end ? `${t(end.end === 'win' ? 'duelWonShort' : end.end === 'lose' ? 'duelLostShort' : 'duelDraw')} ${end.me.total}–${end.them.total}` : t('duelWaiting')}</small></span></button></li>)}</ul>
    {score.size > 0 && <table className="score2"><thead><tr><th>{t('duelScore')}</th><td>{t('duelW')}</td><td>{t('duelL')}</td></tr></thead><tbody>{[...score.values()].sort((a, b) => b.w - b.l - (a.w - a.l)).map(x => <tr key={x.name}><th>{x.name}</th><td className={x.w > x.l ? 'win' : ''}>{x.w}</td><td>{x.l}</td></tr>)}</tbody></table>}</>
}
