import { launch } from './launch.mjs'
import { mkdirSync } from 'node:fs'
import { seed } from './seed.mjs'
const dir = 'data/cache/codex-movil', url = process.env.URL || 'http://localhost:4292/diveglobe/'
mkdirSync(dir, { recursive: true }); let bad = 0
const ok = (name, value, detail = '') => { console.log(value ? 'OK' : 'MAL', name, detail); if (!value) bad++ }
const b = await launch()
for (const [width, height] of [[390,844], [360,640], [1280,800]]) {
  const p = await b.newPage({ viewport: { width, height } }); await p.goto(url); await p.locator('.count').waitFor({ timeout: 45000 })
  await p.screenshot({ path: `${dir}/despues-${width}.png` })
  if (width < 720) {
    const boxes = await p.locator('.count p, .mapctl button, .dock, .search, .acts button, .acts select, .maplibregl-ctrl-attrib').evaluateAll(es => es.filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height && getComputedStyle(e).visibility !== 'hidden' }).map(e => { const r = e.getBoundingClientRect(); return {name:e.className || e.tagName,x:r.x,y:r.y,w:r.width,h:r.height} }))
    const area = boxes.reduce((n,r) => n+r.w*r.h,0)/(width*height)*100
    ok(`${width}: superficie ≤ 15%`, area <= 15, `${area.toFixed(2)}%`)
    const overlap = boxes.some((a,i) => boxes.slice(i+1).some(c => a.x < c.x+c.w && c.x < a.x+a.w && a.y < c.y+c.h && c.y < a.y+a.h))
    ok(`${width}: sin solapes`, !overlap, JSON.stringify(boxes))
    ok('diario fuera del globo', await p.locator('.count .primary').count() === 0)
    for (const [lang, frase] of [['ca','llocs on baixar'],['es','sitios donde bajar'],['en','places to go down']]) { await p.locator('.acts select').selectOption(lang, { force: true }); ok(`${lang}: etiquetas cerca y barca`, !!(await p.locator('.mapctl .near').getAttribute('aria-label')) && !!(await p.locator('.boat-home').getAttribute('aria-label'))); ok(`${lang}: texto completo`, (await p.locator('.count p').innerText()).includes(frase)) }
    await p.locator('.boat-home').click(); ok('abre barca', await p.locator('dialog.boat').isVisible()); await p.locator('dialog.boat header button').click()
    await p.locator('.dock [data-go=explore]').click(); ok('abre explorar', await p.locator('.panel.explore').isVisible());
    if (width === 390) { await seed(p, { photos: false }); await p.reload(); await p.locator('.count').waitFor({ timeout: 45000 }); await p.screenshot({ path: `${dir}/diario-390.png` }) }
  }
  await p.close()
}
await b.close(); console.log(bad ? `${bad} MAL` : 'TODO BIEN'); process.exitCode = bad ? 1 : 0

