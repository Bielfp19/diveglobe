// Copias por si se rompe un enlace: hace falta red y dos enlaces compartidos públicos (no se guardan en el repositorio).
//   node tests/backend/server.ts 54329
//   VITE_SUPABASE_URL=http://localhost:54329 VITE_SUPABASE_KEY=x npx vite build --outDir data/cache/nube-dist && npx vite preview --outDir data/cache/nube-dist --port 4183
//   G=<álbum de Google Fotos con un vídeo> P=<colección de GoPro> SHOT=carpeta [MOBILE=1] [L=es] node tests/browser/keep.mjs
// Guarda los dos enlaces, espera a que se hagan las copias pequeñas, enseña el espacio usado y luego rompe los enlaces: el visor tiene que seguir enseñándolo todo.
import { launch } from './launch.mjs'
import { seed } from './seed.mjs'
const dir = process.env.SHOT ?? (await import('node:os')).tmpdir(), url = process.env.URL ?? 'http://localhost:4183/diveglobe/', phone = !!process.env.MOBILE, pre = phone ? 'm' : 'd', G = process.env.G, P = process.env.P
if (!G || !P) throw new Error('faltan G y P')
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'OK ' : 'MAL', n, x) }
const b = await launch(), ctx = await b.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 820 }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone })
await ctx.addInitScript(l => { try { localStorage.setItem('lang', l) } catch { /* about:blank */ } }, process.env.L ?? 'es')
const p = await ctx.newPage(); p.on('pageerror', e => { bad++; console.log('PAGEERR', e.message.slice(0, 300)) })
p.on('console', m => { if (/error|warn/.test(m.type()) && !/favicon|ERR_ABORTED|Failed to load resource/.test(m.text())) console.log('   consola:', m.text().slice(0, 200)) })
const shot = n => p.screenshot({ path: `${dir}/${pre}-${n}.png` }), media = () => p.evaluate(() => new Promise(r => { const o = indexedDB.open(localStorage.getItem('db') ?? 'diveglobe'); o.onsuccess = () => { const q = o.result.transaction('media').objectStore('media').getAll(); q.onsuccess = () => r(q.result.map(x => ({ id: x.id, kind: x.kind, from: x.link?.from, kept: !!x.link?.kept, small: !!x.small }))) } }))
p.on('response', r => { if (r.status() >= 400 && !/googleusercontent|gopro\.com|do=(fresh|get)/.test(r.url())) console.log('   respuesta', r.status(), r.url().replace(/token=.*/, 'token=…').slice(0, 140)) })
let lastSign = ''; p.on('requestfinished', async r => { if (/object\/sign\/clips.*token/.test(r.url())) lastSign = r.url(); if (/storage\/v1|do=(fresh|get)/.test(r.url())) console.log('   pide', (await r.response())?.status(), r.method(), r.url().replace(/token=.*/, 'token=…').replace(/u=[^&]*/, 'u=…').slice(0, 130)) })
p.on('requestfailed', r => { if (/storage\/v1|nube/.test(r.url())) console.log('   falla', r.failure()?.errorText, r.url().slice(0, 130)) })
// cierra lo que haya abierto, salvo el aviso de espacio: ese se mira aparte
const shut = async () => { for (let i = 0; i < 6; i++) { const top = await p.evaluate(() => [...document.querySelectorAll('dialog[open]')].at(-1)?.className ?? ''); if (!top || /spacenews/.test(top)) return; await p.keyboard.press('Escape'); await p.waitForTimeout(400) } }
const paste = async link => { await p.locator('.dive .addm > .btn').click(); await p.locator('.addm-menu .linkin input').fill(link); await p.locator('.addm-menu .linkin .btn.primary').click(); await p.locator('.review2 .btn.primary').waitFor({ timeout: 60000 }); await p.waitForTimeout(800); await p.locator('.review2 .btn.primary').click(); await p.locator('.review2').waitFor({ state: 'detached', timeout: 60000 }); await p.waitForTimeout(800); await shut() }
const dive = async () => { await p.locator('.mylog >> visible=true').click(); await p.waitForTimeout(700); await p.locator('.log .dives .go').first().click(); await p.locator('.dive').waitFor(); await p.waitForTimeout(700) }

await p.goto(url); await p.locator('.count').waitFor({ timeout: 120000 }); await seed(p, { photos: false }); await p.reload(); await p.locator('.count').waitFor(); await p.waitForTimeout(1200)
await p.locator('.mylog >> visible=true').click(); await p.waitForTimeout(800); await p.locator('.log .google >> nth=0').click(); await p.getByText('Entrada de prueba').waitFor()
const u = new URL(p.url()); u.searchParams.set('as', `Rita ${Date.now().toString(36)}`); await p.goto(u.href); await p.waitForURL(/diveglobe/); await p.locator('.count').waitFor(); await p.waitForTimeout(5000); await shut()

// FULL=1: la nube dice que ya casi no queda sitio para vídeos. Las fotos se guardan igual y se avisa una vez.
if (process.env.FULL) p.on('response', async r => { if (/rpc\/space/.test(r.url())) console.log('   espacio', r.url().split('/').pop(), r.status(), await r.text().catch(() => '')) })
if (process.env.FULL) await ctx.route(/rest\/v1\/rpc\/space$/, async r => { const j = await (await r.fetch()).json(); r.fulfill({ json: { ...j, used: j.clips - 1e5 } }) })
// 1. los dos enlaces en la misma inmersión
await dive(); await paste(G); await paste(P)
let l = await media(); ok('se guardan los dos enlaces', l.some(m => m.from === 'gphotos') && l.some(m => m.from === 'gopro'), JSON.stringify(l))
if (process.env.FULL) {
  const t1 = Date.now(); while (Date.now() - t1 < 240000) { l = await media(); if (l.filter(m => m.kind === 'photo').every(m => m.kept) && await p.locator('dialog.spacenews[open]').count()) break; await p.waitForTimeout(3000) }
  ok('las fotos se guardan aunque los vídeos ya no quepan', l.filter(m => m.kind === 'photo').every(m => m.kept) && l.filter(m => m.kind === 'video').every(m => !m.kept), JSON.stringify(l.map(m => [m.kind, m.kept])))
  ok('avisa de que los vídeos ya no caben', await p.locator('dialog.spacenews[open]').isVisible().catch(() => false), JSON.stringify(await p.evaluate(() => ({ told: localStorage.getItem('spaceTold'), dom: !!document.querySelector('dialog.spacenews'), open: [...document.querySelectorAll('dialog[open]')].map(d => d.className), panel: document.querySelector('.panel h2')?.textContent })))); await p.waitForTimeout(600); await shot('lleno-aviso')
  await p.locator('dialog.spacenews .btn:not(.primary)').click(); await p.locator('.account .tank').waitFor(); await p.waitForTimeout(800); await p.locator('.account .tank').scrollIntoViewIfNeeded(); await shot('lleno-cuenta')
  ok('la cuenta lo explica', /vídeo/i.test(await p.locator('.account .msg').textContent().catch(() => '')))
  await p.reload(); await p.locator('.count').waitFor(); await p.waitForTimeout(8000); ok('el aviso sale una sola vez', !await p.locator('dialog.spacenews[open]').count())
  console.log(bad ? `${bad} FALLOS` : 'TODO BIEN'); await b.close(); process.exit(0)
}
// 2. las copias se hacen solas, en segundo plano
const t0 = Date.now(), wait = Number(process.env.WAIT ?? 360000); let said = 0; while (Date.now() - t0 < wait) { l = await media(); if (l.length && l.every(m => m.kept)) break; if (Date.now() - t0 > said + 30000) { said = Date.now() - t0; console.log(`   … ${Math.round(said / 1000)} s: ${l.filter(m => m.kept).length} de ${l.length} con copia`) } await p.waitForTimeout(4000) }
ok('cada foto y cada vídeo tiene su copia en la nube', l.length > 0 && l.every(m => m.kept), `${Math.round((Date.now() - t0) / 1000)} s ${JSON.stringify(l.map(m => [m.kind, m.from, m.kept]))}`)
// 3. el espacio usado, en la cuenta
await shut(); await p.locator('.mylog >> visible=true').click(); await p.waitForTimeout(700); await p.locator('.meband .go').click(); await p.locator('.account').waitFor({ timeout: 20000 }); await p.waitForTimeout(1800)
const tank = p.locator('.account .tank'), used = await tank.getAttribute('aria-valuenow').catch(() => null), quota = await tank.getAttribute('aria-valuemax').catch(() => null)
ok('la cuenta reserva el espacio para cuando hace falta', used === null || quota !== null && Number(used) / Number(quota) >= .79, used === null ? 'oculto' : `${used} MB / ${quota} MB`)
if (used !== null) { await tank.scrollIntoViewIfNeeded(); await shot('espacio') }

// 4. se rompen los enlaces: GoPro y Google dejan de responder
await ctx.route(/functions\/v1\/nube\?.*do=(fresh|get)/, r => r.fulfill({ status: 404, contentType: 'application/json', body: '{"error":"item"}' }))
await ctx.route(/googleusercontent\.com|gopro\.com/, r => r.fulfill({ status: 404, body: 'no' }))
await p.reload(); await p.locator('.count').waitFor(); await p.waitForTimeout(3000); await shut(); await dive()
const n = await p.locator('.dive .shot').count(); await p.locator('.dive .shot').first().click(); await p.locator('.dip').waitFor()
for (let i = 0; i < n; i++) {
  await p.waitForTimeout(5000); const v = await p.locator('.dip .stage video').count()
  const shown = v ? await p.locator('.dip .stage video').evaluate(x => x.readyState >= 2 && x.videoWidth > 0 && x.videoHeight <= 400 ? `${x.videoWidth}×${x.videoHeight}` : '').catch(() => '') : await p.locator('.dip .stage > img:not(.blur)').evaluate(x => x.complete && x.naturalWidth > 720 && x.src.startsWith('blob:') ? `${x.naturalWidth}×${x.naturalHeight}` : '').catch(() => '')
  const tag = await p.locator('.dip .copyline').isVisible().catch(() => false)
  await shot(`roto-${i}`); ok(`con el enlace roto se ve la copia (${v ? 'vídeo' : 'foto'} ${i + 1})`, !!shown && tag, shown)
  if (!shown) console.log('   ', await p.locator('.dip .stage video, .dip .stage > img:not(.blur)').first().evaluate(x => `${x.tagName} ${x.src.slice(0, 120)} err=${x.error?.code ?? ''} ${x.error?.message ?? ''} w=${x.naturalWidth ?? x.videoWidth}`).catch(e => String(e).slice(0, 100)))
  if (i < n - 1) await p.locator('.dip nav button').last().click()
}
if (lastSign && process.env.DUMP) { const r = await fetch(lastSign); const buf = Buffer.from(await r.arrayBuffer()); (await import('node:fs')).writeFileSync(process.env.DUMP, buf); console.log('   clip', r.status, r.headers.get('content-type'), buf.length, buf.subarray(0, 64).toString('latin1').replace(/[^\x20-\x7e]/g, '.')) }
console.log(bad ? `${bad} FALLOS` : 'TODO BIEN'); await b.close()
