// Puntos y clasificaciones con dos personas contra el servidor de prueba.
//   node tests/backend/server.ts 54329 data/cache/cuentas-test
//   VITE_SUPABASE_URL=http://localhost:54329 VITE_SUPABASE_KEY=x npx vite build --outDir data/cache/nube-dist && npx vite preview --outDir data/cache/nube-dist --port 4183
//   SHOT=carpeta [MOBILE=1] node tests/browser/points.mjs
import { launch } from './launch.mjs'
import { seed } from './seed.mjs'
const dir = process.env.SHOT ?? (await import('node:os')).tmpdir(), url = process.env.URL ?? 'http://localhost:4183/diveglobe/', api = process.env.API ?? 'http://localhost:54329', phone = !!process.env.MOBILE, pre = phone ? 'm' : 'd'
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'OK ' : 'MAL', n, x) }
const b = await launch(), opt = { viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 820 }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone }
const open = async () => { const ctx = await b.newContext(opt); await ctx.addInitScript(() => { try { localStorage.setItem('lang', 'es') } catch { /* about:blank */ } }); const p = await ctx.newPage(); p.on('pageerror', e => { bad++; console.log('PAGEERR', e.message.slice(0, 300)) }); return p }
const shot = (n, q) => q.screenshot({ path: `${dir}/${pre}-${n}.png` })
const tag = Date.now().toString(36)
const enter = async (p, who) => {
  await p.locator('.mylog >> visible=true').click(); await p.waitForTimeout(700); await p.locator('.log .google >> nth=0').click(); await p.getByText('Entrada de prueba').waitFor()
  const u = new URL(p.url()); u.searchParams.set('as', `${who} ${tag}`); await p.goto(u.href); await p.waitForURL(/diveglobe/); await p.locator('.count').waitFor(); await p.waitForTimeout(5000)
}
// la misma llamada que hace la web, con la sesión de esa persona
const rpc = (p, fn, args = {}) => p.evaluate(async ([api, fn, args]) => {
  const tok = JSON.parse(localStorage.getItem('dg-auth')).access_token
  const r = await fetch(`${api}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { authorization: `Bearer ${tok}`, apikey: 'x', 'content-type': 'application/json' }, body: JSON.stringify(args) }); return r.json()
}, [api, fn, args])
const stats = async p => { if (!await p.locator('.panel.nums').count()) { if (!await p.locator('.panel:visible .leaves').count()) await p.locator('.mylog >> visible=true').click(); await p.locator('.panel:visible .leaves button').nth(1).click() } await p.locator('.panel.nums').waitFor(); await p.waitForTimeout(800) }

// ── Mar, con diario: tiene puntos
const A = await open()
await A.goto(url); await A.locator('.count').waitFor({ timeout: 60000 }); await seed(A, { photos: false }); await A.reload(); await A.locator('.count').waitFor(); await A.waitForTimeout(1200)
await enter(A, 'Mar')
await stats(A); await A.locator('.nums .pts-b .hero').waitFor({ timeout: 20000 })
const pts = +(await A.locator('.nums .pts-b .hero b').textContent()).replace(/\D/g, ''); ok('tiene puntos', pts > 0, `${pts}`)
ok('desglose de cuatro líneas', await A.locator('.nums .ptsum li').count() === 4)
const sum = await A.locator('.nums .ptsum em').allTextContents(); ok('el desglose suma los puntos', sum.reduce((a, x) => a + +x.replace(/\D/g, ''), 0) === pts, sum.join(' + '))
ok('sin amigos: invita', await A.locator('.nums .board').first().locator('.ranks').count() === 0)
ok('no sale en la mundial sin pedirlo', !await A.locator('.nums .board .check input').isChecked())
ok('ni en la lista', await A.locator('.nums .board').nth(1).locator('li.you').count() === 0)
await A.locator('.nums .pts-b').scrollIntoViewIfNeeded(); await shot('p1-puntos', A)
await A.locator('.nums .seg .btn').nth(1).click(); await A.waitForTimeout(300); ok('cambia a siempre', await A.locator('.nums .seg .btn').nth(1).getAttribute('aria-pressed') === 'true')

// ── sale en la mundial, y se quita
await A.locator('.nums .board .check').click(); await A.waitForTimeout(2500)
ok('ahora sale', await A.locator('.nums .board .check input').isChecked() && await A.locator('.nums .board').nth(1).locator('li.you').count() === 1, await A.locator('.nums .board').nth(1).locator('.say').textContent().catch(() => ''))
await A.locator('.nums .board').nth(1).scrollIntoViewIfNeeded(); await shot('p2-mundial', A)
const w = await rpc(A, 'score_world', { season: null }); ok('la mundial no lleva identificadores', !JSON.stringify(w).includes('"id"'))
await A.locator('.nums .board .check').click(); await A.waitForTimeout(2500)
ok('se quita', !await A.locator('.nums .board .check input').isChecked() && await A.locator('.nums .board').nth(1).locator('li.you').count() === 0)

// ── Rita se hace amiga: la clasificación de amigos tiene a las dos
const B = await open(); await B.goto(url); await B.locator('.count').waitFor({ timeout: 60000 }); await enter(B, 'Rita')
const code = await rpc(A, 'invite_mine', { renew: false }); await rpc(B, 'invite_accept', { code })
await A.reload(); await A.locator('.count').waitFor(); await A.waitForTimeout(5000); await stats(A)
const rows = await A.locator('.nums .board').first().locator('.ranks li').allTextContents(); ok('amigos: las dos, Mar primero', rows.length === 2 && /Mar/.test(rows[0]), rows.join(' | '))
await A.locator('.nums .board').first().scrollIntoViewIfNeeded(); await shot('p3-amigos', A)

// ── un sobre abierto en una ficha se guarda en la nube
await A.locator('.search input').fill('dolfi nord'); await A.locator('.results button').first().click(); await A.locator('.panel.site').waitFor(); await A.waitForTimeout(4000)
const go = A.locator('.panel.site .gohere .btn.primary'); if (await go.count()) { await go.click(); await A.waitForTimeout(3000)
  const l = await rpc(A, 'missions_sync', { list: [] }); ok('el sobre está en la nube', Array.isArray(l) && l.some(m => /@\d{4}-\d\d-\d\d$/.test(m.key) && m.species.length === 6), JSON.stringify(l).slice(0, 160)) }
else ok('botón del sobre en la ficha', false)

await b.close(); console.log(bad ? `\n${bad} FALLOS` : '\nTODO BIEN'); process.exit(bad ? 1 : 0)
