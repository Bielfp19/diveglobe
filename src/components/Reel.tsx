import { useEffect, useMemo, useRef, useState } from 'react'
import { Clapperboard, Download, Pause, Play, Share2, Shuffle, Smartphone, Volume2, VolumeX, X } from 'lucide-react'
import { country, useStore, useT } from '../store'
import { commonName } from '../lib/data'
import { byRarity, keyOf } from '../lib/cards'
import { BEAT, being, legOf, paintReel, plan, type Reel as R, type Source, type Story } from '../lib/reel'
import { film, fonts, Player, SIZE, study, Stills, type Film } from '../lib/reelMedia'
import { score } from '../lib/score'
import { thumbUrl } from '../lib/media'
import { useSpecies } from './Species'
import { Hand } from './Gear'
import { gather, type Cut } from '../lib/cuts'
import type { Dive } from '../types'

declare global { interface Window { __diveReelBench?: ((event: Record<string, unknown>) => void) & { painted?: boolean; clearStudies?: () => void } } }

/** Lo que cuenta la peli: sale del diario, sin escribir nada. */
function useStory(dives: Dive[], cut?: Cut): Story {
  const s = useStore(), t = useT(), { ready, find } = useSpecies()
  return useMemo(() => {
    const num = (v: number) => v.toLocaleString(s.lang, { maximumFractionDigits: 1 }), list = [...dives].sort((a, b) => a.date.localeCompare(b.date)), day = (d: string, o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }) => new Date(d.slice(0, 10) + 'T12:00').toLocaleDateString(s.lang, o)
    const of = (d: Dive) => d.siteId ? s.byId.get(d.siteId) : undefined, legs = list.map(d => legOf(d, d.name || of(d)?.name || t('undated'), country(of(d)?.cc ?? '', s.lang), day(d.date), [])), one = list[0], many = list.length > 1, mins = list.reduce((a, d) => a + (d.duration ?? 0), 0), deep = Math.max(0, ...list.map(d => d.maxDepth ?? 0)), cc = [...new Set(legs.map(l => l.place).filter(Boolean))]
    const sp = ready ? [...new Map(list.flatMap(d => d.species).map(n => { const x = find(n); return [keyOf(x), x] as const })).values()].sort(byRarity) : []
    const facts = [many && `${list.length} ${t('dives')}`, deep && `${num(deep)} m`, mins && (mins > 99 ? `${Math.floor(mins / 60)} h ${mins % 60} min` : `${mins} min`), !many && one?.temp !== undefined && `${num(one.temp)} °C`, sp.length && `${sp.length} ${t(sp.length === 1 ? 'speciesOne' : 'species')}`].filter(Boolean) as string[]
    const a = one?.date.slice(0, 10) ?? '', b = list.at(-1)?.date.slice(0, 10) ?? '', span = many && a !== b ? new Intl.DateTimeFormat(s.lang, { day: 'numeric', month: 'long', year: 'numeric' }).formatRange(new Date(a + 'T12:00'), new Date(b + 'T12:00')) : a && day(a)
    // la peli de un animal lo tiene a él de protagonista; la de un sitio, el nombre del sitio
    const star = cut?.sp ? sp.find(x => x.sci === cut.sp) ?? (ready ? find(cut.sp) : undefined) : undefined, seen = star ? [star] : sp.slice(0, 5)
    return { title: star ? commonName(star, s.lang) ?? star.sci : cut?.title ?? (many ? cc.slice(0, 2).join(', ') || legs[0].name : legs[0]?.name ?? ''), place: star ? cut?.title ?? cc.slice(0, 2).join(', ') : many ? '' : legs[0]?.place ?? '', date: span, facts: star ? facts.filter((_, i) => i < 1) : facts, legs, seen: seen.map(x => being(x, commonName(x, s.lang) ?? x.sci)), words: { min: 'min', seen: t('reelSeen') }, sp: cut?.sp }
  }, [dives, cut, s.lang, s.byId, ready])
}

/** Un fotograma de la peli, hecho con las miniaturas. Al tocarlo, empieza. */
export function ReelPoster({ dives }: { dives: Dive[] }) {
  const s = useStore(), t = useT(), ref = useRef<HTMLCanvasElement>(null), story = useStory(dives), ids = new Set(dives.map(d => d.id)), pics = s.media.filter(m => m.diveId && ids.has(m.diveId) && m.thumb), key = pics.map(m => m.id).join()
  useEffect(() => {
    if (!key) return; let ok = true; const still = new Stills()
    void (async () => { await fonts(); const r = plan(pics.map((m): Source => ({ m, len: 0, looks: [], w: 1, h: 1, moving: false })), story), x = r.scenes.find(a => a.kind === 'shot'); if (!x || x.kind !== 'shot') return; await still.load({ ...x.m, full: false }); const c = ref.current?.getContext('2d'); if (ok && c) paintReel(c, 960, 600, r, x.t0 + 1.5, a => still.get(a.m)) })()
    return () => { ok = false; still.close() }
  }, [key, story])
  return key ? <button className="poster" onClick={() => { window.__diveReelBench?.({ type: 'click', at: performance.now() }); s.set({ reel: { dives: dives.map(d => d.id) } }) }}><canvas ref={ref} width={960} height={600} aria-hidden="true" /><span><Play fill="currentColor" />{t('reelPlay')}</span></button> : null
}

export function Reel({ of }: { of: Cut }) {
  const s = useStore(), t = useT(), dlg = useRef<HTMLDialogElement>(null), cv = useRef<HTMLCanvasElement>(null), bar = useRef<HTMLElement>(null), { dives, media: pics } = useMemo(() => gather(of, s.dives, s.media, s.byId), []), story = useStory(dives, of)
  const [src, setSrc] = useState<Source[] | null>(null), [n, setN] = useState(0), [cut, setCut] = useState(0), [shape, setShape] = useState<keyof typeof SIZE>(innerHeight > innerWidth ? 'tall' : 'wide'), [tune, setTune] = useState(true), [play, setPlay] = useState(false), [over, setOver] = useState(false)
  const [save, setSave] = useState<number | null>(null), [out, setOut] = useState<Film | null>(null), [bad, setBad] = useState(false), stop = useRef<AbortController | null>(null), song = useRef<Promise<AudioBuffer> | null>(null), at = useRef(0), live = useRef({ play: false, tune: true })
  const { ready } = useSpecies(), reel = useMemo<R | null>(() => src?.length ? plan(src, story, cut) : null, [src, story, cut]); live.current = { play, tune }
  useEffect(() => { dlg.current?.showModal(); dlg.current?.focus(); if (window.__diveReelBench) window.__diveReelBench.painted = false; window.__diveReelBench?.({ type: 'open', at: performance.now(), media: pics.length }); return () => stop.current?.abort() }, [])
  useEffect(() => { let ok = true; void (async () => { const l: Source[] = []; for (const m of pics) { const mark = `reel-analysis-${m.id}`; performance.mark(`${mark}-start`); const x = await study(m); performance.mark(`${mark}-end`); performance.measure(`reel-analysis-${m.kind}`, `${mark}-start`, `${mark}-end`); const done = l.length + 1; window.__diveReelBench?.({ type: 'analysis', id: m.id, kind: m.kind, ms: performance.getEntriesByName(`reel-analysis-${m.kind}`).at(-1)?.duration ?? 0, samples: x?.looks.length ?? 0 }); if (!ok) return; if (x) l.push(x); setN(v => v + 1); window.__diveReelBench?.({ type: 'progress', done, total: pics.length, visible: true }) } await fonts(); if (ok) { window.__diveReelBench?.({ type: 'ready', at: performance.now(), sources: l.length }); setSrc(l) } })(); return () => { ok = false } }, [])
  // reloj, imagen y música van juntos; la música se vuelve a colocar al pausar o saltar
  useEffect(() => {
    if (!reel || !ready) return; const c = cv.current!.getContext('2d', { alpha: false })!, p = new Player(reel), ac = new AudioContext(), vol = ac.createGain(); vol.connect(ac.destination); let raf = 0, last = 0, node: AudioBufferSourceNode | null = null, buf: AudioBuffer | null = null, ok = true; const observed = new WeakSet<HTMLVideoElement>(); at.current = 0; setOver(false); setOut(null); setBad(false)
    const audioStart = performance.now(), mine = song.current = score(reel); mine.then(b => { buf = b; window.__diveReelBench?.({ type: 'audio-ready', ms: performance.now() - audioStart }) }, e => console.warn('music', e)); const quiet = () => { try { node?.stop() } catch { /* ya parada */ } node = null }
    const tick = (now: number) => {
      if (!ok) return; const dt = last ? Math.min(.1, (now - last) / 1e3) : 0, w = live.current; last = now; if (w.play) at.current = Math.min(reel.len, at.current + dt)
      if (w.play && buf && !node && at.current < reel.len - .1) { node = ac.createBufferSource(); node.buffer = buf; node.connect(vol); node.start(0, at.current); void ac.resume() } if (!w.play && node) quiet(); vol.gain.value = w.tune ? 1 : 0
      if (w.play && at.current >= reel.len) { quiet(); setPlay(false); setOver(true) }
      p.sync(at.current, w.play); const e = cv.current!; paintReel(c, e.width, e.height, reel, Math.min(at.current, reel.len - .4), (a, b) => { const f = p.frame(a, b); if (f?.src instanceof HTMLVideoElement && 'requestVideoFrameCallback' in f.src && !observed.has(f.src)) { observed.add(f.src); f.src.requestVideoFrameCallback(() => { performance.mark('reel-video-frame-decoded'); window.__diveReelBench?.({ type: 'video-frame', at: performance.now() }) }) } return f }); if (window.__diveReelBench && !window.__diveReelBench.painted) { performance.mark('reel-canvas-first-paint'); window.__diveReelBench({ type: 'paint', at: performance.now(), scene: reel.scenes[0]?.kind }); window.__diveReelBench.painted = true } bar.current?.style.setProperty('--p', `${at.current / reel.len * 100}%`); raf = requestAnimationFrame(tick)
    }
    const jump = (e: Event) => { at.current = (e as CustomEvent<number>).detail * reel.len; quiet(); setOver(false) }; addEventListener('reel-jump', jump)
    void Promise.all([p.ready(reel.scenes[1]?.t0 ?? 0), Promise.race([mine.catch(() => {}), new Promise(f => setTimeout(f, 3000))])]).then(() => { if (ok) { setPlay(true); raf = requestAnimationFrame(tick) } })
    return () => { ok = false; cancelAnimationFrame(raf); removeEventListener('reel-jump', jump); quiet(); p.close(); void ac.close() }
  }, [reel, ready])
  const jump = (k: number) => dispatchEvent(new CustomEvent('reel-jump', { detail: k })), toggle = () => { if (over) { jump(0); setPlay(true) } else setPlay(!play) }, change = (f: () => void) => { stop.current?.abort(); setSave(null); setOut(null); setBad(false); f() }
  const make = async () => { if (!reel) return; const exportStart = performance.now(); window.__diveReelBench?.({ type: 'export-start', at: exportStart }); setPlay(false); setBad(false); setSave(0); const a = stop.current = new AbortController(), awake = await navigator.wakeLock?.request('screen').catch(() => null); try { const f = await film(reel, shape, tune ? await song.current : null, setSave, a.signal); if (!a.signal.aborted) { window.__diveReelBench?.({ type: 'export-end', ms: performance.now() - exportStart, bytes: f.blob.size, mime: f.blob.type }); setOut(f) } } catch (e) { window.__diveReelBench?.({ type: (e as Error).name === 'AbortError' ? 'export-cancel' : 'export-error', ms: performance.now() - exportStart }); if ((e as Error).name !== 'AbortError') { console.warn('film', e); setBad(true) } } void awake?.release(); if (stop.current === a) setSave(null) }
  const file = out && new File([out.blob], `${story.title.normalize('NFKD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'diveglobe'}.${out.ext}`, { type: out.blob.type.split(';')[0] }), canShare = !!file && !!navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches
  const keep = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(file!); a.download = file!.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000) }
  const [W, H] = SIZE[shape], wait = !src || (!!reel && !ready)
  return <dialog ref={dlg} tabIndex={-1} className={`cine ${shape}`} onClose={e => { if (e.target === dlg.current) s.set({ reel: null }) }} aria-label={`${t('reelT')}: ${story.title}`}>
    <button className="icon out" onClick={() => dlg.current?.close()} aria-label={t('close')}><X /></button>
    {wait ? <div className="cut"><div className="fan2" aria-hidden="true">{pics.filter(m => m.thumb).slice(0, 5).map((m, i) => <img key={m.id} src={thumbUrl(m.thumb!)} alt="" style={{ rotate: `${(i - 2) * 7}deg`, animationDelay: `${i * .12}s` }} />)}</div><p className="say big" role="status">{t('reelCut')}</p><progress max={pics.length} value={n} /></div>
      : !reel ? <div className="cut"><Hand sign="down" size={110} /><p className="say big">{t('reelNone')}</p><button className="btn primary" onClick={() => dlg.current?.close()}>{t('close')}</button></div>
      : <><div className="screen"><canvas ref={cv} width={W * 2 / 3} height={H * 2 / 3} onClick={toggle} role="img" aria-label={story.title} />{over && save === null && <button className="btn primary replay2" onClick={toggle}><Play fill="currentColor" />{t('again')}</button>}</div>
        <footer>
          {save !== null ? <div className="dev"><p role="status">{t('reelMaking')} <b>{Math.round(save * 100)} %</b></p><progress max={1} value={save} /><button className="btn" onClick={() => change(() => {})}>{t('cancel')}</button></div>
            : <><div className="deck"><button className="icon go1" onClick={toggle} aria-label={t(play ? 'pause' : 'resume')}>{play ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}</button><input className="reelbar" type="range" min={0} max={1000} step={Math.round(BEAT * 1000 / reel.len)} defaultValue={0} ref={bar as any} aria-label={t('seekDive')} onChange={e => jump(+e.target.value / 1000)} />
                <button className="icon" aria-pressed={tune} onClick={() => change(() => setTune(!tune))} aria-label={t('reelMusic')} title={t('reelMusic')}>{tune ? <Volume2 /> : <VolumeX />}</button><button className="icon" onClick={() => change(() => setShape(shape === 'tall' ? 'wide' : 'tall'))} aria-label={t(shape === 'tall' ? 'reelWide' : 'reelTall')} title={t(shape === 'tall' ? 'reelWide' : 'reelTall')}><Smartphone style={{ rotate: shape === 'tall' ? '90deg' : '0deg' }} /></button></div>
              {bad && <p className="msg" role="alert">{t('reelBad')}</p>}
              <div className="row">{out ? <>{canShare && <button className="btn primary" onClick={() => void navigator.share({ files: [file!] }).catch(() => {})}><Share2 />{t('reelShare')}</button>}<button className={`btn ${canShare ? '' : 'primary'}`} onClick={keep}><Download />{t('reelKeep')}</button></> : <button className="btn primary" onClick={() => void make()}><Clapperboard />{t('reelSave')}</button>}<button className="btn" onClick={() => change(() => setCut(cut + 1))}><Shuffle />{t('reelOther')}</button></div></>}
        </footer></>}
  </dialog>
}
