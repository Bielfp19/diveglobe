// Dos personas en dos navegadores: se hacen amigas y combaten en un punto. Contra el Supabase de juguete:
//   node tests/backend/server.ts 54329
//   VITE_SUPABASE_URL=http://localhost:54329 VITE_SUPABASE_KEY=x npx vite build --outDir data/cache/nube-dist && npx vite preview --outDir data/cache/nube-dist --port 4183
//   SHOT=carpeta [URL=…] [L=es] [MOBILE=1] node tests/browser/duel.mjs
import { launch } from './launch.mjs'
import { seed } from './seed.mjs'
const dir = process.env.SHOT ?? (await import('node:os')).tmpdir(), url = process.env.URL ?? 'http://localhost:4183/diveglobe/', phone = !!process.env.MOBILE, pre = phone ? 'm' : 'd'
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'OK ' : 'MAL', n, x) }
const b = await launch(), opt = { viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 820 }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone, permissions: ['clipboard-read', 'clipboard-write'] }
const open = async () => { const ctx = await b.newContext(opt); await ctx.addInitScript(l => { try { localStorage.setItem('lang', l); Object.defineProperty(navigator, 'share', { value: undefined }) } catch { /* about:blank */ } }, process.env.L ?? 'es'); const p = await ctx.newPage(); p.on('pageerror', e => { bad++; console.log('PAGEERR', e.message.slice(0, 300)) }); p.on('console', m => { if (/warn|error/.test(m.type()) && /duel|sync|boot/.test(m.text())) console.log('   consola:', m.text().slice(0, 300)) }); return p }
const shot = (n, q) => q.screenshot({ path: `${dir}/${pre}-${n}.png` }), tag = Date.now().toString(36), as = async (q, who) => { const u = new URL(q.url()); u.searchParams.set('as', `${who} ${tag}`); await q.goto(u.href); await q.waitForURL(/diveglobe/) }
const ready = async q => { await q.goto(url); await q.locator('.count').waitFor({ timeout: 60000 }); await seed(q, { photos: false }); await q.reload(); await q.locator('.count').waitFor() }
/** Elige cinco cromos; los que rompen una regla avisan y no entran. */
const team = async (q, back = false) => { const cards = q.locator('.duelbox .cards .cbtn'); await cards.first().waitFor({ timeout: 60000 }); let warned = false; const all = await cards.count(); for (let k = 0; k < all && await q.locator('.duelbox .cbtn[aria-pressed=true]').count() < 5; k++) { await cards.nth(back ? all - 1 - k : k).click(); await q.waitForTimeout(120); if (await q.locator('.duelbox .msg[role=alert]').count()) warned = true } return { n: await q.locator('.duelbox .cbtn[aria-pressed=true]').count(), warned } }

// Ana entra, Bru abre su enlace y entra: ya son amigos
const A = await open(); await ready(A); await A.locator('.mylog').click(); await A.locator('.log .google').click(); await A.getByText('Entrada de prueba').waitFor(); await as(A, 'Ana'); await A.locator('.count').waitFor({ timeout: 60000 }); await A.waitForTimeout(5000)
await A.locator('.mylog').click(); await A.locator('.leaves:visible button').nth(2).click(); await A.waitForTimeout(500); await A.locator('.friends .b-mine .primary').click(); await A.locator('.friends .msg').waitFor(); const hola = await A.evaluate(() => navigator.clipboard.readText()); ok('enlace de amistad', /#hola=/.test(hola))
const B = await open(); await ready(B); await B.goto(hola); await B.locator('.hello .google').waitFor({ timeout: 60000 }); await B.locator('.hello .google').click(); await B.getByText('Entrada de prueba').waitFor(); await as(B, 'Bru'); await B.locator('.friend').waitFor({ timeout: 30000 }); ok('Bru y Ana son amigos', /Ana/.test(await B.locator('.friend h2').textContent()))
await A.reload(); await A.locator('.count').waitFor(); const told = await A.locator('.hello[open]').waitFor({ timeout: 20000 }).then(() => true, () => false); console.log('   aviso de amistad al recargar:', told)
if (told) await A.locator('.hello .primary').click(); else { await A.locator('.mylog').click(); await A.locator('.leaves:visible button').nth(2).click(); await A.locator('.pals .go', { hasText: 'Bru' }).click({ timeout: 30000 }) } await A.locator('.friend').waitFor(); await A.waitForTimeout(1200)

// Ana reta a Bru en un punto
const go = A.locator('.friend .duels-b .primary'); ok('en la ficha del amigo se le puede retar', await go.count() === 1); await go.click(); await A.locator('.duelbox').waitFor(); await A.waitForTimeout(600); await shot('combat-punt', A)
const spots = A.locator('.duelbox .pills button'); ok('propone los puntos de los dos', await spots.count() > 2, (await spots.allTextContents()).slice(0, 4).join(' | ')); await spots.first().click()
const a = await team(A); await A.waitForTimeout(500); await shot('combat-equip', A); ok('Ana elige 5 y las reglas avisan', a.n === 5, JSON.stringify(a))
ok('cada cromo dice cuánto vale aquí', await A.locator('.duelbox .cbtn .away').count() > 5); await A.locator('.duelbox .stick .primary').click(); await A.locator('.duelbox .verdict, .duelbox .tally').first().waitFor({ timeout: 20000 }); await shot('combat-espera', A); ok('Ana espera a Bru', /Esperando/.test(await A.locator('.duelbox').textContent()))

// a Bru le avisan y elige sin ver el equipo de Ana
await B.reload(); await B.locator('.count').waitFor(); await B.locator('.mylog').click(); await B.waitForTimeout(800); const ping = B.locator('.leaves .ping'); await ping.waitFor({ timeout: 40000 }); ok('a Bru le avisan', (await ping.textContent()) === '1')
await B.locator('.leaves:visible button').nth(2).click(); await B.waitForTimeout(600); await shot('combat-avis', B); await B.locator('.duels .go.turn').click(); await B.locator('.duelbox').waitFor(); ok('Bru no ve el equipo de Ana', await B.locator('.duelbox .tally').count() === 0)
const bb = await team(B, true); ok('Bru elige', bb.n === 5, JSON.stringify(bb)); await B.locator('.duelbox .stick .primary').click(); await B.locator('.duelbox .verdict').waitFor({ timeout: 20000 }); await B.waitForTimeout(800); await shot('combat-final-bru', B)
const vb = await B.locator('.duelbox .verdict').textContent()

// Ana ve lo mismo sin tocar nada
await A.locator('.duelbox .verdict').waitFor({ timeout: 20000 }); await A.waitForTimeout(800); await shot('combat-final-ana', A); const va = await A.locator('.duelbox .verdict').textContent()
const score = v => (/(\d+)–(\d+)/.exec(v) ?? []).slice(1).map(Number); ok('los dos ven el mismo resultado', score(va).join() === score(vb).reverse().join(), `${va} / ${vb}`)
ok('cada animal explica sus puntos', await A.locator('.duelbox .tally li').count() === 10)
await A.locator('.duelbox .shut2').click(); await A.waitForTimeout(500); if (!await A.locator('.leaves:visible').count()) await A.locator('.mylog').click(); await A.locator('.leaves:visible button').nth(2).click(); await A.waitForTimeout(800); await shot('combat-marcador', A); ok('el marcador cuenta el combate', await A.locator('.friends table.score2 tbody tr').count() === 1)
console.log(bad ? `${bad} FALLOS` : 'TODO BIEN'); await b.close()
