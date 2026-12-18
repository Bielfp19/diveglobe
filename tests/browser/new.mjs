import { launch } from './launch.mjs'
import { readFileSync } from 'node:fs'
import { transformWithOxc } from 'vite'
import { seed } from './seed.mjs'
const dir = process.env.SHOT ?? (await import('node:os')).tmpdir(), url = process.env.URL ?? 'http://localhost:4179/diveglobe/', part = process.argv[2] ?? 'all', run = x => part === 'all' || part === x
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'OK ' : 'MAL', n, x) }
const b = await launch()
const watch = p => { p.on('console', m => m.type() === 'error' && !/404|503/.test(m.text()) && console.log('ERR', m.text().slice(0, 250))); p.on('pageerror', e => { bad++; console.log('PAGEERR', e.message.slice(0, 300)) }); return p }
const mobile = process.env.MOBILE === '1'
const open = async o => watch(await (await b.newContext({
  serviceWorkers: 'block', ...o,
  ...(mobile && { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }),
})).newPage())
const shot = (p, n, w = 0) => p.waitForTimeout(w).then(() => p.screenshot({ path: `${dir}/${n}.png` }))

// La copia con nube pide sesión. El diario sembrado antes de entrar se adopta al iniciar sesión.
async function enter(p, seeded = false) {
  const entry = p.locator('.acts .inbtn')
  if (!await entry.count()) return
  await entry.click()
  await p.locator('.account .google').click()
  await p.getByText('Entrada de prueba').waitFor()
  const callback = new URL(p.url())
  callback.searchParams.set('as', 'Prueba diario ' + crypto.randomUUID())
  await p.goto(callback.href)
  await p.waitForURL(/\/diveglobe\//)
  await p.locator('.count').waitFor()
  await entry.waitFor({ state: 'hidden' })
  if (!seeded) await p.locator('.stepd[open] .out').click({ timeout: 60000 })
}

if (run('look')) {
  const p = await open({ viewport: { width: 1366, height: 820 } }); await p.goto(url); await p.locator('.count').waitFor(); await seed(p); await p.reload(); await p.locator('.count').waitFor(); await shot(p, 'n2', 6000)
  await enter(p, true); await p.locator('.mylog >> visible=true').click(); await p.locator('.dives .go').last().click(); await shot(p, 'n4', 8000)
  await p.locator('.dive .link').first().click(); await shot(p, 'n5', 3000)
  await p.locator('.search input').fill('tossa'); await shot(p, 'n7', 2500)
}
if (run('media')) {
  const fixture = readFileSync(new URL('../fixtures.ts', import.meta.url), 'utf8'), { code } = await transformWithOxc(fixture, 'fixtures.ts', { lang: 'ts' }), fx = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`)
  const p = await open({ viewport: { width: 1366, height: 820 } }); await p.goto(url); await p.locator('.count').waitFor({ timeout: 120000 }); await enter(p)
  const jpg = Uint8Array.from(await p.evaluate(async () => { const c = document.createElement('canvas'); c.width = 1200; c.height = 900; const g = c.getContext('2d'); g.fillStyle = '#1a86a8'; g.fillRect(0, 0, 1200, 900); g.fillStyle = '#fc3'; g.fillRect(300, 300, 400, 200); return [...new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/jpeg'))).arrayBuffer())] }))
  const vc = await b.newContext({ recordVideo: { dir: `${dir}/v`, size: { width: 320, height: 180 } }, viewport: { width: 320, height: 180 } }), vp = await vc.newPage()
  for (let i = 0; i < 12; i++) { await vp.setContent(`<body style="background:hsl(${i * 25} 70% 45%)">`); await vp.waitForTimeout(90) } await vc.close(); const webm = readFileSync(await vp.video().path())
  const F = (name, mimeType, buffer) => ({ name, mimeType, buffer: Buffer.from(buffer) })
  // el punto real más cercano a estas coordenadas es el Dofí Nord (illes Medes)
  const files = [F('GOPR1.JPG', 'image/jpeg', fx.exifJpeg('2026:07:04 10:05:00', 42.0447, 3.2256, jpg)), F('GOPR2.JPG', 'image/jpeg', fx.exifJpeg('2026:07:04 10:30:00', undefined, undefined, jpg)), F('GX01.MP4', 'video/mp4', fx.goproMp4('2026-07-04T10:12:00', 42.0447, 3.2256)), F('sense.webm', 'video/webm', webm), F('nota.txt', 'text/plain', [65])]
  await p.locator('.mylog >> visible=true').click(); await p.locator('.log .addm > .btn').click(); await p.locator('.log .addm-menu input[type=file]').setInputFiles(files); await p.locator('.review2 section').first().waitFor(); await shot(p, 'p1', 600)
  const secs = await p.locator('.review2 section').allTextContents(); console.log(secs.map(x => x.slice(0, 150)).join('\n'))
  ok('agrupa y pide lugar al que no sabe', secs.length === 2 && await p.locator('.review2 .btn.primary').isDisabled())
  await p.locator('.review2 .sitepick input[type=search]').fill('thistlegorm'); await p.locator('.review2 .hints button').first().click(); await p.locator('.review2 .btn.primary').click(); await p.locator('dialog.modal input[name=depth]').waitFor({ timeout: 40000 }); ok('se abre la inmersión nueva para completarla', true); await p.locator('dialog.modal input[name=depth]').fill('18'); await p.locator('dialog.modal .row .btn.primary').click(); await p.locator('.dive').waitFor(); await p.waitForTimeout(800); ok('con lo completado', /18/.test(await p.locator('.dive .facts').textContent().catch(() => ''))); await p.locator('.dive .link').first().click(); await p.locator('.panel.site').waitFor({ timeout: 40000 }); await p.waitForTimeout(6000); await shot(p, 'p2')
  console.log('punto:', await p.locator('.panel.site h2').textContent()); ok('fotos en la ficha', await p.locator('.shots li').count() === 3, await p.locator('.shots li').count())
  ok('crea la inmersión del día', await p.locator('.mine li').count() === 1)
  await p.locator('.cover').click(); await shot(p, 'p3', 4000); ok('visor con tus fotos', /Teva|yours/i.test(await p.locator('.dip footer').textContent())); await p.keyboard.press('Escape'); await p.waitForTimeout(400); ok('Escape cierra solo el visor', await p.locator('.dip').count() === 0 && await p.locator('.panel.site').count() === 1)
  const n0 = await p.locator('.story .fauna li').count(); await p.locator('ul.fauna .mark').first().waitFor({ timeout: 25000 }); await p.locator('.pills ~ .fauna .mark, .markin ~ .fauna .mark').first().click(); await p.waitForTimeout(500); ok('marcar animal con +', await p.locator('.story .fauna li').count() === n0 + 1); await p.locator('.markin').scrollIntoViewIfNeeded(); await shot(p, 'p4', 500)
  await p.reload(); await p.locator('.count').waitFor(); await p.locator('.mylog >> visible=true').click(); await p.waitForTimeout(800); ok('persiste', await p.locator('.dives li').count() === 1 || await p.locator('.dives li').count() === 2, await p.locator('.dives li').count()); await p.locator('.dives .go').first().click(); await p.waitForTimeout(2500); await shot(p, 'p5')
  await p.locator('.search input').fill('thistlegorm'); await p.locator('.results button').first().click(); await p.waitForTimeout(4000); ok('vídeo en Thistlegorm', await p.locator('.shots .pl').count() === 1); await p.locator('.shots .shot').first().click(); await p.waitForTimeout(2500); ok('el vídeo se reproduce', await p.evaluate(() => { const v = document.querySelector('.dip video'); return !!v && v.readyState >= 2 && !v.error })); await shot(p, 'p6'); await p.keyboard.press('Escape')
}
if (run('migra')) for (const v of [1, 2]) { // diarios creados con las dos versiones ya publicadas (IndexedDB v1 y v2)
  const p = await open({}); await p.route('**/assets/*.js', r => r.abort()); await p.goto(url)
  await p.evaluate(v => new Promise((y, n) => { const r = indexedDB.open('diveglobe', v); r.onupgradeneeded = () => { const d = r.result; for (const s of v > 1 ? ['dives', 'custom', 'media'] : ['dives', 'custom']) d.createObjectStore(s, { keyPath: 'id' }); for (const s of v > 1 ? ['kv', 'blobs'] : ['kv']) d.createObjectStore(s) }; r.onsuccess = () => { const t = r.result.transaction('dives', 'readwrite'); t.objectStore('dives').put({ id: 'v', date: '2024-01-02', name: 'Antiga', species: [], source: 'manual' }); t.oncomplete = () => { r.result.close(); y() } }; r.onerror = n }), v)
  await p.unroute('**/assets/*.js'); await p.reload(); await p.locator('.count').waitFor(); await enter(p, true); await p.locator('.mylog >> visible=true').click(); await p.waitForTimeout(800); ok('migra el diario de la versión ' + v, (await p.locator('.log').textContent()).includes('Antiga'))
}
if (run('mobil')) {
  const p = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }); await p.goto(url); await p.locator('.count').waitFor(); await seed(p); await p.reload(); await p.locator('.count').waitFor(); await shot(p, 'q1', 6000)
  await enter(p, true); await p.locator('.mylog >> visible=true').click(); await shot(p, 'q2', 1500); await p.locator('.dives .go').last().click(); await shot(p, 'q3', 8000); await p.locator('.dive .link').first().click(); await shot(p, 'q4', 4000); await p.locator('.cover').click(); await shot(p, 'q5', 3000); await p.locator('.dip .icon').first().click()
  await p.locator('.panel:visible .icon').first().click(); await p.locator('.mylog >> visible=true').click(); await p.locator('.log .btn.primary').first().click(); await shot(p, 'q6', 6500); ok('sin desbordamiento', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
}
console.log(bad ? `${bad} fallos` : 'TODO BIEN'); await b.close(); process.exitCode = bad ? 1 : 0

