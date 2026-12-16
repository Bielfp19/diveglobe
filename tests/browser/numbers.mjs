// Diario por orden y la pestaña «Cifras». SHOT=carpeta [URL=…] [MOBILE=1]
import { launch } from './launch.mjs'
import { seed } from './seed.mjs'
const dir = process.env.SHOT ?? (await import('node:os')).tmpdir(), url = process.env.URL ?? 'http://localhost:4191/diveglobe/', phone = !!process.env.MOBILE, pre = phone ? 'm' : 'd'
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'OK ' : 'MAL', n, x) }
const b = await launch(), ctx = await b.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 820 }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone })
await ctx.addInitScript(() => { try { localStorage.setItem('lang', 'es') } catch { /* about:blank */ } })
const p = await ctx.newPage(); p.on('pageerror', e => { bad++; console.log('PAGEERR', e.message.slice(0, 300)) }); p.on('console', m => m.type() === 'error' && console.log('ERR', m.text().slice(0, 200)))
const shot = n => p.screenshot({ path: `${dir}/${pre}-${n}.png` }), wait = ms => p.waitForTimeout(ms)
const wide = async () => ok('sin desbordamiento', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.panel:not([hidden] *) .body')].every(e => e.scrollWidth <= e.clientWidth + 1)))
await p.goto(url); await p.locator('.count').waitFor(); await seed(p, { photos: false }); await p.reload(); await p.locator('.count').waitFor(); await wait(1500)

await p.locator('.acts .mylog').click(); await wait(800)
const heads = await p.locator('.log .chron h3').allTextContents(), dates = await p.locator('.log .chron .dives small').allTextContents()
ok('cronología por meses', heads.length >= 3, heads.join(' | '))
ok('el mes más nuevo arriba', /2026/.test(heads[0] ?? '') && /2025/.test(heads.at(-1) ?? ''), `${heads[0]} … ${heads.at(-1)}`)
const n = await p.locator('.log .chron .dives li').count(), all = await p.evaluate(async () => (await new Promise(ok => { const r = indexedDB.open('diveglobe'); r.onsuccess = () => { const q = r.result.transaction('dives').objectStore('dives').count(); q.onsuccess = () => ok(q.result) } })))
ok('todas las inmersiones, sin agrupar por viaje', n === all, `${n} de ${all}`)
ok('sin los sellos de viaje en el diario', await p.locator('.log .trip .stamps').count() === 0)
console.log('   primeras fechas:', dates.slice(0, 3).join(' | ')); await shot('n1-diario'); await wide()
await p.locator('.log .chron').scrollIntoViewIfNeeded(); await wait(400); await shot('n1b-cronologia')

await p.locator('.panel:visible .leaves button').nth(2).click(); await p.locator('.panel.nums').waitFor(); await wait(900)
ok('Cifras abierta', (await p.locator('.panel.nums h2').textContent()) === 'Cifras')
const stamps = await p.locator('.nums .pass .stamp').count(); ok('un sello por país', stamps >= 3, `${stamps} sellos`)
const first = await p.locator('.nums .pass .stamp').first().getAttribute('aria-label'); ok('el país con más inmersiones va primero', /España/.test(first ?? ''), first)
const recs = await p.locator('.nums .recs dt').allTextContents(); ok('récords', recs.includes('La más profunda') && recs.includes('La más larga'), recs.join(' | '))
const bars = await p.locator('.nums .bars li').count(); ok('barras por año', bars >= 2, `${bars} años`)
ok('número del año con más y del último', await p.locator('.nums .bars li.lab').count() >= 1)
ok('sin cuenta ni nube: sin puntos', await p.locator('.nums .pts-b').count() === 0)
await shot('n2-cifras'); await wide()
await p.locator('.nums .bars').scrollIntoViewIfNeeded(); await p.locator('.nums .bars li').first().hover(); await wait(300); await shot('n3-barras')
await p.locator('.nums .recs .go').first().click(); await wait(1200); ok('un récord abre su inmersión', await p.locator('.panel.dive').count() === 1)

await b.close(); console.log(bad ? `\n${bad} FALLOS` : '\nTODO BIEN'); process.exit(bad ? 1 : 0)
