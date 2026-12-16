// Cuentas, regalo, guía y amigos en directo, con dos personas contra el servidor de prueba.
//   node tests/backend/server.ts 54321
//   VITE_SUPABASE_URL=http://localhost:54321 VITE_SUPABASE_KEY=x npx vite build && npx vite preview --port 4179
//   SHOT=carpeta [MOBILE=1] [L=ca|es|en] node tests/browser/cloud.mjs
import { launch } from './launch.mjs'
import { seed } from './seed.mjs'
const dir = process.env.SHOT ?? (await import('node:os')).tmpdir(), url = process.env.URL ?? 'http://localhost:4179/diveglobe/', phone = !!process.env.MOBILE, pre = phone ? 'm' : 'd'
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'OK ' : 'MAL', n, x) }
const b = await launch(), opt = { viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 820 }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone, permissions: ['clipboard-read', 'clipboard-write'] }
const open = async () => { const ctx = await b.newContext(opt); await ctx.addInitScript(l => { try { localStorage.setItem('lang', l); Object.defineProperty(navigator, 'share', { value: undefined }) } catch { /* about:blank */ } }, process.env.L ?? 'ca'); const p = await ctx.newPage(); p.on('pageerror', e => { bad++; console.log('PAGEERR', e.message.slice(0, 400)) }); p.on('console', m => { if (/warn|error/.test(m.type()) && /sync|boot|errand|gift/.test(m.text())) console.log('   consola:', m.text().slice(0, 300)) }); return { ctx, p } }
const shot = (n, q) => q.screenshot({ path: `${dir}/${pre}-${n}.png` })
const wide = async (n, q) => ok('sin desbordamiento: ' + n, await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.panel:not([hidden] *) .body, dialog[open]')].every(e => getComputedStyle(e).overflowX === 'hidden' && e.matches('.present') ? [...e.querySelectorAll('.sky, .page > *, .hint')].every(x => { const r = x.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1 }) : e.scrollWidth <= e.clientWidth + 1)))
// cada pasada usa personas nuevas para no depender de la anterior
const tag = Date.now().toString(36), as = async (q, who) => { const u = new URL(q.url()); u.searchParams.set('as', `${who} ${tag}`); await q.goto(u.href); await q.waitForURL(/diveglobe/) }

// ── Biel entra con su diario
const A = await open(), p = A.p
await p.goto(url); await p.locator('.count').waitFor({ timeout: 60000 }); await seed(p); await p.reload(); await p.locator('.count').waitFor(); await p.waitForTimeout(1500)
await p.locator('.mylog').click(); await p.waitForTimeout(900); await shot('entrar', p)
await p.locator('.log .google >> nth=0').click(); await p.getByText('Entrada de prueba').waitFor(); await as(p, 'Biel'); await p.locator('.count').waitFor(); await p.waitForTimeout(6000)
ok('la dirección vuelve limpia', !p.url().includes('code='), p.url()); ok('con diario propio no salta la guía', await p.locator('.stepd').count() === 0)
await p.locator('.mylog').click(); await p.waitForTimeout(800); ok('franja con su nombre', (await p.locator('.me b').textContent()) === 'Biel', await p.locator('.me small').textContent()); await shot('diario-dentro', p)
await p.locator('.me').click(); await p.waitForTimeout(700); await shot('cuenta', p); await wide('cuenta', p); await p.locator('.masks button').nth(3).click(); await p.waitForTimeout(700)

// ── prepara el regalo
await p.locator('.account .btn.primary').click(); await p.waitForTimeout(700); await shot('regalo-form', p); await wide('formulario', p)
await p.locator('.giftp input[name=to]').fill('Ona'); await p.locator('.giftp textarea').fill('Fa deu anys que em portes la contrària a dalt i em dones la mà a baix.\n\nAquí hi ha tots els llocs on encara no hem anat. Tria el primer.')
for (const i of [0, 1]) await p.locator('.giftp .check').nth(i).click()
await p.locator('.giftp form .btn.primary').click(); await p.locator('.gcard').first().waitFor({ timeout: 15000 }); await p.waitForTimeout(700); await shot('regalo-hecho', p); await wide('tarjeta', p)
await p.locator('.giftp .row .btn').first().click(); await p.waitForTimeout(300); const link = await p.evaluate(() => navigator.clipboard.readText()); ok('enlace corto', /#obre=[0-9a-f]{32}$/.test(link), link)
if (!phone) { await p.emulateMedia({ media: 'print' }); await p.waitForTimeout(300); await shot('imprimir', p); await p.emulateMedia({ media: null }) }
await p.locator('.giftp .row .btn:has(.lucide-eye)').click(); await p.locator('.present[open]').waitFor(); await p.waitForTimeout(900); ok('quien regala puede probarlo', await p.locator('.tug').count() === 1); await p.locator('.present .out').click()

// ── Ona lo abre
const B = await open(), q = B.p; await q.goto(link); await q.locator('.present .tug').waitFor({ timeout: 60000 }); await q.waitForTimeout(1500); await shot('paquete', q); await wide('paquete', q)
{ const r = await q.locator('.tug').boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2; await q.mouse.move(x, y); await q.mouse.down(); await q.mouse.move(x + 14, y + 40, { steps: 6 }); await q.waitForTimeout(120); await shot('paquete-tirando', q); ok('a medias sigue atado', await q.locator('.present.tied').count() === 1); await q.mouse.move(x + 30, y + 170, { steps: 10 }); await q.waitForTimeout(90); await shot('paquete-salta', q); await q.mouse.up() }
await q.locator('.sheet').waitFor(); await q.waitForTimeout(1700); await shot('carta', q); await wide('carta', q); ok('trae los sellos', await q.locator('.page .stamp').count() === 2)
await q.locator('.page .google').click(); await q.getByText('Entrada de prueba').waitFor(); await as(q, 'Ona')
await q.waitForTimeout(350); await shot('desfent', q); await q.locator('.suit').waitFor({ timeout: 30000 }); await q.waitForTimeout(800); await shot('guia1-mascara', q); await wide('máscara', q); ok('saluda por su nombre', (await q.locator('.suit h2').textContent()).includes('Ona'))
await q.locator('.suit .masks button').nth(2).click(); await q.locator('.suit .huge2').click(); await q.locator('.seen .cbtn').first().waitFor({ timeout: 30000 }); await q.waitForTimeout(3500); await shot('guia2-vist', q); await wide('qué viste', q); ok('propone los del amigo', await q.locator('.seen .cbtn').count() > 2, await q.locator('.seen .cbtn').count() + ' cromos')
await q.locator('.seen .cbtn').nth(0).click(); await q.locator('.seen .cbtn').nth(1).click(); await q.locator('.seen .primary').click(); await q.locator('.won[open]').waitFor({ timeout: 10000 }); await q.waitForTimeout(2500); await shot('guia2-cromos', q); await q.locator('.won .primary').click()
await q.locator('.coach.at-pack').waitFor(); await q.locator('.sealed').waitFor({ timeout: 30000 }); await q.waitForTimeout(2500); await shot('guia3-sobre', q); ok('el sobre se ve', await q.locator('.sealed').evaluate(e => { const r = e.getBoundingClientRect(), x = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!x?.closest('.sealed') })); await q.locator('.sealed').click(); await q.waitForTimeout(1500); await shot('guia3-obert', q)
await q.locator('.coach .primary').click(); await q.locator('.coach.at-reef').waitFor(); await q.waitForTimeout(800); await shot('guia4-escull', q); await q.locator('.coach .primary').click(); await q.locator('.reefview[open]').waitFor(); await q.waitForTimeout(2500); await shot('guia4-dins', q); await q.locator('.reefview header .icon').click()
await q.locator('.coach.at-relive').waitFor(); await q.waitForTimeout(400); await q.locator('.coach .primary').click(); await q.locator('.replay[open]').waitFor(); await q.waitForTimeout(1500); await q.locator('.replay header .icon').last().click()
await q.locator('.coach.at-pal').waitFor(); await q.waitForTimeout(1200); await shot('guia5-amic', q); ok('ya son amigos', (await q.locator('.friend h2').textContent()) === 'Biel'); await q.locator('.coach .primary').click()
await q.locator('.stepd.yours').waitFor(); await q.waitForTimeout(500); await shot('guia6-teu', q); await wide('final', q); await q.locator('.opts .btn').last().click(); await q.waitForTimeout(500); ok('la guía termina', await q.locator('.coach, .stepd').count() === 0)
await q.reload(); await q.locator('.count').waitFor(); await q.waitForTimeout(5000); ok('y no vuelve', await q.locator('.coach, .stepd').count() === 0); await q.locator('.mylog').click(); await q.waitForTimeout(700); ok('las inmersiones están en su diario', await q.locator('.log .dives li').count() === 2); await shot('diari-ona', q)

// ── aviso a Biel, y amigos en directo
await p.reload(); await p.locator('.hello[open]').waitFor({ timeout: 30000 }); await p.waitForTimeout(700); ok('Biel se entera', (await p.locator('.hello h2').textContent()) === 'Ona'); await shot('avis', p); await p.locator('.hello .primary').click(); await p.locator('.friend').waitFor(); await p.waitForTimeout(1500); ok('con los animales de Ona', await p.locator('.friend .duel').count() === 1); await shot('amic-directe', p); await p.reload(); await p.locator('.count').waitFor(); await p.waitForTimeout(5000); ok('el aviso no se repite', await p.locator('.hello[open]').count() === 0)

// ── el mismo enlace, otra persona; y un regalo anulado
const C = await open(), r = C.p; await r.goto(link); await r.locator('.plain').waitFor({ timeout: 60000 }); await r.waitForTimeout(1500); ok('otro no puede quedárselo', await r.locator('.tug').count() === 0); await shot('ja-obert', r)
await r.goto('about:blank'); await r.goto(url + '#obre=' + '0'.repeat(32)); await r.locator('.plain .btn').waitFor({ timeout: 60000 }); ok('enlace anulado: lo dice', await r.locator('.tug').count() === 0); await r.locator('.plain .btn').click()

// ── invitación de amistad
await p.locator('.mylog').click(); await p.locator('.leaves:visible button').nth(3).click(); await p.waitForTimeout(500); await p.locator('.friends .b-mine .primary').click(); await p.locator('.friends .msg').waitFor(); const hola = await p.evaluate(() => navigator.clipboard.readText()); await shot('amics', p); await wide('amigos', p); ok('enlace de amistad', /#hola=[0-9a-f]{32}$/.test(hola))
await r.goto('about:blank'); await r.goto(hola); await r.locator('.hello .google').waitFor({ timeout: 60000 }); await r.waitForTimeout(500); await shot('convit', r); await r.locator('.hello .google').click(); await r.getByText('Entrada de prueba').waitFor(); await as(r, 'Pau'); await r.locator('.friend').waitFor({ timeout: 30000 }); ok('Pau y Biel ya son amigos', (await r.locator('.friend h2').textContent()) === 'Biel')
await C.ctx.close()

// ── mismo Biel en otro aparato: diario y fotos
const D = await open(), s = D.p; await s.goto(url); await s.locator('.count').waitFor({ timeout: 60000 }); await s.locator('.mylog').click(); await s.locator('.log .google >> nth=0').click(); await s.getByText('Entrada de prueba').waitFor(); await as(s, 'Biel'); await s.locator('.count').waitFor({ timeout: 60000 }); const t0 = Date.now(); let got
const count = () => s.evaluate(async () => { const n = localStorage.getItem('db') ?? 'diveglobe', d = await new Promise(r => { const o = indexedDB.open(n); o.onsuccess = () => r(o.result) }), all = k => new Promise(r => { const q = d.transaction(k).objectStore(k).getAll(); q.onsuccess = () => r(q.result) }); const m = await all('media'); return { dives: (await all('dives')).length, media: m.length, thumbs: m.filter(x => x.thumb).length } })
do { await s.waitForTimeout(1500); got = await count() } while (got.thumbs < 5 && Date.now() - t0 < 45000)
ok('diario y fotos en el segundo aparato', got.dives > 5 && got.thumbs === 5, JSON.stringify(got) + ` en ${Math.round((Date.now() - t0) / 1000)} s`); await s.locator('.mylog').click(); await s.waitForTimeout(1200); await shot('segon', s)
// borrar un compte
await s.locator('.me').click(); const del = s.locator('.account .danger'); await del.click(); await s.waitForTimeout(300); await shot('esborrar', s); /* con una sincronización en marcha, que es cuando se podía quedar a medias */ await s.evaluate(() => dispatchEvent(new Event('online'))); await s.waitForTimeout(320); await del.click(); await s.locator('.me').waitFor({ state: 'detached', timeout: 20000 }).catch(() => {}); await s.waitForTimeout(2500); ok('cuenta borrada: se sale y no queda diario', await s.locator('.me').count() === 0); await s.locator('.mylog').click(); await s.waitForTimeout(500); ok('diario vacío', await s.locator('.log .dives li').count() === 0)
await p.evaluate(() => dispatchEvent(new Event('online'))); await p.waitForTimeout(3000)
console.log(bad ? `${bad} FALLOS` : 'TODO BIEN'); await b.close()
