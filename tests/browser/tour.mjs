import { launch } from './launch.mjs'
import { writeFileSync, readFileSync } from 'node:fs'
const dir = process.env.SHOT ?? (await import('node:os')).tmpdir(), url = process.env.URL ?? 'http://localhost:4179/diveglobe/'
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'OK ' : 'MAL', n, x) }
const logN = async pg => (await pg.locator('.chron .yr h3 small').allTextContents()).reduce((a, x) => a + parseInt(x), 0)
const b = await launch()
const ctx = await b.newContext({ viewport: { width: 1366, height: 820 }, locale: 'es-ES', acceptDownloads: true }), p = await ctx.newPage()
p.on('console', m => m.type() === 'error' && console.log('ERR', m.text().slice(0, 250))); p.on('pageerror', e => { bad++; console.log('PAGEERR', e.message.slice(0, 400)) })
const shot = n => p.screenshot({ path: `${dir}/${n}.png` })
await p.goto(url); await p.locator('.count').waitFor(); await p.waitForTimeout(6000); await shot('t1-inicio')
ok('catalán por defecto', (await p.locator('.acts').textContent()).includes('diari')); await p.locator('.acts select').selectOption('es'); ok('cambia a castellano', (await p.locator('.acts').textContent()).includes('Mi diario'))

const q = p.locator('.search input')
await q.fill('yongala'); await p.locator('.results button').first().click(); await p.waitForTimeout(9000); await shot('t2-ficha')
ok('ficha Yongala', /Yongala/i.test(await p.locator('.panel:visible h2').first().textContent()), await p.locator('.panel:visible h2').first().textContent())
ok('fauna', await p.locator('.fauna li').count() > 3, `${await p.locator('.fauna li').count()} especies`)
console.log('   datos:', (await p.locator('.facts').textContent().catch(() => 'ninguno')))

await p.getByRole('button', { name: 'He buceado aquí' }).click()
await p.locator('dialog input[name=depth]').fill('28.5'); await p.locator('dialog input[name=min]').fill('41'); await shot('t3-formulario')
await p.locator('dialog .btn.primary').click(); await p.waitForTimeout(800); ok('inmersión en la ficha', await p.locator('ol.mine li').count() === 1)

await q.fill('egipto'); await p.locator('.results button').first().click(); await p.waitForTimeout(8000); await shot('t4-egipto')
await p.locator('.mylog >> visible=true').click()
writeFileSync(`${dir}/prueba.csv`, 'Fecha;Lugar;Profundidad (m);Duración;Latitud;Longitud\n12/05/2025;El Dofí;31,4;48;42.0427;3.2264\n13/05/2025;Thistlegorm;;52;;\n;sin fecha;10;10;;\n')
writeFileSync(`${dir}/mala.csv`, 'a,b\n1,2\n')
// la revisión de lo importado: la primera sin punto, al primero que propone; las demás, sin punto a propósito
const settle = async q => { await q.locator('dialog.imp').waitFor(); const sel = q.locator('.imps select'); let first = true
  for (let i = 0; i < await sel.count(); i++) { const x = sel.nth(i); if (await x.inputValue()) continue; if (first && await x.locator('option').count() > 2) { await x.selectOption({ index: 1 }); first = false } else await x.selectOption('-') }
  await q.locator('dialog.imp .btn.primary').click(); await q.locator('dialog.imp').waitFor({ state: 'detached' }); await q.waitForTimeout(400) }
const tools = async q => { if (!await q.locator('.log details').evaluate(d => d.open)) await q.locator('.log summary').click() }, file = '.log details input[type=file]'
await tools(p); await p.locator(file).first().setInputFiles([`${dir}/prueba.csv`, `${dir}/mala.csv`]); await p.waitForTimeout(2500); await shot('t5-diario')
ok('el archivo malo se avisa en la revisión', /mala\.csv/.test(await p.locator('dialog.imp .msg').textContent()), await p.locator('dialog.imp .msg').textContent())
ok('nada entra sin revisar', await logN(p) === 1 && await p.locator('.imps li').count() === 2); await settle(p)
ok('tres inmersiones', await logN(p) === 3, `${await logN(p)}`)
await p.locator(file).first().setInputFiles(`${dir}/prueba.csv`); await p.locator('dialog.imp').waitFor(); ok('reimportar: las dos señaladas y sin marcar', await p.locator('.imps li.dup:not(.on)').count() === 2 && await p.locator('dialog.imp .btn.primary').isDisabled()); await p.locator('dialog.imp footer .btn:not(.primary)').click(); await p.waitForTimeout(400); ok('reimportar no duplica', await logN(p) === 3, await p.locator('.msg').first().textContent({ timeout: 500 }).catch(() => ''))
await p.locator('.dives .go').last().click(); await p.waitForTimeout(6000); await shot('t6-volar')
await p.locator('.mylog >> visible=true').click(); await tools(p); const dl = p.waitForEvent('download'); await p.getByRole('button', { name: /^copia/i }).first().click(); const f = await (await dl).path(); const copy = JSON.parse(readFileSync(f, 'utf8')); ok('copia JSON', copy.dives.length === 3)
for (const t of ['UDDF', 'CSV']) { const d = p.waitForEvent('download'); await p.getByRole('button', { name: t, exact: true }).click(); const x = await d; await x.saveAs(`${dir}/export.${t.toLowerCase()}`) }
await p.reload(); await p.locator('.count').waitFor(); await p.locator('.mylog >> visible=true').click(); await p.waitForTimeout(800); ok('persiste tras recargar', await logN(p) === 3)

await tools(p); await p.getByRole('button', { name: /añad.*punto|punto propio/i }).click(); await p.locator('.pickbar .primary').click(); await p.locator('input[name=n]').fill('Mi cala secreta'); await p.locator('.review .btn.primary').click(); await p.waitForTimeout(1500)
ok('punto propio', (await p.locator('.panel h2').first().textContent()) !== null && await p.locator('.panel.site h2').textContent() === 'Mi cala secreta')

await p.locator('.mapctl button:has(.lucide-layers)').click(); await p.waitForTimeout(6000); await shot('t7-carta')
await p.keyboard.press('Escape'); ok('Escape cierra', await p.locator('.panel:visible').count() === 0)
await p.locator('.acts button').nth(0).click(); await p.waitForTimeout(1500); await shot('t8-filtros')
await p.locator('.acts button[title]').last().click(); await p.waitForTimeout(500); await shot('t9-acerca')
await p.locator('.review input[name=n]').last().fill('Ona'); await p.locator('.panel:visible form .btn.primary').click(); const link = await p.locator('input[readonly]').inputValue(); ok('enlace de regalo', link.includes('#regal='))

// otro navegador limpio: UDDF exportado + regalo, en móvil
const c2 = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ca-ES' }), m = await c2.newPage()
m.on('pageerror', e => { bad++; console.log('PAGEERR móvil', e.message) })
await m.goto(link); await m.waitForTimeout(7000); await m.screenshot({ path: `${dir}/m1-regalo.png` }); ok('regalo', (await m.locator('.gift h2').textContent()) === 'Ona')
await m.locator('.gift .btn').click(); await m.waitForTimeout(2500); await m.screenshot({ path: `${dir}/m2-inicio.png` })
await m.locator('.mylog >> visible=true').click(); await tools(m); await m.locator(file).first().setInputFiles(`${dir}/export.uddf`); await m.waitForTimeout(1500)
await settle(m)
await m.waitForTimeout(700); ok('UDDF importado en otro dispositivo', await logN(m) === 3, `${await logN(m)} · ${await m.locator('.msg').first().textContent({ timeout: 500 }).catch(() => '')}`); await m.screenshot({ path: `${dir}/m3-diario.png` })
await m.locator('.panel:visible .icon').first().click(); await m.locator('.search input').fill('medes'); await m.waitForTimeout(400); await m.screenshot({ path: `${dir}/m4-busca.png` }); await m.locator('.results button').first().click(); await m.waitForTimeout(8000); await m.screenshot({ path: `${dir}/m5-medes.png` }); await m.locator('.search input').fill('dofi nord'); await m.locator('.results button').first().click(); await m.waitForTimeout(8000); await m.screenshot({ path: `${dir}/m6-ficha.png` })
ok('sin desbordamiento horizontal', await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
console.log(bad ? `${bad} fallos` : 'TODO BIEN'); await b.close()
