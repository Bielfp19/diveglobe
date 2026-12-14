import { useEffect, useRef, useState } from 'react'
import { useStore, useT } from '../store'
import type { Dive } from '../types'

/** Todas las inmersiones colgadas de la superficie, por orden: la longitud del cabo es la profundidad, el hueco entre grupos es un cambio de viaje. */
export function Drops({ dives }: { dives: Dive[] }) {
  const s = useStore(), t = useT(), box = useRef<HTMLDivElement>(null), all = dives.filter(d => d.maxDepth).sort((a, b) => a.date.localeCompare(b.date))
  const deep = Math.max(...all.map(d => d.maxDepth!)), best = all.find(d => d.maxDepth === deep)!, [over, setOver] = useState<string | null>(null), cur = all.find(d => d.id === over) ?? best
  const step = deep > 45 ? 20 : deep > 18 ? 10 : 5, top = Math.max(deep * 1.05, step), num = (x: number) => x.toLocaleString(s.lang, { maximumFractionDigits: 1 })
  useEffect(() => { const b = box.current; if (b) b.scrollLeft = b.scrollWidth }, [all.length])
  const far = (i: number) => i > 0 && Date.parse(all[i].date.slice(0, 10)) - Date.parse(all[i - 1].date.slice(0, 10)) > 12 * 864e5
  return <figure className="drops"><figcaption>{t('hung')}</figcaption>
    <div className="dw"><div className="dg" aria-hidden="true">{Array.from({ length: Math.floor(top / step) }, (_, i) => (i + 1) * step).map(m => <i key={m} style={{ top: `${m / top * 100}%` }}>{m} m</i>)}</div>
      <div className="dl" ref={box}>{all.map((d, i) => <button key={d.id} className={`${far(i) ? 'far' : ''} ${d.id === cur.id ? 'cur' : ''}`} onPointerEnter={() => setOver(d.id)} onPointerLeave={() => setOver(null)} onFocus={() => setOver(d.id)} onBlur={() => setOver(null)} onClick={() => s.openDive(d.id)} aria-label={`${d.name}, ${num(d.maxDepth!)} m, ${d.date.slice(0, 10)}`}><i style={{ height: `${d.maxDepth! / top * 100}%`, animationDelay: `${Math.min(i, 40) * 18}ms` }} /></button>)}</div></div>
    <p><b>{num(cur.maxDepth!)} m</b> {cur.name}, {new Date(cur.date.slice(0, 10) + 'T12:00').toLocaleDateString(s.lang, { day: 'numeric', month: 'short', year: 'numeric' })}</p></figure>
}
