// Recorre todas las pantallas con un diario inventado y guarda una captura de cada una: SHOT=carpeta node tests/browser/skin.mjs [escritorio|movil]
import { launch } from './launch.mjs'
import { seed } from './seed.mjs'
const dir = process.env.SHOT ?? (await import('node:os')).tmpdir(), url = process.env.URL ?? 'http://localhost:4179/diveglobe/', want = process.argv[2] ?? 'todo', lang = process.env.L ?? 'ca'
const b = await launch()
const gift = '#regal=' + Buffer.from(JSON.stringify({ n: 'Ona', f: 'El teu germà' })).toString('base64url')
for (const [k, o] of Object.entries({ escritorio: { viewport: { width: 1440, height: 900 } }, movil: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1.5 } })) {
  if (want !== 'todo' && want !== k) continue
  const c = await b.newContext({ serviceWorkers: 'block', ...o }), p = await c.newPage(), m = k[0]; await c.addInitScript(l => localStorage.setItem('lang', l), lang)
  p.on('pageerror', e => console.log('PAGEERR', e.message.slice(0, 300)))
  const shot = async (n, w = 900) => { await p.waitForTimeout(w); await p.screenshot({ path: `${dir}/${m}-${n}.png`, timeout: 90000 }) }, down = (y, s = '.panel:visible .body') => p.locator(s).first().evaluate((e, y) => { e.scrollTop = y === 'fin' ? e.scrollHeight : y }, y)
  const step = async (n, f) => { try { await f() } catch (e) { console.log('FALLO', k, n, e.message.split('\n')[0]) } }
  await p.goto(url); await p.locator('.count').waitFor(); await shot('01-inicio', 6000); await p.locator('.mylog >> visible=true').click(); await shot('02-diario-vacio'); await seed(p); await p.reload(); await p.locator('.count').waitFor(); await p.waitForTimeout(2500)
  await step('buscar', async () => { await p.locator('.search input').fill('medes'); await shot('03-buscar', 2500); await p.locator('.search input').fill('thistlegorm'); await p.waitForTimeout(800); await p.locator('.results button').filter({ has: p.locator('.dot') }).first().click(); await shot('04-ficha', 9000) })
  await step('ficha', async () => { await p.locator('.search input').fill('dofi nord'); await p.waitForTimeout(800); await p.locator('.results button').filter({ has: p.locator('.dot') }).first().click(); await shot('05-tuya', 8000); await down(330); await shot('06-historia'); await p.locator('.life').evaluate(e => e.scrollIntoView()); await shot('07-fauna', 2500); const cdp = await c.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 }); console.log(k, 'bajar por el arrecife, CPU ×6:', await p.evaluate(() => new Promise(r => { const e = [...document.querySelectorAll('.panel .body')].find(x => x.offsetParent); let n = 0, w = 0, t = performance.now(), l = t; const f = x => { n++; w = Math.max(w, x - l); l = x; e.scrollTop += 9; x - t < 2000 ? requestAnimationFrame(f) : r(`${Math.round(n / 2)} fps, peor ${Math.round(w)} ms`) }; requestAnimationFrame(f) }))); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }); await down('fin'); await shot('08-fondo'); await down(0) })
  await step('visor', async () => { await p.locator('.cover').click(); await shot('09-visor0', 260); await shot('09-visor', 2500); await p.keyboard.press('Escape') })
  await step('form', async () => { await p.getByRole('button', { name: /Hi he bussejat|He buceado/ }).click(); await shot('10-form', 1500); await p.locator('dialog').evaluate(e => { e.scrollTop = 600 }); await shot('11-form2'); await p.locator('dialog .btn.primary').click(); await shot('12-ok', 420); await p.waitForTimeout(1800) })
  await step('diario', async () => { await p.locator('.mylog >> visible=true').click(); await shot('13-diario', 1500); await down(560); await shot('14-viajes'); await p.locator('.log summary').click(); await p.locator('.tools').evaluate(e => e.scrollIntoView()); await shot('15-copias'); await down(0) })
  await step('inmersion', async () => { await p.locator('.dives .go').last().click(); await shot('16-inmersion', 6000); await down(420); await shot('17-inmersion2') })
  await step('filtros', async () => { await p.locator('.acts button').nth(0).click(); await shot('18-filtros', 2500); await down(560); await shot('19-filtros2') })
  await step('acerca', async () => { await p.locator('.acts button[title]').last().click(); await shot('20-acerca'); await down(430); await shot('21-acerca2') })
  await step('revivir', async () => { await p.locator('.mylog >> visible=true').click(); await p.getByRole('button', { name: /Reviu|Reviv/ }).click(); await shot('22-revivir', 6500) })
  await step('regalo', async () => { await p.goto(url + gift); await p.reload(); await shot('23-regalo', 4000); await p.locator('.gift .btn').click(); await shot('24-hundirse', 620); await shot('25-dentro', 1500) })
  console.log(k, 'desborda:', await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)); await c.close()
}
await b.close()
