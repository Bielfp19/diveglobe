import { ChevronLeft, X } from 'lucide-react'
import { back } from '../lib/nav'
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useStore, useT } from '../store'
import { Buoy, Diver, Seabed } from './Gear'

/** Cuenta las ventanas que se cierran: un aviso que esperaba a que no hubiera ninguna abierta vuelve a mirar. */
export function useCalm() { const [n, setN] = useState(0); useEffect(() => { const h = () => setTimeout(() => setN(x => x + 1), 250); document.addEventListener('close', h, true); return () => document.removeEventListener('close', h, true) }, []); return n }

/** Una franja de agua. `k` es el color, de la superficie (1) al fondo (6). */
export const Band = ({ k, className = '', children }: { k: 1 | 2 | 3 | 4 | 5 | 6 | 'note' | 'mine'; className?: string; children: ReactNode }) => <div className={`band b-${k} ${className}`}>{children}</div>

/** El título se ensancha o se estrecha hasta llenar la línea, como el nombre pintado en el casco de un barco. */
function Title({ id, children }: { id: string; children: string }) {
  const h = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    const el = h.current!; let live = true
    const fit = () => {
      if (!live || !el.clientWidth) return
      el.style.whiteSpace = 'nowrap'; el.classList.remove('two')
      for (let w = 150; w >= 70; w -= 5) { el.style.fontStretch = `${w}%`; if (el.scrollWidth <= el.clientWidth) return }
      el.style.whiteSpace = ''; el.classList.add('two')
      for (let w = 125; w >= 60; w -= 5) { el.style.fontStretch = `${w}%`; if (el.scrollWidth <= el.clientWidth && el.offsetHeight < 92) return }
    }
    fit(); void document.fonts?.ready.then(fit); const o = new ResizeObserver(fit); o.observe(el.parentElement!)
    return () => { live = false; o.disconnect() }
  }, [children])
  useEffect(() => { if (h.current?.offsetParent) h.current.focus({ preventScroll: true }) }, [])
  return <h2 id={id} ref={h} tabIndex={-1}>{children}</h2>
}

/** Cada panel es una bajada. Con `line`, un cabo con marcas une la boya y el fondo, y un buceador baja por él al leer.
 *  Las cifras solo salen cuando se conoce la cota (`depth`). */
export function Panel({ title, sub, children, className = '', line = false, depth, floor, bed }: { title: string; sub?: ReactNode; children: ReactNode; className?: string; line?: boolean; depth?: number | null; floor?: string; bed?: ReactNode }) {
  const t = useT(), open = useStore(s => s.open), behind = useStore(s => s.trail.length > 0), id = useId(), body = useRef<HTMLDivElement>(null), tag = useRef<HTMLDivElement>(null), [down, setDown] = useState(0)
  const move = () => { const b = body.current; if (!b || !tag.current) return; const p = Math.min(1, b.scrollTop / Math.max(1, b.scrollHeight - b.clientHeight)); tag.current.style.setProperty('--p', String(p)); setDown(Math.round(p * (depth ?? 0))) }
  const step = !depth ? 0 : depth > 60 ? 20 : depth > 22 ? 10 : 5, marks = step ? Array.from({ length: Math.floor((depth! - step * .4) / step) }, (_, i) => (i + 1) * step) : []
  return <section className={`panel ${className} ${line ? 'roped' : ''}`} aria-labelledby={id}>
    <i className="swell" aria-hidden="true" />{line && <Buoy />}
    <button className="icon shut" onClick={() => open(null)} aria-label={t('close')}><X /></button>
    {behind && <button className="icon shut backp" onClick={back} aria-label={t('goBack')}><ChevronLeft /></button>}
    <div className="body" ref={body} onScroll={move}><div className="col">
      {line && <div className="rope" aria-hidden="true">{marks.map(m => <b key={m} style={{ top: `${m / depth! * 100}%` }}>{m}</b>)}<div className="tag" ref={tag}><Diver />{!!depth && <span>{down} m</span>}</div></div>}
      <header className="band b-1"><Title id={id}>{title}</Title>{sub}</header>
      {children}
      <div className="floor">{floor && <p>{floor}</p>}{bed ?? <Seabed />}</div>
    </div></div>
  </section>
}
