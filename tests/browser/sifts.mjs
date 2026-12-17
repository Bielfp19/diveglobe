// La franja sigue cada filtro y deja sitio a la ficha de filtros, en escritorio y móvil.
import { launch } from './launch.mjs'
const url = process.env.URL ?? 'http://localhost:4291/diveglobe/', phone = !!process.env.MOBILE
let bad = 0
const ok = (name, value, extra = '') => { if (!value) bad++; console.log(value ? 'OK ' : 'MAL', name, extra) }
const b = await launch(), ctx = await b.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 820 }, isMobile: phone, hasTouch: phone, serviceWorkers: 'block' })
const p = await ctx.newPage()
p.on('pageerror', e => { bad++; console.log('PAGEERR', e.message.slice(0, 300)) })
await p.addInitScript(() => localStorage.setItem('lang', 'es'))
await p.goto(url); await p.locator('.count').waitFor({ timeout: 120000 })
const readCount = async () => { const x = p.locator('.count'); const y = p.locator('.panel.sift .lead b'); return Number((await (await x.count() ? x : y).innerText()).replace(/[^\d]/g, '')) }
const before = await readCount()
await p.locator('.acts button[aria-label="Filtros"]').click()
await p.locator('.panel.sift').waitFor()
await p.locator('.kinds button').nth(1).click()
for (let i = 0; i < 4; i++) await p.locator('#dp').press('ArrowRight')
await p.locator('.panel.sift .check').filter({ hasText: 'Diveboard' }).locator('input').uncheck()
const filtered = await readCount()
await p.locator('.panel.sift .shut:not(.backp)').click()
const chips = p.locator('.sifts .chip')
await chips.first().waitFor()
ok('tres filtros visibles', await chips.count() === 3, `${await chips.count()}`)
for (const label of await chips.evaluateAll(xs => xs.map(x => x.getAttribute('aria-label')))) {
  const beforeRemove = await chips.count()
  await p.locator(`.sifts .chip[aria-label="${label}"]`).click()
  ok('quitar solo ' + label, await chips.count() === beforeRemove - 1, `${beforeRemove}→${await chips.count()}`)
}
ok('la cifra vuelve a la inicial', await readCount() === before, `${filtered}→${await readCount()}, inicial ${before}`)
await p.locator('.acts button[aria-label="Filtros"]').click(); await p.locator('.panel.sift').waitFor()
ok('la franja queda oculta con filtros abiertos', await p.locator('.sifts').count() === 0)
console.log(bad ? `${bad} fallos` : 'TODO BIEN'); await b.close(); process.exit(bad ? 1 : 0)
