import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { Check, Clapperboard, MapPin, X } from 'lucide-react'
import { animalCut } from '../lib/cuts'
import { useStore, useT } from '../store'
import { collect, hash, keyOf, pack, proof, RARE, rarity, type Got } from '../lib/cards'
import { commonName, type Fauna, type Species } from '../lib/data'
import type { Dive, Media, Site } from '../types'
import { Hand } from './Gear'
import { useSpecies } from './Species'
import { kind, kindOf, paint, palette } from '../lib/critters'

const large = (u: string, s: 'small' | 'medium') => u.replace(/square\./, s + '.')
/** Lo que tienes, por animal. Vacío hasta que carga el índice de especies. Con `media` (las tuyas) se sabe cuáles están verificados. */
export function useCards(dives: Dive[], media?: Media[]): Map<string, Got> { const { ready, find } = useSpecies(); return useMemo(() => ready ? collect(dives, find, media && proof(media, find)) : new Map(), [dives, media, ready]) }
/** Tus cromos, con los verificados a color. */
export const useMine = () => { const dives = useStore(s => s.dives), media = useStore(s => s.media); return useCards(dives, media) }

/** Sin foto de uso libre, el animal va dibujado. */
function Sketch({ sp }: { sp: Species }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => { const v = ref.current!, c = v.getContext('2d')!, k = kindOf(sp), q = kind(k), g = c.createLinearGradient(0, 0, 0, 300); g.addColorStop(0, '#35c3c9'); g.addColorStop(1, '#064f7c'); c.fillStyle = g; c.fillRect(0, 0, 240, 300); if (q.floor) { c.fillStyle = '#e2cf9a'; c.fillRect(0, 205, 240, 95) } c.translate(120, q.floor ? 218 : 140); c.scale(1.75, 1.75); paint(c, k, palette(sp, k), 1) }, [sp])
  return <canvas ref={ref} width={240} height={300} />
}

/** La cara del cromo. Sin ver, en los azules del fondo; visto, a todo color; visto sin foto ni vídeo tuyo (`raw`), en blanco y negro.
 *  La rareza cambia el marco: cuanto más raro, más se nota. */
export function Face({ sp, n = 0, big, plain, raw }: { sp: Species; n?: number; big?: boolean; plain?: boolean; raw?: boolean }) {
  const lang = useStore(s => s.lang), t = useT(), c = commonName(sp, lang), name = c ?? sp.sci, [bad, setBad] = useState(false)
  return <span className={`cromo r${rarity(sp)} ${n || plain ? 'got' : 'miss'} ${big ? 'big' : ''} ${raw ? 'raw' : ''}`}>
    {raw && <span className="rawtag">{t('rawTag')}</span>}
    <span className="ph">{sp.photo && !bad ? <><img className="bg" src={large(sp.photo, big ? 'medium' : 'small')} alt="" loading={big ? 'eager' : 'lazy'} draggable={false} aria-hidden="true" /><img className="whole" src={large(sp.photo, big ? 'medium' : 'small')} onError={() => setBad(true)} alt="" loading={big ? 'eager' : 'lazy'} draggable={false} /></> : <Sketch sp={sp} />}</span>
    {rarity(sp) === 4 && <i className="foil" aria-hidden="true" />}
    <span className="nm"><span className="rk">{t(RARE[rarity(sp)])}</span><b style={{ '--l': Math.max(...name.split(/[\s-]/).map(w => w.length)) } as CSSProperties}>{name}</b>{big && c && <em>{sp.sci}</em>}</span>
    {n > 1 && <span className="xn">×{n}</span>}
  </span>
}

export function CardButton({ sp, n, site, marked, onMark, delay, raw }: { sp: Species; n?: number; site?: Site; marked?: boolean; onMark?: () => void; delay?: number; raw?: boolean }) {
  const set = useStore(s => s.set), lang = useStore(s => s.lang), t = useT()
  return <li className={delay === undefined ? '' : 'deal'} style={delay === undefined ? undefined : { animationDelay: `${delay}ms` }}>
    <button className="cbtn" onClick={() => set({ card: { sp, site, marked, onMark } })} aria-label={`${commonName(sp, lang) ?? sp.sci}, ${t(RARE[rarity(sp)])}${n ? raw ? `. ${t('rawTag')}` : '' : `. ${t('notYet')}`}`}><Face sp={sp} n={n} raw={raw} /></button></li>
}

/** El sobre de un punto: cerrado, con su ola y su tira para rasgar. */
const Envelope = ({ name }: { name: string }) => <svg className="env" viewBox="0 0 220 250" aria-hidden="true">
  <path d="M14 40 24 28 34 40 44 28 54 40 64 28 74 40 84 28 94 40 104 28 114 40 124 28 134 40 144 28 154 40 164 28 174 40 184 28 194 40 206 28V238L196 226 186 238 176 226 166 238 156 226 146 238 136 226 126 238 116 226 106 238 96 226 86 238 76 226 66 238 56 226 46 238 36 226 26 238 14 226Z" fill="#ff5126" stroke="#0b1a20" strokeWidth="7" strokeLinejoin="round" />
  <path d="M17.500 150C50 132 76 132 110 150S170 168 202.500 150V224L196 217 186 229 176 217 166 229 156 217 146 229 136 217 126 229 116 217 106 229 96 217 86 229 76 217 66 229 56 217 46 229 36 217 26 229 17.500 220Z" fill="#ffd426" />
  <path d="M17 58H203" stroke="#0b1a20" strokeWidth="4" strokeDasharray="8 8" />
  <g fill="none" stroke="#0b1a20" strokeLinecap="round" strokeLinejoin="round"><path d="M62 116C78 88 122 84 148 108L174 88C167 106 167 118 174 136L148 118C122 144 78 142 62 116Z" fill="#f1fbf8" strokeWidth="7" /><path d="M126 100C132 110 132 118 126 128" strokeWidth="5" /></g><circle cx="86" cy="110" r="6" fill="#0b1a20" />
  <text x="110" y="198" textAnchor="middle" textLength={Math.min(168, name.length * 13)} lengthAdjust="spacingAndGlyphs">{name.length > 24 ? name.slice(0, 23) + '…' : name}</text></svg>

export function Pack({ site, fauna, have, marked, onMark }: { site: Site; fauna: Fauna; have: Map<string, unknown>; marked: Set<string>; onMark: (s: Species) => void }) {
  const t = useT(), lang = useStore(s => s.lang), got = useMine()
  const mem = `pack:${site.id}`, [seed, setSeed] = useState<number | null>(() => { const v = sessionStorage.getItem(mem); return v ? +v : null }), [frozen, setFrozen] = useState(have)
  const list = useMemo(() => seed === null ? [] : pack(fauna.list, frozen, seed), [fauna, seed, frozen])
  const open = () => { const v = seed === null ? hash(site.id + new Date().toISOString().slice(0, 10)) : seed + 1; try { sessionStorage.setItem(mem, String(v)) } catch { /* modo privado */ } setFrozen(have); setSeed(v); dispatchEvent(new Event('dg-pack')) }
  const mine = fauna.list.filter(x => got.has(keyOf(x.sp))).length
  return <>
    <h3>{t('packT')}</h3>
    {seed === null ? <button className="sealed" onClick={open}><Envelope name={site.name} /><span className="btn primary">{t('packOpen')}</span></button>
      : <ul className="cards" key={seed}>{list.map((sp, i) => <CardButton key={sp.id} sp={sp} n={got.get(keyOf(sp))?.n} raw={got.get(keyOf(sp))?.ok === false} site={site} marked={marked.has(keyOf(sp))} onMark={() => onMark(sp)} delay={i * 70} />)}</ul>}
    <p>{t('packHint')}</p>
    <div className="row bar"><p className="say">{t('packHave')} <b>{mine.toLocaleString(lang)}</b> {t('packOf')} {fauna.list.length.toLocaleString(lang)} {t('packHere')}.</p>{seed !== null && fauna.list.length > 9 && <button className="btn" onClick={open}>{t('packNew')}</button>}</div>
  </>
}

/** Un cromo en la mano: se inclina con el dedo o el ratón y el brillo lo sigue. */
function Held({ sp, n, plain, raw }: { sp: Species; n?: number; plain?: boolean; raw?: boolean }) {
  const ref = useRef<HTMLDivElement>(null), tilt = (x: number, y: number) => { const e = ref.current; if (!e) return; e.style.setProperty('--rx', `${(.5 - y) * 22}deg`); e.style.setProperty('--ry', `${(x - .5) * 26}deg`); e.style.setProperty('--fx', `${x * 100}%`); e.style.setProperty('--fy', `${y * 100}%`) }
  const move = (e: PointerEvent) => { const r = e.currentTarget.getBoundingClientRect(); tilt((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height) }
  return <div className="held" ref={ref} onPointerMove={move} onPointerLeave={() => tilt(.5, .5)}><Face sp={sp} n={n} big plain={plain} raw={raw} /></div>
}

export function CardView() {
  const s = useStore(), t = useT(), { sp, site, marked, onMark } = s.card!, ref = useRef<HTMLDialogElement>(null), got = useMine().get(keyOf(sp)), { find } = useSpecies()
  useEffect(() => { ref.current?.showModal() }, [])
  const shut = () => s.set({ card: null }), day = (d: string) => new Date(d.slice(0, 10) + 'T12:00').toLocaleDateString(s.lang, { day: 'numeric', month: 'long', year: 'numeric' })
  const pals = useMemo(() => s.friends.filter(f => f.dives.some(d => d.species.some(n => keyOf(find(n)) === keyOf(sp)))).map(f => f.name), [s.friends, sp])
  const seek = () => { shut(); s.set({ reef: null }); s.open(null); void s.seek(sp).catch(() => {}) }
  return <dialog ref={ref} className="hand-card" onClose={shut} onClick={e => { if (e.target === ref.current) ref.current?.close() }} aria-label={commonName(sp, s.lang) ?? sp.sci}>
    <button className="icon shut2" onClick={() => ref.current?.close()} aria-label={t('close')}><X /></button>
    <Held sp={sp} n={got?.n} raw={got?.ok === false} />
    <div className="tell">
      {got?.ok === false && <p className="msg rawmsg">{t('rawHint')}</p>}
      {got ? <p className="say">{t('timesSeen')} <b>{got.n}</b> {t(got.n === 1 ? 'time1' : 'times')}. {t('firstAt')}: <button className="link" onClick={() => { shut(); s.set({ reef: null }); s.openDive(got.first.id) }}>{[got.first.name || undefined, day(got.first.date)].filter(Boolean).join(', ')}</button></p> : <p className="say">{t('notYet')}</p>}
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
