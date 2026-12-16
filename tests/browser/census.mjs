// Ficha de un punto con censos (Reef Life Survey o Seasearch): una sola lista de fauna, primero lo contado en el punto y luego lo visto
// alrededor (el orden lo prueba lifeList en app.test.ts). Sin bandas aparte, sin números y con la licencia de los censos.
import { launch } from './launch.mjs'
const url = process.env.URL ?? 'http://localhost:4191/diveglobe/', q = process.env.Q ?? 'Isla Tossa', dir = process.env.SHOT
const b = await launch(), p = await (await b.newContext({ viewport: { width: 1366, height: 820 }, locale: 'es-ES' })).newPage()
const bad = []; p.on('pageerror', e => bad.push(e.message)); p.on('console', m => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && bad.push(m.text().slice(0, 200)))
await p.goto(url); await p.locator('.count').waitFor()
const s = p.locator('.search input'); await s.fill(q); await p.locator('.results button').first().click()
const band = p.locator('.panel.site .life'); await band.locator('ul.fauna li').first().waitFor({ timeout: 20000 })
const n = await band.locator('ul.fauna li').count(), nums = await band.locator('ul.fauna li small').count(), head = await band.locator('h3').innerText()
const heads = await p.locator('.panel.site h3').allInnerTexts(), apart = await p.locator('.panel.site .census').count()
const lic = await band.locator('a[href*="creativecommons"]').count(), hint = await band.locator('.note').first().innerText()
const facts = await p.locator('.panel.site .facts').innerText().catch(() => ''); console.log(facts.replace(/\s+/g, ' '))
const depth = /(Fondària dels censos|Profundidad de los censos|Survey depth)\s*\d+(–\d+)? m/.test(facts)
console.log(heads.join(' | ')); console.log(n, 'animales, con número:', nums, '| título:', head); console.log(hint)
const pics = await band.locator('ul.fauna li img').count(); await band.locator('ul.fauna li img').first().scrollIntoViewIfNeeded()
const shown = await band.locator('ul.fauna li img').first().evaluate(i => i.complete && i.naturalWidth > 0 || new Promise(r => { i.onload = () => r(true); i.onerror = () => r(false); setTimeout(() => r(false), 15000) })).catch(() => false)
console.log('fotos', pics, 'la primera se ve:', shown)
if (dir) { await p.waitForTimeout(1500); await p.screenshot({ path: `${dir}/census.png` }) }
// sin números al lado de cada animal; el total de especies del título, sí
const ok = (depth || process.env.NODEPTH) && n >= 5 && !nums && /\d/.test(head) && !apart && !heads.some(h => /Contado aquí|Apuntado aquí|Visto en inmersiones|Comptat aquí|Anotat aquí|Vist en immersions|Counted here|Recorded here|Seen on dives/.test(h)) && /^(Primero|Primer|First)\b/.test(hint) && lic === 1 && pics >= 3 && shown && !bad.length
console.log(ok ? 'TODO BIEN' : 'MAL ' + JSON.stringify({ n, nums, head, apart, lic, hint, bad })); await b.close(); process.exit(ok ? 0 : 1)
