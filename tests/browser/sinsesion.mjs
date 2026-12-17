// Comprobaciones de los datos propios después de caducar la sesión.
import { launch } from './launch.mjs'

const url = process.env.URL ?? 'http://localhost:4283/diveglobe/'
let bad = 0
const ok = (name, value) => { if (!value) bad++; console.log(value ? 'OK' : 'MAL', name) }
const b = await launch(), ctx = await b.newContext({ viewport: process.env.MOBILE ? { width: 390, height: 844 } : { width: 1366, height: 820 }, isMobile: !!process.env.MOBILE, hasTouch: !!process.env.MOBILE })
const p = await ctx.newPage()
p.on('pageerror', e => { bad++; console.log('PAGEERR', e.message) })
await p.goto(url); await p.locator('.count').waitFor({ timeout: 60000 })
await p.locator('.mylog >> visible=true').click(); await p.locator('.account .google').click(); await p.getByText('Entrada de prueba').waitFor()
const u = new URL(p.url()); u.searchParams.set('as', `Buceadora ${Date.now()}`); await p.goto(u.href); await p.waitForURL(/diveglobe/); await p.locator('.count').waitFor(); await p.waitForTimeout(5000) // la sesión y la guía tardan en llegar
while (await p.locator('dialog[open]').count()) { await p.keyboard.press('Escape'); await p.waitForTimeout(400) }
await p.locator('.mylog >> visible=true').click(); await p.locator('.me').waitFor(); await p.locator('.me').click(); await p.locator('.account .btn:not(.danger)').filter({ hasText: /Salir|Sign out|Surt/ }).click()
await p.locator('.count').waitFor(); await p.waitForTimeout(1000)
ok('cuenta cerrada y diario oculto', await p.locator('.me').count() === 0 && await p.locator('.panel.log').count() === 0)
ok('sin vistas personales retenidas', await p.locator('.panel.album, .panel.nums, .panel.friends, .panel.giftp, .panel.duels, .panel.dive').count() === 0)
await p.locator('.search input').fill('thistlegorm'); await p.locator('.results button').first().click(); await p.locator('.panel.site').waitFor(); await p.waitForTimeout(1000)
ok('punto sin inmersiones ni marcas propias', await p.locator('.panel.site .story, .panel.site .markin').count() === 0)
await p.locator('.panel.site .row .primary').click()
ok('añadir inmersión abre cuenta', await p.locator('.panel.account .google').count() === 1 && await p.locator('dialog[open] input[name=depth]').count() === 0)
console.log(bad ? `${bad} FALLOS` : 'TODO BIEN'); await ctx.close(); await b.close()
