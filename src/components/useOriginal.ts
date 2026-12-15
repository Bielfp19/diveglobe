import { useEffect, useState } from 'react'
import type { Media } from '../types'
import { getBlob } from '../lib/db'
import { hasOriginal, viewUrl } from '../lib/remote'

/** El original para enseñarlo: el archivo guardado aquí (solo mientras está en pantalla) o su dirección en la nube. */
export function useOriginal(m: Media) {
  const [url, setUrl] = useState<string>(), [bad, setBad] = useState(!hasOriginal(m))
  useEffect(() => {
    let u: string | undefined, ok = true; setBad(!hasOriginal(m)); setUrl(undefined)
    const cloud = () => m.link ? viewUrl(m).then(x => { if (!ok) return; if (x) setUrl(x); else setBad(true) }, () => ok && setBad(true)) : setBad(true)
    if (m.full) getBlob(m.id).then(b => { if (!ok) return; if (b) setUrl(u = URL.createObjectURL(b)); else void cloud() }).catch(() => ok && void cloud()); else if (m.link) void cloud()
    return () => { ok = false; if (u) URL.revokeObjectURL(u) }
  }, [m.id])
  return { url, bad, setBad }
}
