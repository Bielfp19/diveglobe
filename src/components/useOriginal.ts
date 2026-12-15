import { useEffect, useRef, useState } from 'react'
import type { Media } from '../types'
import { getBlob } from '../lib/db'
import { copyOf, hasOriginal, isLost, markLost, viewUrl } from '../lib/remote'

interface Live { ok: boolean; copy: boolean; made: string }
/** El original para enseñarlo: el archivo guardado aquí (solo mientras está en pantalla), su dirección en la nube o,
 *  si el enlace se ha roto, la copia de poca calidad. `copy`: lo que se ve es esa copia. `fail`: para el onError de <img> y <video>. */
export function useOriginal(m: Media) {
  const [url, setUrl] = useState<string>(), [bad, setBad] = useState(!hasOriginal(m)), [copy, setCopy] = useState(false), live = useRef<Live>({ ok: true, copy: false, made: '' })
  const show = (x: Blob | string) => { const l = live.current; if (!l.ok) return; const u = typeof x === 'string' ? x : URL.createObjectURL(x); if (typeof x !== 'string') l.made = u; setUrl(u) }
  const toCopy = () => { const l = live.current; if (l.copy) return setBad(true); l.copy = true; setCopy(true); void copyOf(m).then(x => { if (!l.ok) return; if (x) show(x); else setBad(true) }) }
  useEffect(() => {
    const l: Live = live.current = { ok: true, copy: false, made: '' }; setBad(!hasOriginal(m)); setUrl(undefined); setCopy(false)
    const cloud = () => !m.link ? setBad(true) : isLost(m) ? toCopy() : viewUrl(m).then(x => { if (!l.ok) return; if (x) show(x); else if (isLost(m)) toCopy(); else setBad(true) }, () => l.ok && (isLost(m) ? toCopy() : setBad(true)))
    if (m.full) getBlob(m.id).then(b => { if (!l.ok) return; if (b) show(b); else void cloud() }).catch(() => l.ok && void cloud()); else void cloud()
    return () => { l.ok = false; if (l.made) URL.revokeObjectURL(l.made) }
  }, [m.id])
  /** No se ha podido abrir: si venía de un enlace y hay copia, se pasa a ella. */
  const fail = () => { if (m.link && !live.current.copy && markLost(m)) toCopy(); else setBad(true) }
  return { url, bad, setBad, fail, copy }
}
