// Ficha de un punto con censos de Reef Life Survey: la sección «Contado aquí por los científicos» sale con animales, su recuento y la licencia.
import { launch } from './launch.mjs'
const url = process.env.URL ?? 'http://localhost:4191/diveglobe/', q = process.env.Q ?? 'Isla Tossa', dir = process.env.SHOT
const b = await launch(), p = await (await b.newContext({ viewport: { width: 1366, height: 820 }, locale: 'es-ES' })).newPage()
const bad = []; p.on('pageerror', e => bad.push(e.message)); p.on('console', m => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && bad.push(m.text().slice(0, 200)))
await p.goto(url); await p.locator('.count').waitFor()
const s = p.locator('.search input'); await s.fill(q); await p.locator('.results button').first().click()
const band = p.locator('.panel.site .census'); await band.waitFor({ timeout: 20000 })
const head = await band.locator('h3').innerText(), n = await band.locator('ul.fauna li').count(), note = await band.locator('ul.fauna li small').first().innerText(), lic = await band.locator('a[href*="creativecommons"]').count()
const facts = await p.locator('.panel.site .facts').innerText().catch(() => ''); console.log(facts.replace(/\s+/g, ' '))
const depth = /(Fondària dels censos|Profundidad de los censos|Survey depth)\s*\d+(–\d+)? m/.test(facts)
console.log(head, '|', n, 'animales |', note, '|', (await band.locator('.note').first().innerText()).slice(-40))
const pics = await band.locator('ul.fauna li img').count(); await band.scrollIntoViewIfNeeded()
const shown = await band.locator('ul.fauna li img').first().evaluate(i => i.complete && i.naturalWidth > 0 || new Promise(r => { i.onload = () => r(true); i.onerror = () => r(false); setTimeout(() => r(false), 15000) })).catch(() => false)
console.log('fotos', pics, 'la primera se ve:', shown)
if (dir) { await p.waitForTimeout(1500); await p.screenshot({ path: `${dir}/census.png` }) }
const [k, of] = note.split('/').map(Number), ok = (depth || process.env.NODEPTH) && n >= 5 && k >= 1 && k <= of && lic === 1 && pics >= 3 && shown && !bad.length // nunca en más censos de los que hay
console.log(ok ? 'TODO BIEN' : 'MAL ' + JSON.stringify({ n, note, lic, bad })); await b.close(); process.exit(ok ? 0 : 1)
