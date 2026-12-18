import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { MessageSquare, X } from 'lucide-react'
import { useStore, useT } from '../store'
import { cloudOn, CloudError, rpc } from '../lib/cloud'
import { feedbackContext, feedbackShot, jpegData, kinds, SHOT_LIMIT } from '../lib/feedback'

type Context = ReturnType<typeof feedbackContext>

export function FeedbackButton({ top = false }: { top?: boolean }) {
  const t = useT(), acct = useStore(s => s.acct), reason = useId()
  const [ctx, setCtx] = useState<Context | null>(null)
  const start = () => {
    const { panel, lang } = useStore.getState()
    setCtx(feedbackContext(panel ?? 'globe', lang, import.meta.env.VITE_WEB_VERSION, innerWidth, innerHeight, navigator.userAgent))
  }
  const why = t(cloudOn ? 'feedbackSignIn' : 'feedbackCloud')
  return <>
    <button type="button" className={top ? 'feedback-top' : 'btn feedback-open'} disabled={!cloudOn || !acct}
      aria-label={t('feedback')} title={acct && cloudOn ? t('feedback') : why}
      aria-describedby={!top && (!acct || !cloudOn) ? reason : undefined} onClick={start}>
      <MessageSquare />{!top && t('feedback')}
    </button>
    {!top && (!acct || !cloudOn) && <p id={reason}>{why}</p>}
    {ctx && acct && createPortal(<FeedbackForm key={acct.id} ctx={ctx} close={() => setCtx(null)} />, document.body)}
  </>
}

function FeedbackForm({ ctx, close }: { ctx: Context; close: () => void }) {
  const t = useT(), id = useId(), dialog = useRef<HTMLDialogElement>(null), area = useRef<HTMLTextAreaElement>(null)
  const working = useRef(false)
  const [kind, setKind] = useState<(typeof kinds)[number]>('bug'), [message, setMessage] = useState('')
  const [include, setInclude] = useState(true), [shots, setShots] = useState<string[]>([])
  const [busy, setBusy] = useState<'attach' | 'send' | ''>(''), [sent, setSent] = useState(false)
  const [error, setError] = useState<Parameters<typeof t>[0] | null>(null)
  useEffect(() => { dialog.current!.showModal() }, [])

  const add = async (files: File[]) => {
    if (!files.length || working.current) return
    const available = SHOT_LIMIT - shots.length
    if (files.length > available) return setError('feedbackMaxShots')
    working.current = true
    setBusy('attach')
    setError(null)
    try {
      const next = []
      for (const file of files) next.push(await jpegData(await feedbackShot(file)))
      setShots([...shots, ...next])
    } catch { setError('feedbackBadShot') }
    finally { working.current = false; setBusy('') }
  }
  const send = async (event: FormEvent) => {
    event.preventDefault()
    if (working.current) return
    const clean = message.trim()
    if (Array.from(clean).length < 10) { setError('feedbackShort'); area.current?.focus(); return }
    working.current = true
    setBusy('send')
    setError(null)
    try {
      if (!navigator.onLine) throw new CloudError('offline', '')
      await rpc('feedback_send', { kind, message: clean, ctx: include ? ctx : null, shots: shots.map(s => s.split(',')[1]) })
      setSent(true)
    } catch (e) {
      const code = e instanceof CloudError ? e.code : ''
      setError(code === 'P0429' ? 'feedbackRate' : code === 'offline' ? 'feedbackOffline' : 'feedbackFailed')
    } finally { working.current = false; setBusy('') }
  }

  return <dialog ref={dialog} className="feedback-form" aria-labelledby={id} onCancel={e => { if (working.current) e.preventDefault() }} onClose={close}>
    <h2 id={id}>{t('feedback')}</h2>
    <button type="button" className="icon shut" aria-label={t('close')} disabled={!!busy} onClick={close}><X /></button>
    {sent ? <p className="say" role="status">{t('feedbackThanks')}</p> : <form onSubmit={send} onPaste={e => {
      const files = Array.from(e.clipboardData.files)
      if (files.length) { e.preventDefault(); void add(files) }
    }}>
      <fieldset disabled={busy === 'send'}>
        <legend>{t('feedbackKind')}</legend>
        <div className="feedback-kinds">{kinds.map(k => <label key={k}><input type="radio" name="kind" checked={kind === k} onChange={() => setKind(k)} />{t(`feedback_${k}`)}</label>)}</div>
      </fieldset>
      <label htmlFor={`${id}-message`}>{t('feedbackMessage')}</label>
      <textarea className="field" ref={area} id={`${id}-message`} rows={4} maxLength={2000}
        aria-required="true" aria-describedby={`${id}-length`} aria-invalid={error === 'feedbackShort' || undefined}
        disabled={busy === 'send'} value={message} onChange={e => { setMessage(e.target.value); if (error === 'feedbackShort') setError(null) }} />
      <small id={`${id}-length`}>{message.length} / 2000</small>
      <label htmlFor={`${id}-files`}>{t('feedbackShots')}</label>
      <input id={`${id}-files`} type="file" accept="image/*" multiple disabled={!!busy || shots.length === SHOT_LIMIT}
        onChange={e => { void add(Array.from(e.target.files ?? [])); e.target.value = '' }} />
      {shots.length > 0 && <ul className="feedback-shots">{shots.map((shot, i) => <li key={i}>
        <img src={shot} alt={`${t('feedbackImage')} ${i + 1}`} />
        <button type="button" className="btn" disabled={!!busy} aria-label={`${t('feedbackRemove')} ${i + 1}`} onClick={() => setShots(shots.filter((_, n) => n !== i))}><X /></button>
      </li>)}</ul>}
      <label className="check"><input type="checkbox" checked={include} disabled={busy === 'send'} onChange={e => setInclude(e.target.checked)} />{t('feedbackTech')}</label>
      {include && <details><summary>{t('feedbackPreview')}</summary><dl>{Object.entries(ctx).map(([k, v]) => v === undefined ? null
        : <div key={k}><dt>{t(`feedbackCtx_${k as keyof Context}`)}</dt><dd>{v}</dd></div>)}</dl></details>}
      <p>{t('feedbackPrivacy')}</p>
      {error && <p className="msg" role="alert">{t(error)}</p>}
      <button type="submit" className="btn primary" disabled={!!busy}>{t(busy === 'attach' ? 'feedbackReading' : busy === 'send' ? 'feedbackSending' : 'feedbackSend')}</button>
    </form>}
  </dialog>
}
