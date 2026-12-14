import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useT } from '../store'
import { Hand } from './Gear'
import { decodeGift, encodeGift } from '../lib/gift'

/** El regalo viaja en el fragmento de la URL (#), que el navegador no envía al servidor. */
export function Gift() {
  const t = useT(), [g, setG] = useState(() => decodeGift(location.hash)), ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (g && !ref.current?.open) ref.current?.showModal() }, [g])
  useEffect(() => {
    const f = () => { const x = decodeGift(location.hash); if (x) setG(x) }
    addEventListener('hashchange', f); return () => removeEventListener('hashchange', f)
  }, [])
  const [sink, setSink] = useState(false)
  if (!g) return null
  /** El agua sube hasta taparlo todo y debajo aparece el globo. */
  const go = () => { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return ref.current?.close(); setSink(true); setTimeout(() => ref.current?.close(), 1250) }
  const size = { fontSize: `min(${Math.min(34, 118 / Math.max(3, g.n.length)).toFixed(1)}vw, 30vh, 300px)` }, wet = <s><b style={size}>{g.n}</b></s>
  return <dialog ref={ref} className={`gift ${sink ? 'sink' : ''}`} aria-labelledby="gift-n" onClose={() => { setG(null); setSink(false) }}>
    <p className="to">{t('giftFor')}</p><i className="w w3" aria-hidden="true" /><i className="w w2" aria-hidden="true" /><h2 id="gift-n" style={size}>{g.n}</h2>
    <div className="sea" aria-hidden="true"><div className="edge"><u>{wet}</u></div><div className="bulk">{wet}</div></div>
    <div className="deepmsg"><p className="words">{g.m || t('giftDefault')}</p>{g.f && <p className="from">{g.f}</p>}
      <button className="btn primary" autoFocus onClick={go}><Hand sign="down" size={44} />{t('giftOpen')}</button></div>
  </dialog>
}

export function GiftMaker() {
  const t = useT(), [link, setLink] = useState(''), [ok, setOk] = useState(false)
  const make = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const f = new FormData(e.currentTarget), v = (k: string) => String(f.get(k) ?? '').trim() || undefined
    setOk(false); setLink(`${location.origin}${location.pathname}#regal=${encodeGift({ n: v('n')!, f: v('f'), m: v('m') })}`)
  }
  return <form className="review" onSubmit={make}>
    <label><span>{t('giftName')}</span><input className="field" name="n" required maxLength={60} pattern=".*\S.*" /></label>
    <label><span>{t('giftFrom')}</span><input className="field" name="f" maxLength={60} /></label>
    <label><span>{t('giftMsg')}</span><textarea className="field" name="m" rows={4} maxLength={600} placeholder={t('giftDefault')} /></label>
    <button className="btn primary">{t('giftMake')}</button>
    {link && <div className="row"><input className="field" readOnly value={link} onFocus={e => e.target.select()} aria-label={t('giftMake')} />
      <button type="button" className="btn" onClick={() => navigator.clipboard.writeText(link).then(() => setOk(true)).catch(() => {})}>{t(ok ? 'copied' : 'copy')}</button></div>}
  </form>
}
