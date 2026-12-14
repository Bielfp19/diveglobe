import { useEffect, useMemo, useState } from 'react'
import { Check, Plus, X } from 'lucide-react'
import { useStore, useT } from '../store'
import { commonName, faunaFor, loadSpecies, searchSpecies, type Fauna, type Species } from '../lib/data'
import { norm } from '../lib/geo'
import type { Site } from '../types'

/** Traduce lo apuntado en una inmersión (nombre científico o común, en cualquier idioma) a una especie conocida. */
export function useSpecies() {
  const lang = useStore(s => s.lang), [all, setAll] = useState<Species[]>([])
  useEffect(() => { let ok = true; loadSpecies().then(m => ok && setAll([...m.values()])).catch(() => {}); return () => { ok = false } }, [])
  const by = useMemo(() => { const m = new Map<string, Species>(); for (const s of all) for (const n of [s.en, s.es, s.ca, s.sci]) if (n) m.set(norm(n), s); return m }, [all])
  return { all, find: (n: string): Species => by.get(norm(n)) ?? { id: 0, sci: n, group: 'other' }, name: (n: string) => { const s = by.get(norm(n)); return s ? commonName(s, lang) ?? s.sci : n } }
}

export function Animal({ sp, note, seen, onMark }: { sp: Species; note?: string; seen?: boolean; onMark?: () => void }) {
  const l = useStore(s => s.lang), t = useT(), c = commonName(sp, l)
  const href = sp.id ? `https://www.inaturalist.org/taxa/${sp.id}` : `https://www.inaturalist.org/taxa/search?q=${encodeURIComponent(sp.sci)}`
  return <li className={seen ? 'seen' : ''}><a href={href} target="_blank" rel="noreferrer">{sp.photo ? <img src={sp.photo} alt="" loading="lazy" title={sp.by} /> : <i className="noimg" />}
    <span><b>{c ?? sp.sci}</b>{c && <em>{sp.sci}</em>}</span>{note && <small>{note}</small>}</a>
    {onMark && <button className="mark" aria-pressed={!!seen} onClick={onMark} aria-label={`${t('addSeen')}: ${c ?? sp.sci}`} title={t('addSeen')}>{seen ? <Check /> : <Plus />}</button>}</li>
}

/** Elegir animales tocando «+»: primero los vistos cerca del punto, o cualquiera con el buscador. */
export function SpeciesPicker({ value, onChange, site }: { value: string[]; onChange: (v: string[]) => void; site?: Site }) {
  const t = useT(), lang = useStore(s => s.lang), { all, find, name } = useSpecies()
  const [q, setQ] = useState(''), [near, setNear] = useState<Fauna['list']>([]), [max, setMax] = useState(9)
  useEffect(() => { setNear([]); if (!site) return; const c = new AbortController(); faunaFor(site, lang, c.signal).then(f => setNear(f.list)).catch(() => {}); return () => c.abort() }, [site?.id, lang])
  const keys = new Set(value.map(v => norm(find(v).sci))), has = (s: Species) => keys.has(norm(s.sci))
  const toggle = (s: Species) => onChange(has(s) ? value.filter(v => norm(find(v).sci) !== norm(s.sci)) : [...value, s.sci])
  const typed = q.trim(), list = typed.length > 2 ? searchSpecies(all.length ? all : near.map(x => x.sp), typed, lang, 12) : near.slice(0, max).map(x => x.sp)
  return <fieldset className="picker2 wide"><legend>{t('iSaw')}</legend>
    {value.length > 0 && <div className="tags">{value.map(v => <button type="button" key={v} onClick={() => onChange(value.filter(x => x !== v))}>{name(v)}<X size={14} aria-label={t('remove')} /></button>)}</div>}
    <input className="field" type="search" value={q} placeholder={t('findAnimal')} aria-label={t('findAnimal')} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (list[0] && typed) { toggle(list[0]); setQ('') } } }} />
    {!typed && near.length > 0 && <p className="note">{t('nearHere')}</p>}
    <div className="animals">{list.map(s => <button type="button" key={s.id || s.sci} aria-pressed={has(s)} onClick={() => toggle(s)}>
      <span className="pic">{s.photo ? <img src={s.photo} alt="" loading="lazy" /> : <i className="noimg" />}<u>{has(s) ? <Check /> : <Plus />}</u></span><span>{commonName(s, lang) ?? s.sci}</span></button>)}</div>
    {!typed && near.length > max && <button type="button" className="btn" onClick={() => setMax(max + 12)}>{t('more')}</button>}
    {typed.length > 2 && !list.length && <button type="button" className="btn" onClick={() => { onChange([...value, typed]); setQ('') }}>{t('addTyped')} «{typed}»</button>}
  </fieldset>
}
