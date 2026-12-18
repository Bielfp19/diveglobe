import { ambiguousCard } from '../lib/cardGroups'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type SyntheticEvent } from 'react'
import { Check, Clapperboard, MapPin, RotateCw, X } from 'lucide-react'
import { factsOf, size, tipsAbout, weight, wikiOf, type Facts, type Wiki } from '../lib/about'
import { animalCut } from '../lib/cuts'
import { corsUrl, edgesOf, readable } from '../lib/edges'
import { useStore, useT } from '../store'
import { collect, hash, keyOf, logged, mission, proof, QUEST, questy, RARE, rarity, type Got } from '../lib/cards'
import { commonName, faunaFor, type Fauna, type Species } from '../lib/data'
import { tipFor } from '../lib/tips'
import { Band } from './Panel'
import type { Dive, Media, Site } from '../types'
import { Hand } from './Gear'
import { useSpecies } from './Species'
import { kind, kindOf, paint, palette } from '../lib/critters'

const large = (u: string, s: 'small' | 'medium') => u.replace(/square\./, s + '.')
/** Lo que tienes, por animal. Vacío hasta que carga el índice de especies. Con `media` (las tuyas) se sabe cuáles están verificados. */
export function useCards(dives: Dive[], media?: Media[]): Map<string, Got> { const { ready, find } = useSpecies(), lent = useStore(s => s.lent); return useMemo(() => ready ? collect(dives, find, media && proof(media, find, { dives, lent })) : new Map(), [dives, media, ready, lent]) }
/** Tus cromos, con los verificados a color. */
export const useMine = () => { const dives = useStore(s => s.dives), media = useStore(s => s.media); return useCards(dives, media) }

/** Sin foto de uso libre, el animal va dibujado. */
function Sketch({ sp }: { sp: Species }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => { const v = ref.current!, c = v.getContext('2d')!, k = kindOf(sp), q = kind(k), g = c.createLinearGradient(0, 0, 0, 300); g.addColorStop(0, '#35c3c9'); g.addColorStop(1, '#064f7c'); c.fillStyle = g; c.fillRect(0, 0, 240, 300); if (q.floor) { c.fillStyle = '#e2cf9a'; c.fillRect(0, 205, 240, 95) } c.translate(120, q.floor ? 218 : 140); c.scale(1.75, 1.75); paint(c, k, palette(sp, k), 1) }, [sp])
  return <canvas ref={ref} width={240} height={300} />
}

/** La foto entera, para que no se pierda ni la cabeza ni la cola. Lo que sobra alrededor se pinta con los colores
 *  de sus propios bordes, y los bordes de la foto se funden con ellos: parece que el fondo sigue. */
function Photo({ src, eager, onBad }: { src: string; eager: boolean; onBad: () => void }) {
  const [cors, setCors] = useState(() => readable(src)), [fit, setFit] = useState<{ wide: boolean; fill: string | null } | null>(null), ref = useRef<HTMLImageElement>(null)
  const fill = (img: HTMLImageElement) => {
    if (!img.naturalWidth) return
    const box = img.parentElement?.getBoundingClientRect(), hole = box && box.height ? box.width / box.height : .9, wide = img.naturalWidth / img.naturalHeight >= hole
    setFit({ wide, fill: cors ? edgesOf(img, wide) : null })
  }
  // de la caché puede llegar ya cargada, antes de escuchar
  useEffect(() => { const i = ref.current; if (i?.complete) fill(i) }, [cors])
  return <>
    <i className="phfill" style={fit?.fill ? { background: fit.fill } : undefined} aria-hidden="true" />
    <img ref={ref} key={cors ? 'c' : 'n'} className={`whole ${fit ? fit.wide ? 'w' : 't' : ''}`} src={cors ? corsUrl(src) : src} crossOrigin={cors ? 'anonymous' : undefined} onLoad={(e: SyntheticEvent<HTMLImageElement>) => fill(e.currentTarget)}
      onError={() => { if (cors) setCors(false); else onBad() }} alt="" loading={eager ? 'eager' : 'lazy'} draggable={false} />
  </>
}

/** La cara del cromo. Sin ver, en los azules del fondo; visto, a todo color; visto sin foto ni vídeo tuyo (`raw`), en blanco y negro.
 *  La rareza cambia el marco: cuanto más raro, más se nota. */
export function Face({ sp, n = 0, big, plain, raw }: { sp: Species; n?: number; big?: boolean; plain?: boolean; raw?: boolean }) {
  const lang = useStore(s => s.lang), t = useT(), c = commonName(sp, lang), name = c ?? sp.sci, [bad, setBad] = useState(false)
  const src = sp.photo && large(sp.photo, big ? 'medium' : 'small')
  return <span className={`cromo r${rarity(sp)} ${n || plain ? 'got' : 'miss'} ${big ? 'big' : ''} ${raw ? 'raw' : ''}`}>
    {raw && <span className="rawtag">{t('rawTag')}</span>}
    <span className="ph">{src && !bad ? <Photo key={src} src={src} eager={!!big} onBad={() => setBad(true)} /> : <Sketch sp={sp} />}</span>
    {rarity(sp) === 4 && <i className="foil" aria-hidden="true" />}
    <span className="nm"><span className="rk">{t(RARE[rarity(sp)])}</span><b style={{ '--l': Math.max(...name.split(/[\s-]/).map(w => w.length)) } as CSSProperties}>{name}</b>{(big || ambiguousCard(sp, lang)) && c && <em>{sp.sci}</em>}</span>
    {n > 1 && <span className="xn">×{n}</span>}
  </span>
}

export function CardButton({ sp, n, site, marked, onMark, delay, raw, found, quest }: { sp: Species; n?: number; site?: Site; marked?: boolean; onMark?: () => void; delay?: number; raw?: boolean; found?: boolean; quest?: boolean }) {
  const set = useStore(s => s.set), lang = useStore(s => s.lang), t = useT()
  return <li className={delay === undefined ? '' : 'deal'} style={delay === undefined ? undefined : { animationDelay: `${delay}ms` }}>
    <button className="cbtn" onClick={() => set({ card: { sp, site, marked, onMark, quest } })} aria-label={`${commonName(sp, lang) ?? sp.sci}, ${t(RARE[rarity(sp)])}${n ? raw ? `. ${t('rawTag')}` : '' : `. ${t('notYet')}`}`}><Face sp={sp} n={n} raw={raw} /></button>{found && <i className="foundst" aria-hidden="true">{t('questFound')}</i>}</li>
}

/** El sobre de un punto: cerrado, con su ola y su tira para rasgar. */
export const Envelope = ({ name }: { name: string }) => <svg className="env" viewBox="0 0 220 250" aria-hidden="true">
  <path d="M14 40 24 28 34 40 44 28 54 40 64 28 74 40 84 28 94 40 104 28 114 40 124 28 134 40 144 28 154 40 164 28 174 40 184 28 194 40 206 28V238L196 226 186 238 176 226 166 238 156 226 146 238 136 226 126 238 116 226 106 238 96 226 86 238 76 226 66 238 56 226 46 238 36 226 26 238 14 226Z" fill="#ff5126" stroke="#0b1a20" strokeWidth="7" strokeLinejoin="round" />
  <path d="M17.500 150C50 132 76 132 110 150S170 168 202.500 150V224L196 217 186 229 176 217 166 229 156 217 146 229 136 217 126 229 116 217 106 229 96 217 86 229 76 217 66 229 56 217 46 229 36 217 26 229 17.500 220Z" fill="#ffd426" />
  <path d="M17 58H203" stroke="#0b1a20" strokeWidth="4" strokeDasharray="8 8" />
  <g fill="none" stroke="#0b1a20" strokeLinecap="round" strokeLinejoin="round"><path d="M62 116C78 88 122 84 148 108L174 88C167 106 167 118 174 136L148 118C122 144 78 142 62 116Z" fill="#f1fbf8" strokeWidth="7" /><path d="M126 100C132 110 132 118 126 128" strokeWidth="5" /></g><circle cx="86" cy="110" r="6" fill="#0b1a20" />
  <text x="110" y="198" textAnchor="middle" textLength={Math.min(168, name.length * 13)} lengthAdjust="spacingAndGlyphs">{name.length > 24 ? name.slice(0, 23) + '…' : name}</text></svg>

/** Una frase para bucear mejor: respeto al fondo o una curiosidad. La misma semilla, la misma frase. */
export function Tip({ seed, kind }: { seed: number; kind?: 'r' | 'f' }) {
  const t = useT(), lang = useStore(s => s.lang), x = tipFor(seed, kind)
  return <p className={`tip ${x[0]}`}><b>{t(x[0] === 'r' ? 'tipRespect' : 'tipFact')}</b> {x[lang === 'ca' ? 1 : lang === 'es' ? 2 : 3]}</p>
}

const QK = (id: string) => `mission:${id}`
/** El sobre de un punto para un día, abierto antes de bucear: todavía no es de ninguna inmersión. */
const SK = (siteId: string, day: string) => `mission:${siteId}@${day}`
const read = (k: string): string[] | null => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null } catch { return null } }
const keep = (k: string, l: string[]) => { try { localStorage.setItem(k, JSON.stringify(l)) } catch { /* modo privado: se ve igual, solo que no se recuerda */ } dispatchEvent(new Event('dg-pack')) }
/** La misión de una inmersión (los nombres científicos), o null si no hay sobre abierto en este aparato: el suyo o, si no, el que se
 *  abrió en la ficha del punto ese mismo día, que es de la primera inmersión que se apunte o se suba allí con esa fecha. */
export const questOf = (d: Pick<Dive, 'id' | 'siteId' | 'date'>): string[] | null => read(QK(d.id)) ?? (d.siteId ? read(SK(d.siteId, d.date.slice(0, 10))) : null)
const today = () => { const d = new Date(), p = (n: number) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` }

/** El sobre de una inmersión: seis animales del punto para buscar abajo. Los que se apuntan en la inmersión (a mano o reconocidos
 *  en tus fotos y vídeos) quedan sellados como «trobat»; los seis, misión completa. Al abrirlo se guarda tal cual: no cambia después. */
export function Mission({ dive, site, onUpload }: { dive: Dive; site: Site; /** Desde la ficha del punto: ir a la inmersión para subirla. */ onUpload?: () => void }) {
  const t = useT(), s = useStore(), { find, ready } = useSpecies(), got = useMine()
  const [fauna, setFauna] = useState<Fauna | null>(null), [list, setList] = useState<string[] | null>(() => questOf(dive))
  useEffect(() => { setList(questOf(dive)); const re = () => setList(questOf(dive)); addEventListener('dg-pack', re); return () => removeEventListener('dg-pack', re) }, [dive.id, dive.siteId, dive.date])
  useEffect(() => { const c = new AbortController(); faunaFor(site, s.lang, c.signal).then(setFauna).catch(() => {}); return () => c.abort() }, [site.id, s.lang])
  const deck = useMemo(() => fauna ? mission(fauna.list, hash(dive.id)) : [], [fauna, dive.id])
  const done = logged(dive, s.media), cards = list && ready ? list.map(n => find(n)) : deck, seen = new Set(done ? dive.species.map(n => keyOf(find(n))) : []), found = cards.filter(sp => seen.has(keyOf(sp)))
  if (!list && (deck.length < QUEST || !questy(site))) return null
  const open = () => { const l = deck.map(x => x.sci); keep(QK(dive.id), l); setList(l) }
  const mark = (sp: Species) => { const k = keyOf(sp); void s.saveDives([{ ...dive, species: seen.has(k) ? dive.species.filter(n => keyOf(find(n)) !== k) : [...dive.species, sp.sci] }]) }
  const full = !!list && found.length === cards.length, now = dive.date.slice(0, 10) >= today()
  return <Band k={3} className={`packb quest ${full ? 'full' : ''}`}>
    <h3>{t('questT')} {list && <small>{found.length}/{cards.length}</small>}</h3>
    {!list ? <button className="sealed" onClick={open}><Envelope name={site.name} /><span className="btn primary">{t('packOpen')}</span></button>
      : <ul className="cards" key={list.join()}>{cards.map((sp, i) => <CardButton key={sp.sci} sp={sp} n={got.get(keyOf(sp))?.n} raw={got.get(keyOf(sp))?.ok === false} site={site} marked={seen.has(keyOf(sp))} onMark={done ? () => mark(sp) : undefined} delay={i * 70} found={seen.has(keyOf(sp))} quest />)}</ul>}
    <p className={full ? 'say' : ''}>{!list ? t(now ? 'questHint' : 'questPast') : full ? t('questFull') : !done ? t('questLock') : t(found.length ? 'questLeft' : 'questNone')}</p>
    {list && !done && onUpload && <button className="btn primary" onClick={onUpload}>{t('questUp')}</button>}
    <Tip seed={hash(dive.id)} />
  </Band>
}

/** El sobre del punto para hoy, antes de bucear: se abre en la misma ficha y enseña sus seis cromos. No crea ni cuenta ninguna
 *  inmersión. La primera que se apunte o se suba aquí con la fecha de hoy se lo queda, y entonces se marcan los que se encontraron. */
export function SiteQuest({ site, fauna, lead, onLog }: { site: Site; fauna: Fauna; /** Cuántas especies se han visto aquí. */ lead: React.ReactNode; onLog: () => void }) {
  const t = useT(), { find, ready } = useSpecies(), got = useMine(), day = today(), k = SK(site.id, day)
  const [list, setList] = useState<string[] | null>(() => read(k))
  useEffect(() => setList(read(k)), [k])
  const deck = useMemo(() => mission(fauna.list, hash(site.id + day)), [fauna, site.id, day])
  if (!questy(site) || (!list && deck.length < QUEST)) return null
  if (!list) return <Band k={3} className="packb gohere">
    <div className="gh"><Envelope name={site.name} /><div><h3>{t('hereT')}</h3><p>{t('hereHint')}</p>{lead}
      <button className="btn primary" onClick={() => { const l = deck.map(x => x.sci); keep(k, l); setList(l) }}>{t('hereGo')}</button></div></div>
    <Tip seed={hash(site.id + day)} kind="r" />
  </Band>
  const cards = ready ? list.map(n => find(n)) : deck
  return <Band k={3} className="packb quest">
    <h3>{t('questT')}</h3>
    <ul className="cards" key={list.join()}>{cards.map((sp, i) => <CardButton key={sp.sci} sp={sp} n={got.get(keyOf(sp))?.n} raw={got.get(keyOf(sp))?.ok === false} site={site} delay={i * 70} quest />)}</ul>
    <p>{t('questWait')}</p>
    <button className="btn primary" onClick={onLog}>{t('questUp')}</button>
    <Tip seed={hash(site.id + day)} />
  </Band>
}

/** Un cromo en la mano: se inclina con el dedo o el ratón y el brillo lo sigue. */
function Held({ sp, n, plain, raw }: { sp: Species; n?: number; plain?: boolean; raw?: boolean }) {
  const ref = useRef<HTMLDivElement>(null), tilt = (x: number, y: number) => { const e = ref.current; if (!e) return; e.style.setProperty('--rx', `${(.5 - y) * 22}deg`); e.style.setProperty('--ry', `${(x - .5) * 26}deg`); e.style.setProperty('--fx', `${x * 100}%`); e.style.setProperty('--fy', `${y * 100}%`) }
  const move = (e: PointerEvent) => { const r = e.currentTarget.getBoundingClientRect(); tilt((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height) }
  return <div className="held" ref={ref} onPointerMove={move} onPointerLeave={() => tilt(.5, .5)}><Face sp={sp} n={n} big plain={plain} raw={raw} /></div>
}

const clip = (s: string, n = 560) => { if (s.length <= n) return s; const cut = s.slice(0, n), dot = cut.lastIndexOf('. '); return (dot > n * .5 ? cut.slice(0, dot + 1) : cut.replace(/\s+\S*$/, '') + '…') }
const LANGS = { ca: ['en català', 'en catalán', 'in Catalan'], es: ['en castellà', 'en castellano', 'in Spanish'], en: ['en anglès', 'en inglés', 'in English'] } as const

/** El dorso: qué es, cómo es y alguna curiosidad. La descripción de la Wikipedia y la ficha de FishBase se guardan al verlas. */
function Back({ sp }: { sp: Species }) {
  const t = useT(), lang = useStore(s => s.lang), [f, setF] = useState<Facts | null | undefined>(), [w, setW] = useState<Wiki | null | undefined>()
  useEffect(() => {
    let on = true; const c = new AbortController(); setF(undefined); setW(undefined)
    void factsOf(sp).then(x => { if (on) setF(x) }); wikiOf(sp, lang, c.signal).then(x => { if (on) setW(x) }, () => { if (on) setW(null) })
    return () => { on = false; c.abort() }
  }, [sp.sci, lang])
  const rows: [string, string][] = [], li = lang === 'ca' ? 0 : lang === 'es' ? 1 : 2
  if (f?.len) rows.push([t('fLen'), size(f.len, lang)]); if (f?.kg) rows.push([t('fKg'), weight(f.kg, lang)])
  if (f?.depth) rows.push([t('fDepth'), f.depth[0] === f.depth[1] ? `${f.depth[1]} m` : `${f.depth[0]}–${f.depth[1].toLocaleString(lang)} m`]); if (f?.age) rows.push([t('fAge'), `${f.age} ${t('fYears')}`])
  if (f?.zone) rows.push([t('fZone'), t(`z_${f.zone}`)]); if (f?.water && f.water !== 's') rows.push([t('fWater'), [...f.water].map(c => t(`w_${c as 's' | 'b' | 'f'}`)).join(', ')])
  const tips = tipsAbout(sp), name = commonName(sp, lang) ?? sp.sci
  return <div className={`cback r${rarity(sp)}`}><div className="in">
    <h3>{name}</h3><em className="sci">{sp.sci}</em>
    {w === undefined ? <p className="note" role="status">{t('loading')}</p> : w ? <p className="wk">{clip(w.text)}{w.lang !== lang && <small> ({LANGS[w.lang][li]})</small>}</p> : <p className="note">{t('noWiki')}</p>}
    {rows.length > 0 && <dl className="facts2">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
    {(f?.iucn || f?.risk) && <p className="chips">{f?.iucn && <span className={`iucn ${f.iucn}`}>{t('iucnT')}: {t(`iucn_${f.iucn as 'LC'}`)}</span>}{f?.risk && <span className="risk">{t(`risk_${f.risk}`)}</span>}</p>}
    {tips.map(x => <p key={x[1]} className={`tip ${x[0]}`}><b>{t(x[0] === 'r' ? 'tipRespect' : 'tipFact')}</b> {x[li + 1]}</p>)}
    <p className="by">{w && <><a href={w.url} target="_blank" rel="noreferrer">Wikipedia</a> (CC BY-SA)</>}{w && f && ' · '}{f?.id && <><a href={`https://www.${f.db === 'slb' ? 'sealifebase' : 'fishbase'}.se/summary/${f.id}`} target="_blank" rel="noreferrer">{f.db === 'slb' ? 'SeaLifeBase' : 'FishBase'}</a> (CC BY-NC)</>}</p>
  </div></div>
}

export function CardView() {
  const s = useStore(), t = useT(), { sp, site, marked, onMark, quest } = s.card!, ref = useRef<HTMLDialogElement>(null), got = useMine().get(keyOf(sp)), { find } = useSpecies(), [back, setBack] = useState(false)
  useEffect(() => { ref.current?.showModal() }, [])
  useEffect(() => { setBack(false) }, [sp.sci])
  const shut = () => s.set({ card: null }), day = (d: string) => new Date(d.slice(0, 10) + 'T12:00').toLocaleDateString(s.lang, { day: 'numeric', month: 'long', year: 'numeric' })
  const pals = useMemo(() => s.friends.filter(f => f.dives.some(d => d.species.some(n => keyOf(find(n)) === keyOf(sp)))).map(f => f.name), [s.friends, sp])
  const seek = () => { shut(); s.set({ reef: null }); s.open(null); void s.seek(sp).catch(() => {}) }
  return <dialog ref={ref} className="hand-card" onClose={shut} onClick={e => { if (e.target === ref.current) ref.current?.close() }} aria-label={commonName(sp, s.lang) ?? sp.sci}>
    <button className="icon shut2" onClick={() => ref.current?.close()} aria-label={t('close')}><X /></button>
    {back ? <Back sp={sp} /> : <Held sp={sp} n={got?.n} raw={got?.ok === false} plain={quest} />}
    <div className="tell">
      {quest && !got && <p className="say">{t('questLook')}</p>}
      <button className={`btn flipb ${quest && !back && !onMark ? 'primary' : ''}`} onClick={() => setBack(!back)} aria-pressed={back}><RotateCw />{t(back ? 'cardFront' : quest ? 'questInfo' : 'cardFlip')}</button>
      {got?.ok === false && <p className="msg rawmsg">{t('rawHint')}</p>}
      {got ? <p className="say">{t('timesSeen')} <b>{got.n}</b> {t(got.n === 1 ? 'time1' : 'times')}. {t('firstAt')}: <button className="link" onClick={() => { shut(); s.set({ reef: null }); s.openDive(got.first.id) }}>{[got.first.name || undefined, day(got.first.date)].filter(Boolean).join(', ')}</button></p> : !quest && <p className="say">{t('notYet')}</p>}
      {pals.length > 0 && <p>{t('alsoHas')}: <b>{pals.join(', ')}</b>.</p>}
      <div className="row">{onMark && <button className={`btn ${marked ? '' : 'primary'}`} onClick={() => { onMark(); ref.current?.close() }}>{marked ? <Check /> : <Hand sign="ok" />}{t(marked ? 'remove' : 'addSeen')}</button>}
        {sp.id > 0 && <button className="btn" onClick={seek}><MapPin />{t('whereSeen')}</button>}
        {s.media.some(m => m.seen?.includes(sp.sci)) && <button className="btn" onClick={() => { shut(); s.set({ reef: null, reel: animalCut(s.dives, sp.sci) }) }}><Clapperboard />{t('filmAnimal')}</button>}</div>
      <p className="by">{sp.by && <>{t('byPhoto')}: {sp.by}. </>}{sp.id > 0 && <a href={`https://www.inaturalist.org/taxa/${sp.id}`} target="_blank" rel="noreferrer">iNaturalist</a>}{site ? `. ${t('wildlifeNote')}` : ''}</p>
    </div>
  </dialog>
}

/** Al conseguir un cromo, o al verificarlo: sale del agua y se da la vuelta. Si son muchos, en abanico y el más raro delante.
 *  Los sin verificar salen en blanco y negro y dicen cómo verificarlos. */
export function NewCards() {
  const s = useStore(), t = useT(), ref = useRef<HTMLDialogElement>(null), all = useMemo(() => [...s.fresh].sort((a, b) => +b.ok - +a.ok || rarity(b.sp) - rarity(a.sp)), [s.fresh]), top = all.slice(0, 5), rest = all.length - top.length, best = rarity(all[0].sp)
  useEffect(() => { ref.current?.showModal() }, [])
  const mid = (top.length - 1) / 2, ups = all.every(w => w.up), raw = all.some(w => !w.ok)
  return <dialog ref={ref} className={`won w${best}`} onClose={() => s.set({ fresh: [] })} onClick={e => { if (e.target === ref.current) ref.current?.close() }} aria-labelledby="won-t">
    <h2 id="won-t">{all.length === 1 ? t(ups ? 'cardUp' : 'newCard') : <>{all.length.toLocaleString(s.lang)} {t(ups ? 'cardsUp' : 'newCards')}</>}</h2>
    <ol className={`hand5 n${top.length}`}>{top.map((w, i) => <li key={w.sp.id} style={{ '--i': i - mid, '--z': top.length - i, animationDelay: `${.12 + i * .11}s` } as CSSProperties}><span className="flip"><span className="back" aria-hidden="true" /><Face sp={w.sp} plain big={top.length < 3} raw={!w.ok} />{w.up && <Check className="upmark" aria-label={t('cardUp')} />}</span></li>)}</ol>
    {rest > 0 && <p className="say">{t('andMore')} {rest.toLocaleString(s.lang)} {t('moreWord')}</p>}
    {raw && <p className="note rawnote">{t('rawNew')}</p>}
    <div className="row"><button className="btn primary" autoFocus onClick={() => ref.current?.close()}><Hand sign="ok" />{t('okSaved')}</button><button className="btn" onClick={() => { ref.current?.close(); s.open('album') }}>{t('keep')}</button></div>
  </dialog>
}
