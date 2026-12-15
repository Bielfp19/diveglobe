// Añadir fotos desde donde sea y que vayan a su inmersión; poblaciones de los puntos; nombres de animales en el idioma.
// Como links.mjs: servidor de juguete, compilación con VITE_SUPABASE_URL y dos enlaces públicos (no se guardan en el repositorio).
//   G=<álbum de Google Fotos del 10-1-2026> P=<colección de GoPro del 6-1-2026, dos inmersiones> SHOT=carpeta [MOBILE=1] node tests/browser/pick.mjs
import { launch } from './launch.mjs'
import { seed } from './seed.mjs'
const dir = process.env.SHOT ?? (await import('node:os')).tmpdir(), url = process.env.URL ?? 'http://localhost:4183/diveglobe/', phone = !!process.env.MOBILE, pre = phone ? 'm' : 'd', G = process.env.G, P = process.env.P
if (!G || !P) throw new Error('faltan G y P')
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'OK ' : 'MAL', n, x) }
const b = await launch(), ctx = await b.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 820 }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone })
await ctx.addInitScript(() => { try { localStorage.setItem('lang', 'ca') } catch { /* about:blank */ } })
const p = await ctx.newPage(); p.on('pageerror', e => { bad++; console.log('PAGEERR', e.message.slice(0, 300)) })
p.on('console', m => { if (/error/.test(m.type()) && !/favicon|ERR_ABORTED|Failed to load resource/.test(m.text())) console.log('   consola:', m.text().slice(0, 200)) })
const shot = n => p.screenshot({ path: `${dir}/${pre}-${n}.png` }), diary = () => p.evaluate(() => new Promise(r => { const o = indexedDB.open('diveglobe'); o.onsuccess = () => { const t = o.result.transaction(['dives', 'media']), d = t.objectStore('dives').getAll(), m = t.objectStore('media').getAll(); t.oncomplete = () => r({ dives: d.result, media: m.result.map(x => ({ ...x, thumb: x.thumb?.size })) }) } }))
const shut = async () => { while (await p.locator('dialog[open]').count()) { await p.keyboard.press('Escape'); await p.waitForTimeout(400) } }
const find = async q => { await p.locator('.top input[type=search], header input[type=search]').first().fill(q); await p.waitForTimeout(900) }

await p.goto(url); await p.locator('.count').waitFor({ timeout: 60000 }); await seed(p, { photos: false })
// la inmersión de la hermana en Ras Mohammed, el 10 de enero, sin hora (como la apuntó a mano)
await p.evaluate(async () => { const r = (await (await fetch('/diveglobe/data/diveboard.json')).json()).sites.find(x => x[4] === 'EG' && /^ras mohammed$/i.test(x[1])), s = [r[0], r[1], r[2], r[3]]; const db = await new Promise(r => { const o = indexedDB.open('diveglobe'); o.onsuccess = () => r(o.result) }); await new Promise(r => { const t = db.transaction('dives', 'readwrite'); t.objectStore('dives').put({ id: 'rm1', date: '2026-01-10', name: s[1], siteId: s[0], lat: s[2], lon: s[3], species: [], source: 'manual' }); t.oncomplete = r }) })
await p.reload(); await p.locator('.count').waitFor(); await p.waitForTimeout(1500)

// 1. buscar por población y animales en otro idioma
await find('dahab'); await shot('buscar-dahab'); const hits = await p.locator('.results button, .finder button').allTextContents().catch(() => [])
ok('buscar «Dahab» da puntos de Dahab', hits.filter(x => /Dahab/.test(x)).length >= 3, hits.slice(0, 6).join(' | '))
ok('cada punto dice su població', hits.some(x => /Canyon.*Dahab, Egipte/.test(x)), hits.find(x => /Canyon/.test(x)))
await find('whaleshark'); await p.waitForTimeout(1500); await shot('buscar-whaleshark'); ok('«whaleshark» en català: Tauró balena', /Tauró balena/.test(await p.locator('body').textContent()))
await p.keyboard.press('Escape')

// 2. sin entrar: el botón ofrece el enlace y explica que cal compte
await find('ras mohammed'); await p.locator('.results button, .finder button').filter({ hasText: /^Ras Mohammed/ }).first().click(); await p.locator('.site').waitFor(); await p.waitForTimeout(1200)
await p.locator('.site .addm > .btn').click(); await p.locator('.site .addm-menu .btn:has(.lucide-link-2)').click(); await shot('menu-sense-compte')
ok('sense compte: ho explica', /entrar amb el teu compte/.test(await p.locator('.site .addm-menu').textContent()))

// entrar con la entrada de prueba
await shut(); await p.locator('.mylog').click(); await p.waitForTimeout(800); await p.locator('.log .google').click(); await p.getByText('Entrada de prueba').waitFor()
const u = new URL(p.url()); u.searchParams.set('as', `Germana ${Date.now().toString(36)}`); await p.goto(u.href); await p.waitForURL(/diveglobe/); await p.locator('.count').waitFor(); await p.waitForTimeout(5000)

// 3. desde la ficha del punto, el álbum de Google: va a la inmersión de aquel día
await find('ras mohammed'); await p.locator('.results button, .finder button').filter({ hasText: /^Ras Mohammed/ }).first().click(); await p.locator('.site').waitFor(); await p.waitForTimeout(1200)
await p.locator('.site .addm > .btn').click(); await shot('menu'); await p.locator('.site .addm-menu .btn:has(.lucide-link-2)').click(); await p.locator('.linkin input').fill(G); await p.locator('.linkin .btn.primary').click()
await p.locator('.review2 .btn.primary').waitFor({ timeout: 90000 }); await p.waitForTimeout(1500); await shot('punt-revisar')
const picked = await p.locator('.pickdive input[type=radio]:checked + span').allTextContents()
ok('cada estona amb la immersió de Ras Mohammed marcada i recomanada', picked.length >= 1 && picked.every(x => /Ras Mohammed/.test(x) && /Recomanada/.test(x)), picked.join(' | '))
await p.locator('.review2 .btn.primary').click(); await p.locator('.review2').waitFor({ state: 'detached', timeout: 90000 }); await p.waitForTimeout(1500)
let d = await diary(); const gm = d.media.filter(m => m.link?.from === 'gphotos'); ok('totes les del Google van a la immersió', gm.length >= 1 && gm.every(m => m.diveId === 'rm1'), gm.map(m => m.diveId).join(','))
await shut()

// 4. des del diari, GoPro del 6 de gener: dues immersions noves, en dos punts diferents
await p.locator('.mylog').click(); await p.waitForTimeout(800); await p.locator('.log .addm > .btn').click(); await p.locator('.log .addm-menu .btn:has(.lucide-link-2)').click(); await p.locator('.linkin input').fill(P); await p.locator('.linkin .btn.primary').click()
await p.locator('.review2 .btn.primary').waitFor({ timeout: 180000 }); await p.waitForTimeout(1500); await shot('gopro-revisar')
const secs = p.locator('.review2 section'); ok('la finestra cap a la pantalla', await p.locator('dialog.modal').evaluate(d => d.scrollWidth <= d.clientWidth + 1)); ok('franja de la primera immersió', /09:26–09:5\d/.test(await secs.first().textContent()), (await secs.first().locator('p').first().textContent()))
 ok('dues estones separades (immersions del matí)', await secs.count() === 2, await secs.count())
ok('proposa immersió nova', (await p.locator('.pickdive input[type=radio]:checked + span').allTextContents()).every(x => /Immersió nova/.test(x)))
ok('sense punt no es pot desar', await p.locator('.review2 .btn.primary').isDisabled())
for (const [i, q] of [[0, 'dahab'], [1, 'jackson']]) { await secs.nth(i).locator('.sitepick input').fill(q); await p.waitForTimeout(700); if (i === 0) await shot('gopro-cercar'); await secs.nth(i).locator('.sitepick .hints button').first().click(); await p.waitForTimeout(300) }
await shot('gopro-punts'); ok('amb el punt ja es pot desar', !(await p.locator('.review2 .btn.primary').isDisabled()))
await p.locator('.review2 .btn.primary').click(); await p.locator('dialog.modal form').waitFor({ timeout: 120000 }); await p.waitForTimeout(800); await shot('gopro-completar')
ok('s’obre la immersió nova per completar-la', await p.locator('dialog.modal input[name=depth]').count() === 1)
d = await diary(); const nd = d.dives.filter(x => x.date.startsWith('2026-01-06')), gp = d.media.filter(m => m.link?.from === 'gopro')
ok('dues immersions noves el 6 de gener, a l’hora dels vídeos (sense el muntatge de l’app)', nd.length === 2 && nd.map(x => x.date.slice(11, 16)).sort().join() === '09:26,11:50', nd.map(x => `${x.date} ${x.name}`).join(' | '))
ok('cada vídeo a la seva', gp.length >= 18 && new Set(gp.map(m => m.diveId)).size === 2 && gp.every(m => nd.some(x => x.id === m.diveId)), `${gp.length} vídeos`)
console.log(bad ? `${bad} FALLOS` : 'TODO BIEN'); await b.close()
