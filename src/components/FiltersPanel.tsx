import { useEffect, useMemo, useState } from 'react'
import { useStore, useT, visible } from '../store'
import { commonName, loadSpecies, searchSpecies, type Species } from '../lib/data'
import { Band, Panel } from './Panel'
import { TypeMark } from './Gear'
import type { Tier } from '../types'

const TIERS: Tier[] = ['dive', 'diveboard', 'survey', 'feature', 'custom']
const TYPES = ['reef', 'wreck', 'wall', 'cave', 'lake', 'artificial'] as const
/** Especies emblemáticas para empezar a explorar. */
const ICONS = ['Mobula alfredi', 'Rhincodon typus', 'Sphyrna lewini', 'Chelonia mydas', 'Octopus vulgaris', 'Hippocampus guttulatus', 'Epinephelus marginatus', 'Mola mola', 'Tursiops truncatus', 'Muraena helena', 'Amphiprion ocellaris', 'Corallium rubrum']

export function FiltersPanel() {
  const s = useStore(), t = useT(), f = s.filters
  const [all, setAll] = useState<Species[]>([]), [q, setQ] = useState(''), [fail, setFail] = useState(false)
  useEffect(() => { loadSpecies().then(m => setAll([...m.values()])).catch(() => setFail(true)) }, [])
  const icons = useMemo(() => ICONS.flatMap(n => all.find(x => x.sci === n) ?? []), [all])
  const n = visible([...s.custom, ...s.sites], f, new Set(s.dives.map(d => d.siteId!))).length
  const list = q.length > 2 ? searchSpecies(all, q, s.lang, 12) : icons
  const seek = (x: Species) => s.seek(f.species?.id === x.id ? null : x).catch(() => setFail(true))

  return <Panel title={t('filters')} className="sift" sub={<p className="lead"><b>{n.toLocaleString(s.lang)}</b> {t('shown')}</p>}>
    <Band k={2}><h3>{t('wildlifeFilter')}</h3>
    {f.species && <button className="chip on" onClick={() => s.seek(null)}>{commonName(f.species, s.lang) ?? f.species.sci} ×</button>}
    <input className="field" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={t('animals')} aria-label={t('wildlifeFilter')} />
    {fail && <p className="note">{t('wildlifeFail')}</p>}
    {q.length > 2 && !list.length && all.length > 0 && <p className="note">{t('noResults')}</p>}
    <div className="animals">{list.map(x => <button key={x.id} aria-pressed={f.species?.id === x.id} onClick={() => seek(x)}>
      {x.photo ? <img src={x.photo} alt="" loading="lazy" title={x.by} /> : <i className="noimg" />}<span>{commonName(x, s.lang) ?? x.sci}</span></button>)}</div></Band>

    <Band k="note"><h3>{t('tier')}</h3>
    {TIERS.filter(x => x !== 'custom' || s.custom.length).map(x => <label key={x} className="check">
      <input type="checkbox" checked={f.tiers[x]} onChange={e => s.patch({ tiers: { ...f.tiers, [x]: e.target.checked } })} />
      <i className={`dot ${x}`} /><span><b>{t(`t_${x}`)}</b><small>{t(`d_${x}`)}</small></span></label>)}
    {s.dives.length > 0 && <label className="check"><input type="checkbox" checked={f.mine} onChange={e => s.patch({ mine: e.target.checked })} /><span><b>{t('onlyMine')}</b></span></label>}</Band>

    <Band k={3}><h3>{t('type')}</h3>
    <div className="pills kinds"><button aria-pressed={!f.type} onClick={() => s.patch({ type: null })}>{t('any')}</button>
      {TYPES.map(x => <button key={x} aria-pressed={f.type === x} onClick={() => s.patch({ type: f.type === x ? null : x })}><TypeMark type={x} />{t(x)}</button>)}</div></Band>

    <Band k={4}><h3><label htmlFor="dp">{t('maxDepth')}</label></h3>
    <input id="dp" type="range" min="0" max="60" step="5" value={f.depth} onChange={e => s.patch({ depth: +e.target.value })} />
    <p className="deepv">{f.depth ? <>{t('upTo')} <b>{f.depth} m</b></> : t('anyDepth')}</p>
    <button className="btn" onClick={s.clearFilters}>{t('clear')}</button></Band>
  </Panel>
}
