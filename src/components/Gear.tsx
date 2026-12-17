import { useId, type ReactNode, useEffect, useState } from 'react'

/* Todo el equipo está dibujado aquí, con la misma mano: contorno de neopreno, colores planos y puntas redondas. */
const INK = '#0b1a20', TANK = '#ffd426', SMB = '#ff5126'

/** Cristal de una máscara de una sola lente; el hueco de abajo es el de la nariz. */
const GLASS = 'M66 34C126 20 274 20 334 34C362 41 374 66 371 106C368 150 342 184 302 187C270 189 254 176 243 154C233 134 217 126 200 126C183 126 167 134 157 154C146 176 130 189 98 187C58 184 32 150 29 106C26 66 38 41 66 34Z'
export function Mask({ src, children, onBad }: { src?: string; children?: ReactNode; onBad?: () => void }) {
  const id = useId()
  return <svg className="mask" viewBox="0 0 400 232" aria-hidden="true">
    <defs><clipPath id={id}><path d={GLASS} /></clipPath><linearGradient id={id + 'w'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7fe0d6" /><stop offset=".5" stopColor="#1793b5" /><stop offset="1" stopColor="#06365c" /></linearGradient></defs>
    <path d="M-10 78H26M-10 112H26M374 78H410M374 112H410" stroke={INK} strokeWidth="17" /><path d="M-10 95H410" stroke={INK} strokeWidth="34" />
    <path d={GLASS} fill={INK} stroke={INK} strokeWidth="44" strokeLinejoin="round" />
    <path d="M200 128C176 128 160 158 160 190C160 214 176 224 200 224C224 224 240 214 240 190C240 158 224 128 200 128Z" fill={INK} /><path d="M180 204c8 8 32 8 40 0" stroke="#33505c" strokeWidth="5" fill="none" strokeLinecap="round" />
    <path d={GLASS} fill="none" stroke={SMB} strokeWidth="22" strokeLinejoin="round" /><path d={GLASS} fill={`url(#${id}w)`} stroke={INK} strokeWidth="7" />
    <g clipPath={`url(#${id})`}>{src && <image href={src} x="24" y="16" width="352" height="176" preserveAspectRatio="xMidYMid slice" onError={onBad} />}{children}</g>
    <path d="M60 58C76 44 104 42 128 41M50 76C51 71 53 67 55 64" stroke="#fff" strokeWidth="7" strokeLinecap="round" fill="none" opacity=".85" />
    {[4, 372].map(x => <g key={x}><rect x={x} y="76" width="24" height="38" rx="7" fill={TANK} stroke={INK} strokeWidth="5" /><path d={`M${x + 8} 87v16M${x + 16} 87v16`} stroke={INK} strokeWidth="3" strokeLinecap="round" /></g>)}
  </svg>
}

/** Señas de buceo con guante: pulgar abajo, bajamos; pulgar arriba, subimos; OK, todo bien. */
export function Hand({ sign, size = 34 }: { sign: 'down' | 'up' | 'ok'; size?: number }) {
  const fingers = sign === 'ok' ? 'M27 27 24 7M33 27 33 8M38 29 42 13' : 'M18 12h20M18 19h22M18 26h20M19 33h16', thumb = sign === 'ok' ? 'M28 36C20 36 9 33 9 25.500C9 20 14 18 18 20C22 22 22 27 24 31' : 'M17 30C16 35 18 39 18 44', palm = sign === 'ok' ? 'M28 29h9v9h-8z' : 'M15 12h7v20h-7z', cuff = sign === 'ok' ? 'M26 46h15' : 'M6 14v17', rim = sign === 'ok' ? 'M23 46h21' : 'M6 11v23'
  const all = `${fingers}${thumb}`, g = <>
    <path d={rim} stroke={INK} strokeWidth="13" strokeLinecap="butt" /><path d={all + palm} stroke={INK} strokeWidth="11" /><path d={cuff} stroke="#f1fbf8" strokeWidth="7" strokeLinecap="butt" />
    <path d={fingers} stroke={INK} strokeWidth="11" /><path d={palm} fill={TANK} stroke={TANK} strokeWidth="5.500" /><path d={fingers} stroke={TANK} strokeWidth="5.500" />
    <path d={thumb} stroke={INK} strokeWidth="9.500" /><path d={thumb} stroke={TANK} strokeWidth="5.500" /></>
  return <svg className="hand" viewBox="-3 -1 52 52" style={{ width: size, height: size }} fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{sign === 'up' ? <g transform="matrix(1 0 0 -1 0 50)">{g}</g> : g}</svg>
}

/** Boya de superficie: marca dónde empieza la bajada. */
export const Buoy = () => <svg className="buoy" viewBox="0 0 36 96" aria-hidden="true"><path d="M9 18C9 4 27 4 27 18V74H9Z" fill={SMB} stroke={INK} strokeWidth="4" /><path d="M9 34h18M9 48h18" stroke={INK} strokeWidth="3" /><path d="M11 36h14v10H11z" fill="#fff" /><path d="M14 18c0-4 2-6 4-6" stroke="#fff" strokeWidth="3.500" strokeLinecap="round" fill="none" opacity=".8" /><path d="M14 74h8v8h-8z" fill={INK} /></svg>

/** Buceador bajando cabeza abajo por el cabo. */
export const Diver = () => <svg className="diver" viewBox="-4 -10 72 96" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
  <path d="M38 30 47 12M31 30 25 13" stroke={INK} strokeWidth="9" /><path d="M46 14 57 -3M25.500 14 19 -5" stroke={INK} strokeWidth="15" strokeLinecap="butt" /><path d="M47.500 11.500 55 0M24.500 11 20 -2" stroke={SMB} strokeWidth="8" strokeLinecap="butt" />
  <path d="M34 32 31 50" stroke={INK} strokeWidth="17" /><path d="M47 31 43 52" stroke={INK} strokeWidth="15" /><path d="M47 32 43.500 50.500" stroke={TANK} strokeWidth="8" />
  <path d="M27 48C18 52 13 60 12 70" stroke={INK} strokeWidth="9" /><circle cx="31" cy="67" r="12" fill={INK} /><path d="M22.500 66C22 74 27 78 32 77" stroke="#fff" strokeWidth="5" /></svg>

const MARKS: Record<string, ReactNode> = {
  reef: <path d="M24 44V22M24 34C14 33 11 27 11 17M24 30C34 29 38 24 38 13M11 24C6 22 5 18 5 13M24 22C20 18 19 13 20 6M38 21C42 19 44 16 44 12M24 22C28 18 30 13 29 7" strokeWidth="5" />,
  wreck: <><path d="M4 26 42 16 37 33C35 39 30 41 25 41H13C8 41 6 36 4 26Z" fill="currentColor" strokeWidth="2" /><path d="M22 20 18 5M30 18 27 8M18 5 27 8" strokeWidth="4" /><path d="M2 46h44" strokeWidth="4" strokeDasharray="7 7" /></>,
  wall: <path d="M4 4H34L30 14 37 21 29 30 34 38 27 46H4Z" fill="currentColor" strokeWidth="3" />,
  cave: <path d="M3 45V26C3 12 12 4 24 4S45 12 45 26V45H34V31C34 23 30 19 24 19S14 23 14 31V45Z" fill="currentColor" strokeWidth="2" />,
  lake: <path d="M3 14Q10 6 17 14T31 14 45 14M3 27Q10 19 17 27T31 27 45 27M3 40Q10 32 17 40T31 40 45 40" strokeWidth="5" />,
  artificial: <><path d="M5 43C5 18 13 8 24 8S43 18 43 43Z" fill="currentColor" strokeWidth="3" /><path d="M16 24h.1M31 22h.1M24 34h.1M12 36h.1M36 35h.1" stroke="var(--hole, #fff)" strokeWidth="7" /></>,
  custom: <path d="M24 4 29.500 17.500 44 18.500 33 28 36.500 42 24 34.500 11.500 42 15 28 4 18.500 18.500 17.500Z" fill="currentColor" strokeWidth="5" />,
  dive: <><path d="M5 8H43V40H5Z" fill="currentColor" strokeWidth="4" /><path d="M7 10 41 38" stroke="var(--hole, #fff)" strokeWidth="9" strokeLinecap="butt" /></>,
}
export const TypeMark = ({ type }: { type?: string | null }) => <svg className="tm" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{MARKS[type ?? ''] ?? MARKS.dive}</svg>

const hash = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h }
const scallop = Array.from({ length: 22 }, (_, i) => { const a = (i + 1) / 22 * 2 * Math.PI; return `A10.500 10.500 0 0 1 ${(80 + 72 * Math.cos(a)).toFixed(1)} ${(80 + 72 * Math.sin(a)).toFixed(1)}` }).join('')
const EDGE = ['M80 4A76 76 0 1 1 79.900 4Z', `M152 80${scallop}Z`, 'M52 5H108L155 52V108L108 155H52L5 108V52Z', 'M26 6H134Q134 26 154 26V134Q134 134 134 154H26Q26 134 6 134V26Q26 26 26 6Z'], INKS = ['#0a4a94', '#c01f16', '#6a1f8a', '#00644d']

/** Fecha corta de tampón, sin las preposiciones del catalán y del castellano. */
export const inkDate = (d: string, lang: string) => new Date(d.slice(0, 10) + 'T12:00').toLocaleDateString(lang, { day: 'numeric', month: 'short', year: 'numeric' }).replace(/ (de|del) /g, ' ').replace(/ d’/g, ' ')

/** Bandera del país como imagen. Van en un trozo aparte que se pide al pintar el primer sello (y queda guardado para cuando no hay cobertura). */
function useFlag(cc?: string) {
  const [all, setAll] = useState<Record<string, string>>()
  useEffect(() => { if (cc) import('country-flag-icons/string/3x2').then(f => setAll(f as unknown as Record<string, string>)).catch(() => {}) }, [cc])
  const svg = cc ? all?.[cc] : undefined
  return svg && `data:image/svg+xml,${encodeURIComponent(svg)}`
}

/** Sello de tampón para el diario. Cada punto tiene el suyo: forma, tinta y giro salen de su nombre; en el centro, la bandera del país (o el dibujo del tipo si no se sabe cuál es). */
export function Stamp({ name, place, date, depth, type, cc, n = 1 }: { name: string; place?: string; date: string; depth?: string; type?: string | null; cc?: string; n?: number }) {
  const id = useId(), flag = useFlag(cc), h = hash(name), size = (s: string) => Math.min(17, 225 / Math.max(8, s.length) * 1.15)
  return <svg className="stamp" viewBox="0 0 160 160" style={{ color: INKS[(h >>> 3) % 4], rotate: `${h % 19 - 9}deg` }} role="img" aria-label={[name, place, date, depth].filter(Boolean).join(', ')}>
    <defs><path id={id + 't'} d="M22 80A58 58 0 0 1 138 80" /><path id={id + 'b'} d="M10.500 80A69.500 69.500 0 0 0 149.500 80" /></defs>
    <path d={EDGE[h % 4]} fill="none" stroke="currentColor" strokeWidth="5" strokeLinejoin="round" /><circle cx="80" cy="80" r="50" fill="none" stroke="currentColor" strokeWidth="1.800" />
    <g className="st"><text textAnchor="middle" style={{ fontSize: size(name) }}><textPath href={`#${id}t`} startOffset="50%">{name}</textPath></text>
      {place && <text textAnchor="middle" style={{ fontSize: Math.min(14, size(place)) }}><textPath href={`#${id}b`} startOffset="50%">{place}</textPath></text>}</g>
    {flag ? <><image href={flag} x="51" y="42" width="58" height="38.700" /><rect x="51" y="42" width="58" height="38.700" fill="none" stroke="currentColor" strokeWidth="2.500" /></>
      : <svg x="58" y="36" width="44" height="44"><TypeMark type={type} /></svg>}
    <path d="M18 86H142V108H18Z" fill="currentColor" /><text className="sd" x="80" y="102.500" textAnchor="middle">{date}</text>
    <text className="sm" x="80" y="120.500" textAnchor="middle">{[depth, n > 1 ? `×${n}` : ''].filter(Boolean).join('  ')}</text>
  </svg>
}

/** Fondo: posidonia, rocas y una estrella. Cierra cada bajada. */
const blade = (x: number, h: number, b: number) => `M${x} 70C${x - 3} ${70 - h * .4} ${x + b} ${70 - h * .6} ${x + b * .7} ${70 - h}C${x + b + 4} ${70 - h * .5} ${x + 5} ${70 - h * .4} ${x + 7} 70Z`
export const Seabed = () => <svg className="seabed" viewBox="0 0 440 70" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <path d="M0 56C60 40 96 50 130 52S220 30 262 40 360 54 440 34V70H0Z" fill="#0a3f66" /><path d={[...Array(17)].map((_, i) => blade(12 + i * 11 + (i % 3) * 3, 28 + (i * 37) % 26, i % 2 ? 12 : -9)).join('')} fill="#0d7a6a" />
  <path d="M300 70C304 44 330 34 352 46 372 34 408 42 416 70Z" fill="#02101f" /><path d="M0 66C80 58 150 64 230 60S380 62 440 58V70H0Z" fill="#02101f" /><path d="M262 52l3.500 6.500 7.500.8-5.500 5 1.500 7-7-3.500-7 3.500 1.500-7-5.500-5 7.500-.8Z" fill={SMB} /></svg>
