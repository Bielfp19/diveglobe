// Pelis a la carta: de un país, de una zona o con un solo animal; desde el diario, la ficha del punto y el cromo.
//   SHOT=carpeta [URL=…] [L=es] node tests/browser/films.mjs
import { launch } from './launch.mjs'
import { seed } from './seed.mjs'
const dir = process.env.SHOT ?? (await import('node:os')).tmpdir(), url = process.env.URL ?? 'http://localhost:4179/diveglobe/'
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'OK ' : 'MAL', n, x) }
const b = await launch(), p = await (await b.newContext({ viewport: { width: 1366, height: 820 } })).newPage(); await p.addInitScript(l => localStorage.setItem('lang', l), process.env.L ?? 'es'); p.on('pageerror', e => { bad++; console.log('PAGEERR', e.message) })
const shot = n => p.screenshot({ path: `${dir}/${n}.png` })
await p.goto(url); await p.locator('.count').waitFor({ timeout: 60000 }); await seed(p)
// el tiburón ballena sale en una foto de su inmersión y en otra suelta del día siguiente, sin inmersión
await p.evaluate(() => new Promise(ok => { const r = indexedDB.open('diveglobe'); r.onsuccess = () => { const t = r.result.transaction(['media', 'blobs'], 'readwrite'), st = t.objectStore('media'), seen = { m0: ['Epinephelus marginatus'], m3: ['Mobula alfredi'], m4: ['Rhincodon typus'] }
  st.getAll().onsuccess = e => { const all = e.target.result; for (const m of all) if (seen[m.id]) st.put({ ...m, seen: seen[m.id] }); const w = all.find(m => m.id === 'm4'); st.put({ ...w, id: 'loose', diveId: undefined, taken: '2026-02-04T09:00:00', seen: ['Rhincodon typus'] }); t.objectStore('blobs').put(w.thumb, 'loose') }; t.oncomplete = ok } }))
await p.reload(); await p.locator('.count').waitFor(); await p.locator('.mylog >> visible=true').click(); await p.waitForTimeout(1500)
const films = p.locator('.films'); await films.scrollIntoViewIfNeeded(); await p.waitForTimeout(600); await shot('pelis'); ok('el diario ofrece pelis a la carta', await films.count() === 1)
const where = await films.locator('.pills').first().locator('button').allTextContents(); ok('de todo y de cada país', where.length >= 3, where.join(' | '))
await films.locator('.pills').nth(1).locator('button', { hasText: /ballena/i }).click(); await p.waitForTimeout(300); const go = await films.locator('> .btn').textContent(); ok('con el tiburón ballena entran sus dos fotos, también la suelta', /\b2\b/.test(go), go)
await films.locator('> .btn').click(); await p.locator('.cine[open]').waitFor(); await p.locator('.cine .screen canvas').waitFor({ timeout: 60000 }); await p.waitForTimeout(2500); await shot('peli-animal'); ok('la peli del animal lleva su nombre', /ballena/i.test(await p.locator('.cine').getAttribute('aria-label')))
await p.locator('.cine .out').click(); await p.waitForTimeout(600)
// desde el cromo
await p.locator('[data-go=album] >> visible=true').click(); await p.waitForTimeout(1200); await p.locator('.cards button', { hasText: /ballena/i }).first().click(); await p.waitForTimeout(800); const fromCard = p.locator('.hand-card .btn:has(.lucide-clapperboard)'); ok('el cromo tiene su peli', await fromCard.count() === 1)
await fromCard.click(); await p.locator('.cine .screen canvas').waitFor({ timeout: 60000 }); ok('y se abre', true); await p.locator('.cine .out').click(); await p.waitForTimeout(600)
console.log(bad ? `${bad} FALLOS` : 'TODO BIEN'); await b.close()
