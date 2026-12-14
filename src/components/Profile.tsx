import { useState, type PointerEvent } from 'react'
import { useStore, useT } from '../store'

/** Perfil de profundidad: una sola serie, superficie arriba, con lectura al pasar el dedo o el ratón. */
export function Profile({ data }: { data: [number, number][] }) {
  const t = useT(), lang = useStore(s => s.lang), [k, setK] = useState<number | null>(null)
  const W = 340, H = 170, L = 34, B = 22, T = 8, end = data.at(-1)![0], deep = Math.max(...data.map(d => d[1])), step = deep > 45 ? 20 : deep > 18 ? 10 : 5, top = Math.ceil(deep / step) * step || 5
  const x = (s: number) => L + s / end * (W - L - 8), y = (m: number) => T + m / top * (H - T - B), line = data.map(([s, m], i) => `${i ? 'L' : 'M'}${x(s).toFixed(1)} ${y(m).toFixed(1)}`).join('')
  const move = (e: PointerEvent<SVGSVGElement>) => { const r = e.currentTarget.getBoundingClientRect(), s = ((e.clientX - r.left) / r.width * W - L) / (W - L - 8) * end; let b = 0; data.forEach((d, i) => { if (Math.abs(d[0] - s) < Math.abs(data[b][0] - s)) b = i }); setK(b) }
  const hi = data.reduce((b, d, i) => d[1] > data[b][1] ? i : b, 0), p = data[k ?? hi], min = (s: number) => Math.floor(s / 60), tx = x(p[0]), num = (m: number) => m.toLocaleString(lang, { maximumFractionDigits: 1 })
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step), mins = [0, .5, 1].map(f => f * end)
  return <figure className="profile"><figcaption>{t('profile')}</figcaption>
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${t('profile')}: ${num(deep)} m, ${min(end)} min`} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setK(null)}>
      <defs><linearGradient id="wtr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#bfe0ea" /><stop offset="1" stopColor="#5b9db5" /></linearGradient></defs>
      {ticks.map(m => <g key={m}><line x1={L} x2={W - 8} y1={y(m)} y2={y(m)} className="grid" /><text x={L - 6} y={y(m) + 4} textAnchor="end">{m}</text></g>)}
      {mins.map((s, i) => <text key={i} x={x(s)} y={H - 5} textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'}>{min(s)}{i === 2 ? ' min' : ''}</text>)}
      <path d={`M${x(data[0][0])} ${y(0)}${line.replace('M', 'L')}L${x(end)} ${y(0)}Z`} fill="url(#wtr)" opacity=".55" /><path d={line} className="ln" />
      <line x1={tx} x2={tx} y1={T} y2={H - B} className="cur" /><circle cx={tx} cy={y(p[1])} r="5" className="pt" />
      <text className="val" x={Math.min(W - 10, Math.max(L + 4, tx + (tx > W * .62 ? -9 : 9)))} y={Math.min(H - B - 6, Math.max(T + 16, y(p[1]) - 8))} textAnchor={tx > W * .62 ? 'end' : 'start'}>{num(p[1])} m · {min(p[0])} min</text>
    </svg></figure>
}
