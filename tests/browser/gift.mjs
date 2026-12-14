// El regalo no puede atascarse: mide el fotograma más lento mientras el agua sube.
import { launch } from './launch.mjs'
const b = await launch(), url = process.env.URL ?? 'http://localhost:4179/diveglobe/'
for (const [k, viewport, n] of [['movil', { width: 390, height: 844 }, 'Ona'], ['escritorio', { width: 1440, height: 900 }, 'Maria del Mar']]) {
  const p = await (await b.newContext({ viewport })).newPage(); await p.goto(url + '#regal=' + Buffer.from(JSON.stringify({ n, f: 'El teu germà' })).toString('base64url')); await p.waitForTimeout(5000); await p.screenshot({ path: `${process.env.SHOT}/g-${k}.png` })
  const run = p.evaluate(() => new Promise(r => { let n = 0, t = performance.now(), w = 0, l = t; const f = x => { n++; w = Math.max(w, x - l); l = x; x - t < 1300 ? requestAnimationFrame(f) : r({ fotogramas: n, peor_ms: Math.round(w) }) }; document.querySelector('.gift .btn').click(); requestAnimationFrame(f) }))
  await p.waitForTimeout(450); await p.screenshot({ path: `${process.env.SHOT}/g-${k}2.png` }); console.log(k, await run); await p.waitForTimeout(900); console.log(' cerrado:', await p.locator('.gift').count() === 0)
}
await b.close()
