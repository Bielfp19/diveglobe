import { dice } from './cards'
import { BEAT, type Reel } from './reel'

/* Música propia, sintetizada aquí: no hay que pedir permiso a nadie para compartirla. Cada inmersión tiene la suya (tono, acordes y arpegio salen de su semilla). */
const CHORDS = [[[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [7, 11, 14, 17]], [[0, 3, 7, 10], [8, 12, 15, 19], [3, 7, 10, 14], [10, 14, 17, 20]], [[0, 4, 7, 14], [5, 9, 12, 16], [9, 12, 16, 19], [5, 9, 12, 14]]]
const ARP = [[0, 1, 2, 3, 2, 1, 3, 2], [0, 2, 1, 3, 0, 2, 3, 1], [3, 2, 1, 0, 1, 2, 3, 1]], hz = (n: number) => 440 * 2 ** ((n - 69) / 12)

export async function score(r: Reel): Promise<AudioBuffer> {
  const rate = 48000, c = new OfflineAudioContext(2, Math.ceil(r.len * rate), rate), roll = dice(r.seed), pick = <T,>(l: T[]) => l[Math.floor(roll() * l.length)], root = 45 + Math.floor(roll() * 7), chords = pick(CHORDS), arp = pick(ARP), bar = BEAT * 4
  const out = c.createDynamicsCompressor(); out.threshold.value = -16; out.ratio.value = 4; const master = c.createGain(); master.gain.setValueAtTime(0, 0); master.gain.linearRampToValueAtTime(.8, .4); master.gain.setValueAtTime(.8, r.len - 1.6); master.gain.linearRampToValueAtTime(0, r.len - .05); out.connect(master).connect(c.destination)
  // eco y sala: un ruido que se apaga
  const tail = c.createBuffer(2, rate * 2.4, rate); for (let ch = 0; ch < 2; ch++) { const d = tail.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = (roll() * 2 - 1) * (1 - i / d.length) ** 3 } const hall = c.createConvolver(); hall.buffer = tail; const wet = c.createGain(); wet.gain.value = .32; hall.connect(wet).connect(out)
  const echo = c.createDelay(1), back = c.createGain(); echo.delayTime.value = BEAT * .75; back.gain.value = .34; echo.connect(back).connect(echo); echo.connect(hall); echo.connect(out)
  const hiss = c.createBuffer(1, rate, rate); { const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = roll() * 2 - 1 }
  const shots = r.scenes.filter(s => s.kind !== 'cover' && s.kind !== 'end'), from = shots[0]?.t0 ?? 3, to = r.scenes.at(-1)!.t0
  // el filtro se cierra con la profundidad: abajo, la música suena más honda
  const lid = c.createBiquadFilter(); lid.type = 'lowpass'; lid.Q.value = .8; lid.frequency.setValueAtTime(2600, 0); for (const s of r.scenes) if (s.kind === 'shot') lid.frequency.linearRampToValueAtTime(Math.max(650, 2600 - (s.depth ?? 10) * 60), s.t0 + .6); lid.frequency.linearRampToValueAtTime(3600, to + 1); lid.connect(out); lid.connect(hall)
  const note = (type: OscillatorType, f: number, at: number, dur: number, vol: number, to: AudioNode, atk = .01, det = 0) => { if (at >= r.len) return; const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; o.detune.value = det; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + atk); g.gain.setTargetAtTime(0, at + Math.max(atk, dur * .35), dur * .3); o.connect(g).connect(to); o.start(at); o.stop(at + dur * 1.6) }
  for (let b = 0; b * bar < r.len; b++) {
    const at = b * bar, ch = chords[b % chords.length]; for (const n of ch) for (const det of [-7, 6]) note('sawtooth', hz(root + 12 + n), at, bar * 1.1, .035, lid, .5, det)
    for (let i = 0; i < 8; i++) { const x = at + i * BEAT / 2; if (x < from - BEAT * 2) continue; const n = root + 24 + ch[arp[i]] + (i === 6 && b % 2 ? 12 : 0); note('triangle', hz(n), x, .34, x < from ? .05 : .1, lid, .005); if (i % 3 === 0) note('triangle', hz(n), x, .2, .04, echo, .005) }
    if (at >= from - .01 && at < to) for (const [k, dur] of [[0, 1.4], [1.5, .45], [2, 1], [3.5, .4]]) note('sine', hz(root - 12 + (ch[0] > 6 ? ch[0] - 12 : ch[0]) + 12), at + k * BEAT, dur * BEAT, .24, out, .012)
  }
  for (let k = Math.round(from / BEAT); k * BEAT < to; k++) {
    const at = k * BEAT; if (k % 2 === 0) { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(120, at); o.frequency.exponentialRampToValueAtTime(44, at + .12); g.gain.setValueAtTime(.5, at); g.gain.exponentialRampToValueAtTime(.001, at + .28); o.connect(g).connect(out); o.start(at); o.stop(at + .3) }
    for (const [x, vol] of [[at + BEAT / 2, .07], ...(k % 2 ? [[at, .13]] : [])]) { const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = hiss; f.type = 'highpass'; f.frequency.value = vol > .1 ? 2200 : 6500; g.gain.setValueAtTime(vol, x); g.gain.exponentialRampToValueAtTime(.001, x + (vol > .1 ? .14 : .05)); n.connect(f).connect(g).connect(out); n.start(x, roll() * .5, .2) }
  }
  // burbujas al entrar en el agua y en cada cambio de cota
  const blub = (at: number, n: number) => { for (let i = 0; i < n; i++) { const x = at + i * .055 + roll() * .05, f = 260 + roll() * 700, o = c.createOscillator(), g = c.createGain(); if (x > r.len - .2) return; o.frequency.setValueAtTime(f, x); o.frequency.exponentialRampToValueAtTime(f * 2.1, x + .07); g.gain.setValueAtTime(0, x); g.gain.linearRampToValueAtTime(.09, x + .01); g.gain.exponentialRampToValueAtTime(.001, x + .09); o.connect(g); g.connect(out); g.connect(hall); o.start(x); o.stop(x + .1) } }
  blub(from - .5, 16); for (const s of r.scenes.slice(2)) if (s.kind !== 'shot' || s.wipe) blub(s.t0, 6)
  return c.startRendering()
}
