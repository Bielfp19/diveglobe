// Enlaces de Google Fotos y GoPro, de verdad: hace falta red y dos enlaces compartidos públicos (no se guardan en el repositorio).
//   node tests/backend/server.ts 54329
//   VITE_SUPABASE_URL=http://localhost:54329 VITE_SUPABASE_KEY=x npx vite build --outDir data/cache/nube-dist && npx vite preview --outDir data/cache/nube-dist --port 4183
//   G=<álbum de Google Fotos con un vídeo> P=<colección de GoPro> SHOT=carpeta [MOBILE=1] [L=es] node tests/browser/links.mjs
import { launch } from './launch.mjs'
import { seed } from './seed.mjs'
const dir = process.env.SHOT ?? (await import('node:os')).tmpdir(), url = process.env.URL ?? 'http://localhost:4183/diveglobe/', phone = !!process.env.MOBILE, pre = phone ? 'm' : 'd', G = process.env.G, P = process.env.P
if (!G || !P) throw new Error('faltan G y P')
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'OK ' : 'MAL', n, x) }
const b = await launch(), ctx = await b.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 820 }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone })
await ctx.addInitScript(l => { try { localStorage.setItem('lang', l) } catch { /* about:blank */ } }, process.env.L ?? 'es')
const p = await ctx.newPage(), asked = []; p.on('pageerror', e => { bad++; console.log('PAGEERR', e.message.slice(0, 300)) }); p.on('request', r => { if (/functions\/v1\/nube/.test(r.url())) asked.push(new URL(r.url()).searchParams.get('do')) })
const miss = new Set(); p.on('response', r => { if (r.status() >= 400) { const k = r.status() + ' ' + r.url().replace(/[?#].*/, '').slice(0, 90); if (!miss.has(k)) { miss.add(k); console.log('   respuesta', k) } } })
p.on('console', m => { if (/error/.test(m.type()) && !/favicon|ERR_ABORTED|Failed to load resource/.test(m.text())) console.log('   consola:', m.text().slice(0, 200)) })
const shot = n => p.screenshot({ path: `${dir}/${pre}-${n}.png` }), diary = () => p.evaluate(() => new Promise(r => { const o = indexedDB.open('diveglobe'); o.onsuccess = () => { const t = o.result.transaction(['dives', 'media']), d = t.objectStore('dives').getAll(), m = t.objectStore('media').getAll(); t.oncomplete = () => r({ dives: d.result, media: m.result.map(x => ({ ...x, thumb: x.thumb?.size })) }) } }))

await p.goto(url); await p.locator('.count').waitFor({ timeout: 60000 }); await seed(p, { photos: false }); await p.reload(); await p.locator('.count').waitFor(); await p.waitForTimeout(1200)
await p.locator('.mylog').click(); await p.waitForTimeout(800); await p.locator('.log .google').click(); await p.getByText('Entrada de prueba').waitFor()
const u = new URL(p.url()); u.searchParams.set('as', `Biel ${Date.now().toString(36)}`); await p.goto(u.href); await p.waitForURL(/diveglobe/); await p.locator('.count').waitFor(); await p.waitForTimeout(5000)

// 1. en una inmersión ya apuntada: pegar el álbum de Google
await p.locator('.mylog').click(); await p.waitForTimeout(700); await p.locator('.log .dives .go').first().click(); await p.locator('.dive').waitFor(); await p.waitForTimeout(700)
await p.locator('.dive .addm > .btn').click(); await p.locator('.dive .addm-menu .btn:has(.lucide-link-2)').click(); await p.locator('.linkin input').fill(G); await shot('enlace-pegar'); await p.locator('.linkin .btn.primary').click()
await p.locator('.review2 .btn.primary').waitFor({ timeout: 60000 }); await p.waitForTimeout(1500); await shot('enlace-revisar'); ok('se ve la miniatura de la nube', await p.locator('.review2 .strip img').evaluate(i => i.complete && i.naturalWidth > 0))
await p.locator('.review2 .btn.primary').click(); await p.locator('.review2').waitFor({ state: 'detached', timeout: 60000 }); await p.waitForTimeout(1500)
let d = await diary(), g = d.media.find(m => m.link?.from === 'gphotos'); ok('queda guardado con su enlace y su miniatura', !!g && g.thumb > 2000 && g.kind === 'video' && !g.full, JSON.stringify(g && { ...g, link: { ...g.link, share: '…', pic: '…' } }))
while (await p.locator('dialog[open]').count()) { await p.keyboard.press('Escape'); await p.waitForTimeout(400) }
// el visor lo reproduce desde la nube
await p.locator('.dive .shot').first().click(); await p.waitForTimeout(4000); await shot('enlace-visor'); ok('el visor reproduce el vídeo de la nube', await p.locator('.dip video').evaluate(v => v.readyState >= 2 && v.videoWidth > 0).catch(() => false))
await p.keyboard.press('Escape'); await p.waitForTimeout(500)
// pegarlo otra vez no lo repite
await p.locator('.dive .addm > .btn').click(); await p.locator('.dive .addm-menu .btn:has(.lucide-link-2)').click(); await p.locator('.linkin input').fill(G); await p.locator('.linkin .btn.primary').click(); await p.waitForTimeout(4000); ok('el mismo enlace no se repite', /ya estaba/i.test(await p.locator('.review2').textContent())); await p.keyboard.press('Escape'); await p.waitForTimeout(500)
// reconocer el vídeo de la nube: se mira segundo a segundo
const go = p.locator('.dive .btn:has(.lucide-flashlight)'); await go.click(); await p.locator('.who .cut .btn.primary').click(); await p.locator('.who.on').waitFor({ timeout: 240000 })
await p.locator('.pickw .cbtn').first().waitFor({ timeout: 180000 }); await p.waitForTimeout(3000); await shot('enlace-reconocer'); ok('el vídeo de la nube se mira por instantes', await p.locator('.film button').count() > 1, await p.locator('.film button').count())
ok('con barra para mirar cualquier segundo', await p.locator('.sec input').count() === 1)
await p.locator('.pickw .cbtn').first().click(); await p.locator('.who footer > .btn').click(); await p.waitForTimeout(1500)
d = await diary(); g = d.media.find(m => m.link?.from === 'gphotos'); ok('se apunta el animal con su segundo', g?.seen?.length === 1 && g.marks?.length === 1, JSON.stringify([g?.seen, g?.marks]))
while (await p.locator('dialog[open]').count()) { await p.keyboard.press('Escape'); await p.waitForTimeout(400) }

// 2. al dar de alta una inmersión nueva, con el enlace de GoPro
await p.locator('.mylog').click(); await p.waitForTimeout(700); await p.getByRole('button', { name: /Añadir una a mano|Afegeix-ne una a mà|Add one by hand/ }).click(); await p.locator('dialog.modal form').waitFor()
await p.locator('dialog.modal .field').first().fill('Cova de la Vaca'); await p.waitForTimeout(600); await p.locator('dialog.modal .hints button').first().click().catch(() => {})
await p.locator('dialog.modal input[name=date]').fill('2026-01-09'); await p.locator('.media-in .lnk input').fill(P); await shot('alta-con-enlace'); await p.locator("dialog.modal .row .btn.primary").click()
await p.locator('.review2 .btn.primary').waitFor({ timeout: 60000 }); await p.waitForTimeout(1500); await shot('alta-revisar'); await p.locator('.review2 .btn.primary').click(); await p.locator('.review2').waitFor({ state: 'detached', timeout: 60000 }); await p.waitForTimeout(1500)
d = await diary(); const nd = d.dives.find(x => x.date.startsWith('2026-01-09')), gp = d.media.find(m => m.link?.from === 'gopro'); ok('la foto de GoPro va a la inmersión nueva', !!nd && gp?.diveId === nd.id && gp.thumb > 2000, JSON.stringify([nd?.name, gp?.diveId === nd?.id, gp?.thumb]))
ok('las llamadas pasan por la función', asked.includes('list') && asked.includes('get'), asked.join(','))
console.log(bad ? `${bad} FALLOS` : 'TODO BIEN'); await b.close()
