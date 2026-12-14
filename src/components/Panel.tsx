import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { useStore, useT } from '../store'

export function Panel({ title, sub, children, className = '' }: { title: ReactNode; sub?: ReactNode; children: ReactNode; className?: string }) {
  const t = useT(), open = useStore(s => s.open), h = useRef<HTMLHeadingElement>(null), id = useId()
  useEffect(() => { if (h.current?.offsetParent) h.current.focus({ preventScroll: true }) }, [])
  return <section className={`panel ${className}`} aria-labelledby={id}>
    <header>
      <div><h2 id={id} ref={h} tabIndex={-1}>{title}</h2>{sub}</div>
      <button className="icon" onClick={() => open(null)} aria-label={t('close')}><X /></button>
    </header>
    <div className="body">{children}</div>
  </section>
}
