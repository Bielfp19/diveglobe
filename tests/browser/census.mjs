// Ficha de un punto con censos (Reef Life Survey o Seasearch): una sola lista de fauna. Primero lo contado en el punto («k/de»), luego lo
// visto alrededor; sin bandas aparte para los censos ni para lo apuntado en Diveboard. Con la licencia de los censos.
import { launch } from './launch.mjs'
const url = process.env.URL ?? 'http://localhost:4191/diveglobe/', q = process.env.Q ?? 'Isla Tossa', dir = process.env.SHOT
const b = await launch(), p = await (await b.newContext({ viewport: { width: 1366, height: 820 }, locale: 'es-ES' })).newPage()
const bad = []; p.on('pageerror', e => bad.push(e.message)); p.on('console', m => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && bad.push(m.text().slice(0, 200)))
await p.goto(url); await p.locator('.count').waitFor()
const s = p.locator('.search input'); await s.fill(q); await p.locator('.results button').first().click()
const band = p.locator('.panel.site .life'); await band.locator('ul.fauna li small').first().waitFor({ timeout: 20000 })
for (let i = 0; i < 8 && !(await band.locator('ul.fauna li small').allInnerTexts()).some(n => !n.includes('/')); i++) { const more = band.locator('> button.btn'); if (!await more.count()) break; await more.click() } // hasta lo visto alrededor
const notes = await band.locator('ul.fauna li small').allInnerTexts(), counted = notes.filter(n => n.includes('/')), rest = notes.slice(counted.length)
const heads = await p.locator('.panel.site h3').allInnerTexts(), apart = await p.locator('.panel.site .census').count()
const lic = await band.locator('a[href*="creativecommons"]').count(), hint = await band.locator('.note').first().innerText()
const facts = await p.locator('.panel.site .facts').innerText().catch(() => ''); console.log(facts.replace(/\s+/g, ' '))
const depth = /(Fondària dels censos|Profundidad de los censos|Survey depth)\s*\d+(–\d+)? m/.test(facts)
console.log(heads.join(' | ')); console.log(notes.length, 'animales,', counted.length, 'contados:', counted.slice(0, 4).join(' '), '| luego', rest.slice(0, 3).join(' ')); console.log(hint)
const pics = await band.locator('ul.fauna li img').count(); await band.locator('ul.fauna li img').first().scrollIntoViewIfNeeded()
const shown = await band.locator('ul.fauna li img').first().evaluate(i => i.complete && i.naturalWidth > 0 || new Promise(r => { i.onload = () => r(true); i.onerror = () => r(false); setTimeout(() => r(false), 15000) })).catch(() => false)
console.log('fotos', pics, 'la primera se ve:', shown)
if (dir) { await p.waitForTimeout(1500); await p.screenshot({ path: `${dir}/census.png` }) }
const first = notes.findIndex(n => !n.includes('/')), inOrder = first === -1 || notes.slice(first).every(n => !n.includes('/')) // lo contado, todo arriba
const fair = counted.every(n => { const [k, of] = n.split('/').map(x => Number(x.replace(/\D/g, ''))); return k >= 1 && k <= of }) // nunca en más censos de los que hay
const ok = (depth || process.env.NODEPTH) && counted.length >= 5 && inOrder && fair && !apart && !heads.some(h => /Contado aquí|Apuntado aquí|Visto en inmersiones|Comptat aquí|Anotat aquí|Vist en immersions|Counted here|Recorded here|Seen on dives/.test(h)) && /^(Primero|Primer|First)\b/.test(hint) && lic === 1 && pics >= 3 && shown && !bad.length
console.log(ok ? 'TODO BIEN' : 'MAL ' + JSON.stringify({ counted: counted.length, inOrder, fair, apart, lic, hint, bad })); await b.close(); process.exit(ok ? 0 : 1)
