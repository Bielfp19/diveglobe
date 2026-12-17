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
const ready = async q => { await q.goto(url); await q.locator('.count').waitFor({ timeout: 60000 }); await seed(q, { photos: true, seen: true }); await q.reload(); await q.locator('.count').waitFor() }
/** Elige cinco cromos; los que rompen una regla avisan y no entran. */
const team = async (q, back = false) => { const cards = q.locator('.duelbox .cards .cbtn'); await cards.first().waitFor({ timeout: 60000 }); let warned = false; const all = await cards.count(); for (let k = 0; k < all && await q.locator('.duelbox .cbtn[aria-pressed=true]').count() < 5; k++) { await cards.nth(back ? all - 1 - k : k).click(); await q.waitForTimeout(120); if (await q.locator('.duelbox .msg[role=alert]').count()) warned = true } return { n: await q.locator('.duelbox .cbtn[aria-pressed=true]').count(), warned } }

// Ana entra, Bru abre su enlace y entra: ya son amigos
const A = await open(); await ready(A); await A.locator('.mylog >> visible=true').click(); await A.locator('.log .google >> nth=0').click(); await A.getByText('Entrada de prueba').waitFor(); await as(A, 'Ana'); await A.locator('.count').waitFor({ timeout: 60000 }); await A.waitForTimeout(5000)
await A.locator('.mylog >> visible=true').click(); await A.locator('[data-go=friends] >> visible=true').click(); await A.waitForTimeout(500); await A.locator('.friends .b-mine .primary').click(); await A.locator('.friends .msg').waitFor(); const hola = await A.evaluate(() => navigator.clipboard.readText()); ok('enlace de amistad', /#hola=/.test(hola))
const B = await open(); await ready(B); await B.goto(hola); await B.locator('.hello .google').waitFor({ timeout: 60000 }); await B.locator('.hello .google').click(); await B.getByText('Entrada de prueba').waitFor(); await as(B, 'Bru'); await B.locator('.friend').waitFor({ timeout: 30000 }); ok('Bru y Ana son amigos', /Ana/.test(await B.locator('.friend h2').textContent()))
await A.reload(); await A.locator('.count').waitFor(); const told = await A.locator('.hello[open]').waitFor({ timeout: 20000 }).then(() => true, () => false); console.log('   aviso de amistad al recargar:', told)
if (told) await A.locator('.hello .primary').click(); else { await A.locator('.mylog >> visible=true').click(); await A.locator('[data-go=friends] >> visible=true').click(); await A.locator('.pals .go', { hasText: 'Bru' }).click({ timeout: 30000 }) } await A.locator('.friend').waitFor(); await A.waitForTimeout(1200)

const duels = async p => { if (!phone) return p.locator('.top .duelbtn').click(); const b = p.locator('.friends .duels-b .btn >> visible=true'); if (!await b.count()) await p.locator('[data-go=friends] >> visible=true').click(); await b.click() }
const ping = async p => { if (!phone) return p.locator('.top .duelbtn .ping'); await p.locator('[data-go=friends] >> visible=true').click(); await p.locator('.panel.friends').waitFor(); return p.locator('.friends .duels-b .ping') }
// Ana abre «Combate» en la barra de arriba, lee cómo se juega y reta a Bru en tres pasos
if (phone) ok('la barra de arriba cabe en el móvil', await A.locator('.top .acts').evaluate(e => e.getBoundingClientRect().right <= innerWidth + 1))
await A.locator('.shut').first().click().catch(() => {}); await duels(A); await A.locator('.duels-p').waitFor(); ok('cómo se juega, la primera vez', await A.locator('.duels-p .how3 li').count() === 3); await shot('combat-pantalla', A)
await A.locator('.duels-p .b-1 .btn').click(); ok('y luego se esconde', await A.locator('.duels-p .b-1 .how3').count() === 0)
await A.locator('.duels-p .dare-new .go', { hasText: 'Bru' }).click(); await A.locator('.duelbox').waitFor(); await A.waitForTimeout(600); await shot('combat-punt', A)
ok('los tres pasos', await A.locator('.duelbox .steps3 li').count() === 3); const drawn = A.locator('.duelbox .drawsite'); await drawn.waitFor({ timeout: 60000 }); const first = await drawn.locator('b').textContent(); ok('sale un punto al azar', !!first, first)
await A.locator('.duelbox .row .btn:not(.primary)').click(); await A.locator('.duelbox .row .primary:not([disabled])').waitFor({ timeout: 60000 }); const other = await drawn.locator('b').textContent(); ok('«Otro punto» cambia de punto', other !== first, other); await shot('combat-sorteig', A); await A.locator('.duelbox .row .primary').click()
await A.locator('.duelbox .auto').click({ timeout: 60000 }); ok('solo se pueden elegir los cromos verificados', await A.locator('.duelbox .cards .cbtn').count() === 7, await A.locator('.duelbox .cards .cbtn').count()); await A.waitForTimeout(300); ok('«Elige por mí» pone 5 que cumplen las reglas', await A.locator('.duelbox .cbtn[aria-pressed=true]').count() === 5 && !await A.locator('.duelbox .msg[role=alert]').count()); await shot('combat-equip', A)
ok('no se dice qué vive allí', await A.locator('.duelbox .cbtn .away').count() === 0); await A.locator('.duelbox .stick .primary').click(); await A.locator('.duelbox .tally').first().waitFor({ timeout: 20000 }); ok('Ana espera a Bru', /Esperando/.test(await A.locator('.duelbox').textContent()))
await A.locator('.duelbox .row .primary', { hasText: 'Bru' }).click(); await A.locator('.duelbox .msg[role=status]').waitFor(); const link = (await A.evaluate(() => navigator.clipboard.readText())).match(/https?:\S+/)?.[0] ?? ''; ok('«Avisar a Bru» copia un enlace al combate', /[?&]duel=/.test(link), link.replace(/duel=.*/, 'duel=…')); await shot('combat-espera', A)
await A.locator('.duelbox .shut2').click()

// a Bru le sale el aviso al abrir la web; dice «ahora no» y el botón de arriba se lo recuerda
await B.reload(); await B.locator('.count, .panel').first().waitFor(); const news = B.locator('.duelnews[open]'); await news.waitFor({ timeout: 40000 }); await B.waitForTimeout(500); await shot('combat-avis', B); ok('el aviso dice quién y dónde', /Ana/.test(await news.textContent()))
await news.locator('.btn:not(.primary)').click(); await B.waitForTimeout(300); ok('el botón Combate lleva la cuenta', (await (await ping(B)).textContent()) === '1')
// y abre el enlace de Ana: va directo a elegir, sin ver el equipo de Ana
await B.goto(link); await B.locator('.duelbox').waitFor({ timeout: 40000 }); await B.locator('.duelbox .cards .cbtn').first().waitFor({ timeout: 60000 }); ok('el enlace abre el combate', /Ana/.test(await B.locator('.duelbox .say').textContent())); ok('Bru no ve el equipo de Ana', await B.locator('.duelbox .tally').count() === 0)
const bb = await team(B, true); ok('Bru elige a mano', bb.n === 5, JSON.stringify(bb)); await B.locator('.duelbox .stick .primary').click(); await B.locator('.duelbox .verdict').waitFor({ timeout: 20000 }); await B.waitForTimeout(800); await shot('combat-final-bru', B)
const vb = await B.locator('.duelbox .verdict').textContent()

// Ana vuelve: le sale el resultado, el mismo que ve Bru
await A.reload(); await A.locator('.count, .panel').first().waitFor(); const res = A.locator('.duelnews[open]'); await res.waitFor({ timeout: 40000 }); await A.waitForTimeout(500); await shot('combat-resultat', A); const va = await res.locator('h2').textContent()
const score = v => (/(\d+)–(\d+)/.exec(v) ?? []).slice(1).map(Number); ok('los dos ven el mismo resultado', score(va).length === 2 && score(va).join() === score(vb).reverse().join(), `${va} / ${vb}`)
await res.locator('.primary').click(); await A.locator('.duelbox .verdict').waitFor({ timeout: 20000 }); ok('cada animal explica sus puntos', await A.locator('.duelbox .tally li').count() === 10); ok('al final se puede ir a conocer el punto', await A.locator('.duelbox .row .btn', { hasText: 'Descubre' }).count() === 1); await shot('combat-final-ana', A)
await A.locator('.duelbox .shut2').click(); await A.waitForTimeout(400); ok('ya no hay nada pendiente', await (await ping(A)).count() === 0)
await duels(A); await A.locator('.duels-p').waitFor(); await A.waitForTimeout(500); await shot('combat-marcador', A); ok('el marcador cuenta el combate', await A.locator('.duels-p table.score2 tbody tr').count() === 1)
await A.reload(); await A.locator('.count').waitFor(); await A.waitForTimeout(6000); ok('el resultado visto no vuelve a avisar', await A.locator('.duelnews[open]').count() === 0)
console.log(bad ? `${bad} FALLOS` : 'TODO BIEN'); await b.close()
