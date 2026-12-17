// Sin cuenta no se apunta nada nuevo, y el enlace compartido va antes que los archivos del aparato.
//   node tests/backend/server.ts 54329
//   VITE_SUPABASE_URL=http://localhost:54329 VITE_SUPABASE_KEY=x npx vite build --outDir data/cache/nube-dist && npx vite preview --outDir data/cache/nube-dist --port 4183
//   SHOT=carpeta [L=ca] node tests/browser/gate.mjs
import { launch } from './launch.mjs'
import { seed } from './seed.mjs'
const dir = process.env.SHOT ?? (await import('node:os')).tmpdir(), url = process.env.URL ?? 'http://localhost:4183/diveglobe/'
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'OK ' : 'MAL', n, x) }
const b = await launch()
for (const phone of [false, true]) {
  const pre = phone ? 'm' : 'd', ctx = await b.newContext({ viewport: phone ? { width: 380, height: 800 } : { width: 1366, height: 820 }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone, serviceWorkers: 'block' })
  await ctx.addInitScript(l => { try { localStorage.setItem('lang', l) } catch { /* about:blank */ } }, process.env.L ?? 'es')
  const p = await ctx.newPage(); p.on('pageerror', e => { bad++; console.log('PAGEERR', e.message.slice(0, 300)) })
  const shot = n => p.screenshot({ path: `${dir}/${pre}-${n}.png` }), shut = async () => { while (await p.locator('dialog[open]').count()) { await p.keyboard.press('Escape'); await p.waitForTimeout(400) } }
  await p.goto(url); await p.locator('.count').waitFor({ timeout: 120000 }); await seed(p, { photos: false, video: true }); await p.reload(); await p.locator('.count').waitFor(); await p.waitForTimeout(1500); await shut()

  ok(`${pre} botón Entra arriba`, await p.locator('.acts .inbtn').isVisible()); ok(`${pre} la barra cabe`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.acts > *')].every(e => e.getBoundingClientRect().right <= innerWidth + 1))); await shot('barra')
  await p.locator('.mylog >> visible=true').click(); await p.waitForTimeout(900); await shot('diario-fuera')
  ok(`${pre} entrar va primero`, await p.locator('.log .inband').evaluate(e => !!(e.compareDocumentPosition(document.querySelector('.log .sum')) & Node.DOCUMENT_POSITION_FOLLOWING)))
  ok(`${pre} sin botones de apuntar`, await p.locator('.log .sum .addm').count() === 0 && !(await p.locator('.log .sum').textContent()).includes('Apuntar'))
  ok(`${pre} importar pide entrar`, await p.locator('.log .tools .drop .google').count() === 1 && await p.locator('.log .tools input[type=file]').count() === 0)
  await p.locator('.log .dives .go').first().click(); await p.locator('.dive').waitFor(); await p.waitForTimeout(700)
  await p.locator('.dive .addm > .btn').click(); await p.waitForTimeout(300); ok(`${pre} fotos piden entrar`, await p.locator('.dive .addm-menu .google').count() === 1 && await p.locator('.dive .addm-menu input[type=file]').count() === 0); await shot('fotos-fuera')
  await p.locator('.dive .link').first().click(); await p.locator('.panel.site').waitFor(); await p.waitForTimeout(800)
  await p.locator('.site .look .btn.primary').first().click(); await p.waitForTimeout(600); ok(`${pre} apuntar aquí pide entrar`, await p.locator('dialog[open] .google').count() === 1 && await p.locator('dialog[open] input[name=depth]').count() === 0); await shot('apuntar-fuera')
  await shut(); ok(`${pre} se cierra`, await p.locator('dialog[open]').count() === 0)

  // dentro
  await p.locator('.acts .inbtn').click(); await p.waitForTimeout(600); await p.locator('.account .google').click(); await p.getByText('Entrada de prueba').waitFor()
  const u = new URL(p.url()); u.searchParams.set('as', `Gata ${Date.now().toString(36)}`); await p.goto(u.href); await p.waitForURL(/diveglobe/); await p.locator('.count').waitFor(); await p.waitForTimeout(5000); await shut()
  ok(`${pre} dentro: sin botón Entra`, await p.locator('.acts .inbtn').count() === 0)
  await p.locator('.mylog >> visible=true').click(); await p.waitForTimeout(900); ok(`${pre} dentro: se puede apuntar`, await p.locator('.log .sum .addm').count() === 1)
  await p.locator('.log .sum .addm > .btn').click(); await p.waitForTimeout(300); await shot('menu-dentro')
  const order = await p.locator('.log .addm-menu .pick').evaluateAll(l => l.map(e => e.classList.contains('best') ? 'link' : e.querySelector('input[type=file]') ? 'device' : '?'))
  ok(`${pre} el enlace va primero`, order.join() === 'link,device', order.join()); ok(`${pre} cómo sacar el enlace`, await p.locator('.log .addm-menu details.linkhow').count() === 1)
  await p.locator('.log .addm-menu details.linkhow summary').click(); await p.waitForTimeout(300); await shot('menu-como')
  await shut(); const y25 = p.locator('.log .chron .yr', { hasText: '2025' }) // los años viejos van plegados
  if (!await y25.evaluate(e => e.classList.contains('on'))) { await y25.locator('h3 button').click(); await p.waitForTimeout(300) }
  await p.locator('.log .dives .go:has(img)').filter({ hasText: /14 jun/ }).first().click(); await p.locator('.dive').waitFor(); await p.waitForTimeout(800)
  ok(`${pre} vídeo sin enlace: lo dice`, /solo están en este aparato/.test(await p.locator('.dive .loose').textContent().catch(() => '')) && await p.locator('.dive .loose .linkin input').count() === 1); await p.locator('.dive .loose').scrollIntoViewIfNeeded(); await shot('suelto')
  await p.locator('.mylog >> visible=true').click(); await p.waitForTimeout(400); if (!await p.locator('.log .sum').count()) { await p.locator('.mylog >> visible=true').click(); await p.waitForTimeout(600) }
  await p.locator('.log .sum .adds > .btn').click(); await p.locator('.adddive .btn:has(.lucide-pen-line)').click(); await p.waitForTimeout(600); ok(`${pre} dentro: formulario`, await p.locator('dialog[open] input[name=depth]').count() === 1)
  const fs = await p.locator('dialog[open] .media-in > *').evaluateAll(l => l.map(e => e.classList.contains('lnk') ? 'link' : e.querySelector('input[type=file]') ? 'device' : '')); ok(`${pre} formulario: enlace antes`, fs.indexOf('link') > -1 && fs.indexOf('link') < fs.indexOf('device'), fs.join())
  await p.locator('dialog[open] .media-in').scrollIntoViewIfNeeded(); await shot('form-dentro'); await shut()
  await ctx.close()
}
console.log(bad ? `${bad} fallos` : 'TODO BIEN'); await b.close(); process.exit(0)
