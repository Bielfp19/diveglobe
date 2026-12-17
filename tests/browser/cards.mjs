// Cromos verificados: solo los que salen en una foto o un vídeo propio van a color; los demás, en blanco y negro.
//   SHOT=carpeta [URL=…] [MOBILE=1] node tests/browser/cards.mjs
import { launch } from './launch.mjs'
import { seed } from './seed.mjs'
const dir = process.env.SHOT ?? (await import('node:os')).tmpdir(), url = process.env.URL ?? 'http://localhost:4179/diveglobe/', phone = !!process.env.MOBILE, pre = phone ? 'm' : 'd'
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'OK ' : 'MAL', n, x) }
const b = await launch(), ctx = await b.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 820 }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone }); await ctx.addInitScript(() => { try { localStorage.setItem('lang', 'ca') } catch { /* about:blank */ } })
const p = await ctx.newPage(); p.on('pageerror', e => { bad++; console.log('PAGEERR', e.message.slice(0, 300)) }); const shot = n => p.screenshot({ path: `${dir}/${pre}-${n}.png` })
await p.goto(url); await p.locator('.count').waitFor({ timeout: 60000 }); await seed(p, { photos: true, seen: true }); await p.reload(); await p.locator('.count').waitFor(); await p.waitForTimeout(2500)
ok('al abrir no avisa de lo que ya tenías', await p.locator('.won[open]').count() === 0)
await p.locator('.mylog >> visible=true').click(); await p.locator('[data-go=album] >> visible=true').click(); await p.locator('.album .cards .cbtn').first().waitFor({ timeout: 30000 }); await p.waitForTimeout(1200); await shot('cromos-album')
const raw = await p.locator('.album .cards .cromo.raw').count(), all = await p.locator('.album .cards .cromo.got').count()
// en la siembra, el coral vermell (Carall Bernat) i la tortuga (Shaab) no surten a cap foto
ok('dos sin verificar, en blanco y negro', raw === 2, `${raw} de ${all}`); ok('los demás a color', all - raw >= 6)
ok('el gris se ve', await p.locator('.album .cromo.raw').first().evaluate(e => getComputedStyle(e).filter.includes('grayscale')))
await p.locator('.album .cards .cbtn:has(.cromo.raw)').first().click(); await p.locator('.hand-card[open]').waitFor(); await p.waitForTimeout(800); await shot('cromo-sense-verificar'); ok('el cromo explica cómo verificarlo', await p.locator('.hand-card .rawmsg').count() === 1)
console.log(bad ? `${bad} FALLOS` : 'TODO BIEN'); await b.close()
