import { useMemo, useState } from 'react'
import { BookOpen, ChartNoAxesColumn, Layers2, Users } from 'lucide-react'
import { useStore, useT, type Panel as P } from '../store'
import { byRarity, keyOf, RARE, rarity, tally, type Got } from '../lib/cards'
import { Band, Panel } from './Panel'
import { CardButton, useCards, useMine } from './Card'
import { Reef, useReef } from './MyReef'
import { Hand } from './Gear'
import { useSpecies } from './Species'
import { useAskBadge } from '../lib/pals'

/** Las hojas del diario. */
export function LogNav({ at }: { at: P }) {
  const s = useStore(), t = useT(), asks = useAskBadge()
  return <nav className="leaves" aria-label={t('logbook')}>{([['log', 'tabLog', BookOpen], ['stats', 'statsT', ChartNoAxesColumn], ['album', 'cards', Layers2], ['friends', 'friends', Users]] as const).map(([p, k, Icon]) => <button key={p} data-go={p} className={p === 'album' || p === 'friends' ? 'far' : undefined} aria-current={at === p ? 'page' : undefined} onClick={() => s.open(p)}><Icon /><span>{t(k)}</span>{p === 'friends' && asks > 0 && <i className="ping" aria-label={`${asks} ${t('asksN')}`}>{asks}</i>}</button>)}</nav>
}

/** Trozo de arrecife que cierra el diario: de la arena vacía al escull lleno. */
export function ReefFloor() {
  const s = useStore(), t = useT(), list = useReef(s.dives)
  return <button className="rf" onClick={() => s.set({ reef: { title: t('myReef'), dives: s.dives } })}><Reef mini list={list} /><span><b>{t('myReef')}</b><small>{t(list.length ? 'reefHint' : 'reefEmpty')}</small></span></button>
}

export function AlbumPanel() {
  const s = useStore(), t = useT(), { all } = useSpecies(), got = useMine(), [tier, setTier] = useState<number | null>(null), [max, setMax] = useState(30)
  const list = useMemo(() => [...got.values()].sort((a, b) => byRarity(a.sp, b.sp)), [got]), count = RARE.map((_, r) => list.filter(g => rarity(g.sp) === r).length), shown = tier === null ? list : list.filter(g => rarity(g.sp) === tier)
  const legends = useMemo(() => [...new Map(all.filter(x => rarity(x) === 4 && x.photo).map(x => [keyOf(x), x])).values()].sort((a, b) => +got.has(keyOf(b)) - +got.has(keyOf(a)) || a.group.localeCompare(b.group)), [all, got]), top = tally(list.map(g => g.sp), t)
  return <Panel title={t('album')} className="album" line={list.length > 0} sub={<LogNav at="album" />}>
    <Band k={1}>{list.length ? <p className="say big"><b>{list.length.toLocaleString(s.lang)}</b>{' '}{t(list.length === 1 ? 'card1' : 'cardsN')}{top.map(([n, w]) => <span key={w}>, <b>{n}</b>{' '}{w}</span>)}.</p> : <p className="say big">{t('albumNone')}</p>}</Band>
    {list.length > 0 && <Band k="note">
      <div className="pills tiers"><button aria-pressed={tier === null} onClick={() => setTier(null)}>{t('any')}</button>{[4, 3, 2, 1, 0].filter(r => count[r]).map(r => <button key={r} className={`t${r}`} aria-pressed={tier === r} onClick={() => { setTier(tier === r ? null : r); setMax(30) }}>{t(RARE[r])} <b>{count[r]}</b></button>)}</div>
      <ul className="cards">{shown.slice(0, max).map(g => <CardButton key={keyOf(g.sp)} sp={g.sp} n={g.n} raw={!g.ok} />)}</ul>
      {shown.length > max && <button className="btn" onClick={() => setMax(max + 60)}>{t('more')}</button>}</Band>}
    <Band k={3} className="swimin"><h3>{t('myReef')}</h3><div className="peek"><Reef mini list={useReef(s.dives)} /></div><button className="btn primary" onClick={() => s.set({ reef: { title: t('myReef'), dives: s.dives } })}><Hand sign="down" />{t('reefIn')}</button></Band>
    {legends.length > 0 && <Band k={5}><h3>{t('legends')} <small>{count[4]} / {legends.length}</small></h3><p>{t('legendsHint')}</p><ul className="cards four">{legends.map(x => <CardButton key={x.id} sp={x} n={got.get(keyOf(x))?.n} raw={got.get(keyOf(x))?.ok === false} />)}</ul><p className="note">{t('rareHow')}</p></Band>}
  </Panel>
}
