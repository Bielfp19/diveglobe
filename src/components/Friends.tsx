import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { useDuelBadge } from './Duel'
import { Check, ChevronRight, FolderOpen, Gift as GiftIcon, RefreshCw, Search, Send, Swords, UserPlus } from 'lucide-react'
import { answerAsk, askFriend, findPeople, unask, type Person } from '../lib/pals'
import { inviteLink } from '../account'
import { country, useStore, useT } from '../store'
import { byRarity, keyOf, RARE, rarity, type Got } from '../lib/cards'
import { findSpecies, speciesIndex } from '../lib/data'
import { COLORS, compare, decodeDiary, encodeDiary, inviteUrl, LINK_MAX, type Friend, type Spot } from '../lib/friends'
import { heart } from '../lib/geo'
import { Band, Panel } from './Panel'
import { LogNav } from './Album'
import { CardButton, useCards, useMine } from './Card'
import { Hand } from './Gear'
import { Reef, useReef } from './MyReef'

/** Cabeza de buceador con la máscara del color de cada amigo. */
export const Pal = ({ color, size = 58 }: { color: string; size?: number }) => <svg className="pal" viewBox="0 0 64 64" style={{ width: size, height: size }} aria-hidden="true" strokeLinejoin="round" strokeLinecap="round">
  <path d="M50 44V14C50 6 58 6 58 12" stroke="#0b1a20" strokeWidth="11" fill="none" /><path d="M50 44V14C50 6 58 6 58 12" stroke={color} strokeWidth="5" fill="none" />
  <path d="M10 34C10 12 46 12 46 34C46 54 38 60 28 60S10 54 10 34Z" fill="#0b1a20" stroke="#0b1a20" strokeWidth="5" /><path d="M16 42C18 56 38 56 40 42Z" fill="#f3c6a0" />
  <path d="M11 24H45C49 24 49 40 44 42H34C32 36 24 36 22 42H12C7 40 7 24 11 24Z" fill={color} stroke="#0b1a20" strokeWidth="4" /><path d="M15 28H41C43 28 43 36 41 38H36C33 31 23 31 20 38H15C13 36 13 28 15 28Z" fill="#8fe3d9" /><path d="M18 31l6-1" stroke="#fff" strokeWidth="3" /></svg>

export function Face({ color, photo, size = 58 }: { color: string; photo?: string; size?: number }) {
  return photo ? <img className="face" src={photo} alt="" width={size} height={size} style={{ width: size, height: size }} /> : <Pal color={color} size={size} />
}

async function share(name: string, code: string, text: string): Promise<'shared' | 'copied' | 'file' | 'closed'> {
  if (code.length <= LINK_MAX) {
    const url = inviteUrl(code); if (navigator.share && matchMedia('(pointer: coarse)').matches) try { await navigator.share({ title: 'DiveGlobe', text, url }); return 'shared' } catch (e) { if ((e as Error).name === 'AbortError') return 'closed' }
    try { await navigator.clipboard.writeText(url); return 'copied' } catch { /* sin permiso: va a un archivo */ }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'diveglobe-amic', code })], { type: 'application/json' })); a.download = `diveglobe-${name.normalize('NFKD').replace(/[^\w]+/g, '') || 'amic'}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return 'file'
}

/** Pide el nombre una sola vez y manda el diario. */
export function Invite({ label }: { label: 'invite' | 'sendAgain' }) {
  const s = useStore(), t = useT(), [ask, setAsk] = useState(false), [done, setDone] = useState<string | null>(null), [name, setName] = useState(s.me?.name ?? '')
  const send = async (n: string) => {
    const me = s.me?.name === n ? s.me : await s.setMe(n); await speciesIndex().catch(() => {}); setAsk(false)
    const r = await share(n, encodeDiary(me, useStore.getState().dives, s.byId, findSpecies), t('inviteText')); setDone(r === 'copied' ? t('copied') : r === 'file' ? t('inviteFile') : null)
  }
  const go = (e: FormEvent) => { e.preventDefault(); const n = name.trim(); if (n) void send(n) }
  return <>{ask ? <form className="review" onSubmit={go}><label><span>{t('yourName')}</span><input className="field" value={name} onChange={e => setName(e.target.value)} required maxLength={40} autoFocus autoComplete="given-name" /></label><button className="btn primary"><Send />{t(label)}</button></form>
    : <button className="btn primary" onClick={() => s.me ? void send(s.me.name) : setAsk(true)}><Send />{t(label)}</button>}
    {done && <p className="msg" role="status">{done}</p>}</>
}

/** Con cuenta: un enlace corto que sirve para varias personas, y los diarios se ponen al día solos. */
function InviteLive() {
  const t = useT(), [at, setAt] = useState<'' | 'busy' | 'copied' | 'bad' | 'new'>(''), [url, setUrl] = useState('')
  const go = async (renew: boolean) => {
    setAt('busy'); try { const u = await inviteLink(renew); setUrl(u); if (renew) return setAt('new'); if (navigator.share && matchMedia('(pointer: coarse)').matches) try { await navigator.share({ title: 'DiveGlobe', text: t('inviteLive'), url: u }); return setAt('') } catch (e) { if ((e as Error).name === 'AbortError') return setAt('') }
      await navigator.clipboard.writeText(u).then(() => setAt('copied'), () => setAt('')) } catch { setAt('bad') }
  }
  return <><button className="btn primary" disabled={at === 'busy'} onClick={() => void go(false)}><Send />{t('invite')}</button>
    {url && <input className="field" readOnly value={url} onFocus={e => e.target.select()} aria-label={t('invite')} />}{(at === 'copied' || at === 'bad' || at === 'new') && <p className="msg" role="status">{t(at === 'copied' ? 'copied' : at === 'new' ? 'inviteNew' : 'netFail')}</p>}
    <p>{t('inviteLiveP')}</p>{url && <button className="link" onClick={() => void go(true)}><RefreshCw />{t('inviteRenew')}</button>}</>
}

/** Una persona del buscador o de una solicitud, con lo que se puede hacer según cómo estéis. */
function PersonRow({ p, onDone }: { p: Person; onDone: () => void }) {
  const s = useStore(), t = useT(), [busy, setBusy] = useState(false), [bad, setBad] = useState(''), n = (k: number, one: Parameters<typeof t>[0], many: Parameters<typeof t>[0]) => `${k} ${t(k === 1 ? one : many)}`
  const run = async (f: () => Promise<unknown>) => { setBusy(true); setBad(''); try { await f(); onDone() } catch (e) { setBad(/too-many/.test(String((e as Error).message)) ? t('askTooMany') : t('netFail')) } finally { setBusy(false) } }
  const open = () => s.set({ friendId: p.id, panel: 'friend', site: null })
  return <li className="person"><Face color={p.color} photo={p.photo} size={54} /><span className="who"><b>{p.name}</b><small>{[n(p.dives, 'dive1', 'dives'), p.common > 0 && n(p.common, 'commonOne', 'commonN')].filter(Boolean).join(' · ')}</small></span>
    <span className="act">{p.state === 'friend' ? <button className="btn" onClick={open}>{t('seeFriend')}</button>
      : p.state === 'got' ? <><button className="btn primary" disabled={busy} onClick={() => void run(() => answerAsk(p.id, true))}><Check />{t('askYes')}</button><button className="btn" disabled={busy} onClick={() => void run(() => answerAsk(p.id, false))}>{t('askNo')}</button></>
      : p.state === 'sent' ? <><i className="rec">{t('askWait')}</i><button className="link" disabled={busy} onClick={() => void run(() => unask(p.id))}>{t('askUndo')}</button></>
      : <button className="btn primary" disabled={busy} onClick={() => void run(() => askFriend(p.id))}><UserPlus />{t('askAdd')}</button>}</span>
    {bad && <p className="msg" role="alert">{bad}</p>}</li>
}

/** Te quieren de amigo: aceptar o «ahora no» (el otro no se entera). */
function AsksBand() {
  const t = useT(), got = useStore(s => s.asks.got)
  if (!got.length) return null
  return <Band k="mine" className="asks"><h3>{t(got.length === 1 ? 'asksOne' : 'asksN')} <small>{got.length}</small></h3><ul className="people">{got.map(p => <PersonRow key={p.id} p={{ ...p, state: 'got' }} onDone={() => {}} />)}</ul><p className="note">{t('asksNote')}</p></Band>
}

/** Buscar por el nombre y pedir amistad. Lo pendiente se ve debajo, y el enlace queda para quien no salga. */
function FindBand() {
  const t = useT(), sent = useStore(s => s.asks.sent), [q, setQ] = useState(''), [found, setFound] = useState<Person[] | null>(null), [bad, setBad] = useState<'' | 'netFail' | 'findTooMany'>(''), [tick, setTick] = useState(0), k = q.trim()
  useEffect(() => {
    if (k.length < 3) { setFound(null); return } let ok = true; setBad('')
    const h = setTimeout(() => findPeople(k).then(r => ok && setFound(r), e => ok && setBad(/too-many/.test(String((e as Error)?.message)) ? 'findTooMany' : 'netFail')), 350); return () => { ok = false; clearTimeout(h) }
  }, [k, tick])
  return <Band k={2} className="find"><h3>{t('findT')}</h3>
    <label className="seek"><Search aria-hidden="true" /><input className="field" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={t('findAsk')} aria-label={t('findAsk')} autoComplete="off" maxLength={80} /></label>
    {bad ? <p className="msg" role="alert">{t(bad)}</p> : found && (found.length ? <ul className="people">{found.map(p => <PersonRow key={p.id} p={p} onDone={() => setTick(x => x + 1)} />)}</ul> : <p role="status">{t('findNone')}</p>)}
    {!found && <p className="note">{t('findNote')}</p>}
    {sent.length > 0 && <><h4>{t('askSentT')}</h4><ul className="people">{sent.map(p => <PersonRow key={p.id} p={{ ...p, state: 'sent' }} onDone={() => setTick(x => x + 1)} />)}</ul></>}
  </Band>
}

export function FriendsPanel() {
  const s = useStore(), t = useT(), [bad, setBad] = useState(false), news = useDuelBadge()
  const read = async (f?: File) => { if (!f) return; setBad(false); try { const j = JSON.parse(await f.text()); if (j?.app !== 'diveglobe-amic' || typeof j.code !== 'string') throw 0; s.set({ invite: j.code }) } catch { setBad(true) } }
  return <Panel title={t('friends')} className="friends" sub={<LogNav at="friends" />}>
    {s.acct && <AsksBand />}
    {s.friends.length > 0 ? <Band k={1}><ul className="pals">{s.friends.map(f => <li key={f.id}><button className="go" onClick={() => s.set({ friendId: f.id, panel: 'friend', site: null })}><Face color={f.color} photo={f.photo} /><span><b>{f.name}</b><small>{f.dives.length} {t(f.dives.length === 1 ? 'dive1' : 'dives')}</small></span><ChevronRight strokeWidth={3} /></button>
      <label className="check"><input type="checkbox" checked={f.shown} onChange={e => void s.saveFriend({ ...f, shown: e.target.checked })} /><span>{t('onGlobe')}</span></label></li>)}</ul></Band>
      : <Band k={1}><div className="duo" aria-hidden="true"><Pal color={COLORS[0]} size={104} /><Hand sign="ok" size={84} /><Pal color="#ffd426" size={104} /></div><p className="say big">{t(s.acct ? 'friendsNoneC' : 'friendsNone')}</p></Band>}
    {s.acct && <FindBand />}
    {s.net !== 'off' && <Band k={2} className="duels-b"><button className="btn primary" onClick={() => s.open('duels')}><Swords />{t('duelList')}{news > 0 && <i className="ping">{news}</i>}</button></Band>}
    <Band k="mine">{s.acct ? <><h3>{t('notFound')}</h3><InviteLive /></> : <><Invite label="invite" /><p>{t('inviteHint')} {t('inviteFresh')}</p></>}</Band>
    {s.net !== 'off' && <Band k={2}><h3>{t('giftMake')}</h3><p>{t('giftP')}</p><button className="btn" onClick={() => s.open('gift')}><GiftIcon />{t('giftGo')}</button></Band>}
    <Band k={3}><label className="btn"><FolderOpen />{t('openFile')}<input className="sr" type="file" accept=".json,application/json" onChange={e => { void read(e.target.files?.[0]); e.target.value = '' }} /></label>{bad && <p className="msg" role="alert">{t('inBad')}</p>}</Band>
  </Panel>
}

export function FriendPanel({ friend: f }: { friend: Friend }) {
  const s = useStore(), t = useT(), mine = useMine(), theirs = useCards(f.dives) as Map<string, Got>, [sure, setSure] = useState(false), [more, setMore] = useState<Record<string, number>>({})
  const c = useMemo(() => compare(s.dives, f.dives, s.byId), [s.dives, f.dives, s.byId]), day = (d: string) => new Date(d + 'T12:00').toLocaleDateString(s.lang, { day: 'numeric', month: 'short', year: 'numeric' })
  const sort = (m: Map<string, Got>, ok: (k: string) => boolean) => [...m].filter(([k]) => ok(k)).map(([, g]) => g).sort((a, b) => byRarity(a.sp, b.sp)), lack = useMemo(() => sort(theirs, k => !mine.has(k)), [mine, theirs]), extra = useMemo(() => sort(mine, k => !theirs.has(k)), [mine, theirs]), both = useMemo(() => sort(mine, k => theirs.has(k)), [mine, theirs])
  const tally = (m: Map<string, Got>) => RARE.map((_, r) => [...m.values()].filter(g => rarity(g.sp) === r).length), a = tally(mine), b = tally(theirs), reef = useReef(f.dives), lands = new Set(f.dives.map(d => d.siteId && s.byId.get(d.siteId)?.cc).filter(Boolean)).size, mins = f.dives.reduce((x, d) => x + (d.duration ?? 0), 0)
  // el globo se gira hacia donde bucea
  useEffect(() => { const l = [...c.both, ...c.onlyTheirs].filter(p => p.lat !== undefined) as { lat: number; lon: number }[]; if (l.length) { const h = heart(l); s.go(h.lat, h.lon, 1.7) } }, [f.id])
  const visit = (p: Spot) => p.site ? s.set({ site: p.site, panel: 'site' }) : undefined, fly = (p: Spot) => { visit(p); if (p.lat !== undefined) s.go(p.lat, p.lon!, 13.6, 58) }
  const place = (p: Spot, side?: 'theirs' | 'mine') => <li key={p.key}><button className="go" onClick={() => fly(p)}><span><b>{p.name || t('undated')}</b><small>{[country(p.site?.cc ?? '', s.lang), side ? `${p[side].length} ${t(p[side].length === 1 ? 'dive1' : 'dives')}` : `${t('you')} ${p.mine.length}, ${f.name} ${p.theirs.length}`].filter(Boolean).join('. ')}</small></span>{'same' in p && (p as any).same.length > 0 && <i className="same">{t('sameDay')}<br />{day((p as any).same.at(-1))}</i>}<ChevronRight strokeWidth={3} /></button></li>
  const group = (id: string, l: Spot[], side?: 'theirs' | 'mine') => { const n = more[id] ?? 6; return <><ul className="spots">{l.slice(0, n).map(p => place(p, side))}</ul>{l.length > n && <button className="btn" onClick={() => setMore({ ...more, [id]: n + 20 })}>{t('more')}</button>}</> }
  const deal = (id: string, l: Got[], own: boolean) => { const n = more[id] ?? 6; return <><ul className="cards">{l.slice(0, n).map(g => <CardButton key={keyOf(g.sp)} sp={g.sp} n={own ? g.n : undefined} raw={own && !g.ok} />)}</ul>{l.length > n && <button className="btn" onClick={() => setMore({ ...more, [id]: n + 30 })}>{t('more')}</button>}</> }
  return <Panel title={f.name} className="friend" sub={<><LogNav at="friends" /><p className="lead2">{f.live ? t('liveNow') : <>{t('asOf')} {day(f.at)}</>}</p></>}>
    <Band k={1}><div className="vs"><Face color={f.color} photo={f.photo} size={92} /><p className="say"><b>{f.dives.length}</b>{' '}{t(f.dives.length === 1 ? 'dive1' : 'dives')}{mins > 59 && <>, <b>{Math.round(mins / 60)} h</b>{' '}{t('hours')}</>}{lands > 1 && <>, <b>{lands}</b>{' '}{t('countriesN')}</>}, <b>{theirs.size}</b>{' '}{t(theirs.size === 1 ? 'card1' : 'cardsN')}.</p></div></Band>
    {f.live && s.acct && <Band k={2} className="duels-b"><button className="btn primary" onClick={() => s.set({ duel: { rival: f.id } })}><Swords />{t('duelGo')} {f.name}</button></Band>}
    <Band k="note"><h3>{t('met')} {c.both.length > 0 && <small>{c.both.length}</small>}</h3>{c.both.length ? group('both', c.both) : <p>{t('metNone')}</p>}
      {c.onlyTheirs.length > 0 && <><h4>{f.name}: {t('goTogether').toLowerCase()}</h4>{group('theirs', c.onlyTheirs, 'theirs')}</>}{c.onlyMine.length > 0 && <><h4>{t('onlyYou')}</h4>{group('mine', c.onlyMine, 'mine')}</>}</Band>
    <Band k={3}><h3>{t('cardsVs')}</h3><table className="duel"><thead><tr><th>{t('you')}</th><td /><th>{f.name}</th></tr></thead><tbody>{[4, 3, 2, 1, 0].map(r => <tr key={r}><td className={a[r] > b[r] ? 'win' : ''}>{a[r]}</td><th scope="row" className={`t${r}`}>{t(RARE[r])}</th><td className={b[r] > a[r] ? 'win' : ''}>{b[r]}</td></tr>)}<tr className="sumr"><td>{mine.size}</td><th scope="row">{t('total')}</th><td>{theirs.size}</td></tr></tbody></table></Band>
    {theirs.size > 0 && <Band k={4}>{lack.length > 0 && <><h3>{t('theyHave')} {f.name} <small>{lack.length}</small></h3>{deal('lack', lack, false)}</>}{extra.length > 0 && <><h3>{t('youHave')} <small>{extra.length}</small></h3>{deal('extra', extra, true)}</>}{both.length > 0 && <><h3>{t('bothHave')} <small>{both.length}</small></h3>{deal('have', both, true)}</>}</Band>}
    {reef.length > 0 && <Band k={5}><h3>{t('reefOf')} {f.name}</h3><div className="peek"><Reef mini list={reef} /></div><button className="btn primary" onClick={() => s.set({ reef: { title: `${t('reefOf')} ${f.name}`, dives: f.dives } })}><Hand sign="down" />{t('visitReef')}</button></Band>}
    <Band k="mine">{!f.live && <Invite label="sendAgain" />}<label className="check"><input type="checkbox" checked={f.shown} onChange={e => void s.saveFriend({ ...f, shown: e.target.checked })} /><span><b>{t('onGlobe')}</b></span></label><button className="btn danger" onClick={() => { if (!sure) return setSure(true); void s.removeFriend(f.id); s.open('friends') }}>{t(sure ? 'removeSure' : 'removeFriend')}</button></Band>
  </Panel>
}

/** Llega un diario ajeno, por enlace o por archivo. */
export function Incoming() {
  const s = useStore(), t = useT(), ref = useRef<HTMLDialogElement>(null), [d, setD] = useState<ReturnType<typeof decodeDiary> | undefined>()
  useEffect(() => { let ok = true; void speciesIndex().then(m => new Map(m.all.map(x => [x.id, x.sci])), () => new Map<number, string>()).then(m => ok && setD(decodeDiary(s.invite!, s.byId, i => m.get(i)))); return () => { ok = false } }, [s.invite])
  useEffect(() => { if (d !== undefined && !ref.current?.open) ref.current?.showModal() }, [d])
  if (d === undefined) return null
  const old = d && s.friends.find(f => f.id === d.id), self = !!d && d.id === s.me?.id, color = old?.color ?? COLORS.find(c => !s.friends.some(f => f.color === c)) ?? COLORS[s.friends.length % COLORS.length], kinds = new Set(d?.dives.flatMap(x => x.species)).size, shut = () => ref.current?.close()
  const add = async () => { await s.saveFriend({ ...d!, color, shown: old?.shown ?? true }); s.set({ friendId: d!.id, panel: 'friend', site: null }); shut() }
  return <dialog ref={ref} className="hello" style={{ '--pal': color } as CSSProperties} onClose={() => s.set({ invite: null })} aria-labelledby="hello-t">
    {!d || self ? <><Hand sign={self ? 'ok' : 'down'} size={110} /><p id="hello-t" className="say big">{t(self ? 'inSelf' : 'inBad')}</p><button className="btn primary" onClick={shut}>{t('close')}</button></>
      : <><Pal color={color} size={150} /><h2 id="hello-t">{d.name}</h2><p className="say big">{t('inT')}</p><p className="say"><b>{d.dives.length}</b> {t(d.dives.length === 1 ? 'dive1' : 'dives')}{kinds > 0 && <>, <b>{kinds}</b> {t(kinds === 1 ? 'card1' : 'cardsN')}</>}. {t('asOf')} {new Date(d.at + 'T12:00').toLocaleDateString(s.lang, { dateStyle: 'long' })}.</p>
        <div className="row"><button className="btn primary" autoFocus onClick={add}><Hand sign="ok" />{t(old ? 'inUpdate' : 'inAdd')}</button><button className="btn" onClick={shut}>{t('later')}</button></div></>}
  </dialog>
}
