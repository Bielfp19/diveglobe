import assert from 'node:assert/strict'
import { launch } from './launch.mjs'

const url = process.env.URL ?? 'http://localhost:4283/diveglobe/'
const phone = !!process.env.MOBILE, browser = await launch()
const languages = { ca: 'Avançat', es: 'Avanzado', en: 'Advanced' }
const check = async (label, condition) => { assert.ok(await condition, label); console.log('OK', label) }
const fits = async loc => {
  const overflow = await loc.evaluate(e => {
    if (e.scrollWidth <= e.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1) return null
    const right = e.getBoundingClientRect().left + e.clientWidth
    const children = [...e.querySelectorAll('*')].filter(n => n.getBoundingClientRect().right > right + 5)
    return { client: e.clientWidth, width: e.scrollWidth, viewport: innerWidth, page: document.documentElement.scrollWidth, children: children.slice(-8).map(n => [n.className, n.getBoundingClientRect().width]) }
  })
  if (overflow) console.log(overflow)
  return !overflow
}

try {
  for (const [lang, heading] of Object.entries(languages)) {
    const ctx = await browser.newContext({
      viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 820 },
      hasTouch: phone, isMobile: phone, serviceWorkers: 'block',
    })
    await ctx.addInitScript(lang => localStorage.setItem('lang', lang), lang)
    const p = await ctx.newPage(), errors = []
    p.on('pageerror', e => errors.push(e.message))
    const diveName = 'Advanced 013', form = p.locator('dialog.modal[open]'), block = form.locator('details.advanced')
    const log = async () => { await p.locator('.mylog:visible').click(); await p.locator('.panel.log').waitFor() }
    const openDive = () => p.locator('.log .dives .go').filter({ hasText: diveName }).first().click()
    const field = key => form.locator(`[name="adv.${key}"]`)
    const save = async () => { await form.locator('button.primary').click(); await form.waitFor({ state: 'hidden' }) }
    const closeDialogs = async () => {
      for (let i = 0; i < 5 && await p.locator('dialog[open]').count(); i++) await p.keyboard.press('Escape')
    }

    await p.goto(url)
    await p.locator('.count').waitFor({ timeout: 90000 })
    await closeDialogs()
    if (await p.locator('.acts .inbtn').count()) {
      await p.locator('.acts .inbtn').click()
      await p.locator('.account .google').click()
      await p.getByText('Entrada de prueba').waitFor()
      const callback = new URL(p.url())
      callback.searchParams.set('as', `Prueba 013 ${lang} ${Date.now()}`)
      await p.goto(callback.href)
      await p.waitForURL(/\/diveglobe\//)
      await p.locator('.count').waitFor({ timeout: 90000 })
      await p.locator('.acts .inbtn').waitFor({ state: 'hidden' })
      await p.locator('.stepd[open] .out').click({ timeout: 60000 })
    }
    await log()
    await p.locator('.log .adds > button').click()
    await p.locator('.log .adddive .pick button').click()
    await form.locator('label.wide input[required]').fill(diveName)
    await check(`${lang}: formulario plegado y traducido`, (await block.locator('summary').innerText()) === heading && await block.getAttribute('open') === null)
    await save()
    if (!await p.locator('.dive').count()) await openDive()
    const card = p.locator('.dive'), facts = card.locator('details.advanced')
    await card.waitFor()
    await check(`${lang}: ficha sin bloque cuando está vacío`, await facts.count() === 0)
    await card.locator('.band .row button.btn').filter({ hasText: /^(Edita|Editar|Edit)$/ }).click()
    await block.locator('summary').focus()
    await p.keyboard.press('Enter')
    await field('avgDepth').fill('-1')
    await check(`${lang}: negativo rechazado`, field('avgDepth').evaluate(e => !e.validity.valid))
    await field('avgDepth').fill('12.5')
    await field('gfLow').fill('0')
    await block.locator('[data-adv-add=tanks]').click()
    await block.locator('[name$=".startPressure"]').fill('210')
    await block.locator('[data-adv-add=tanks]').click()
    await block.locator('[name$=".oxygen"]').last().fill('50')
    await check(`${lang}: formulario sin desborde`, fits(form))
    await save()
    await check(`${lang}: ficha traducida y plegada`, (await facts.locator('summary').innerText()) === heading && await facts.getAttribute('open') === null)
    await p.reload()
    await p.locator('.count').waitFor({ timeout: 90000 })
    await closeDialogs()
    await log()
    await openDive()
    await facts.locator('summary').click()
    const rows = await facts.locator('dd').allTextContents()
    await check(`${lang}: persisten profundidad, cero y dos botellas`, rows.includes(`${(12.5).toLocaleString(lang)} m`) && rows.includes('0 %') && rows.includes('210 bar') && rows.includes('50 %'))
    await check(`${lang}: ficha sin desborde`, fits(facts))
    if (process.env.SHOT) await p.screenshot({ path: `${process.env.SHOT}/${phone ? 'm' : 'd'}-${lang}.png` })
    await card.locator('.band .row button.btn').filter({ hasText: /^(Edita|Editar|Edit)$/ }).click()
    await block.locator('summary').click()
    await field('avgDepth').fill('')
    await field('gfLow').fill('')
    await block.locator('.adv-item button').first().click()
    await block.locator('.adv-item button').first().click()
    await save()
    await check(`${lang}: quitar el último dato oculta el bloque`, await facts.count() === 0)
    if (lang === 'es') {
      await log()
      await p.locator('.log .adds > button').click()
      await p.locator('.log .adddive .pick input[type=file]').first().setInputFiles({
        name: 'advanced.csv', mimeType: 'text/csv',
        buffer: Buffer.from('Fecha;Lugar;Profundidad media (m);O2 (%)\n2026-01-15;Prueba CSV 013;14,5;32'),
      })
      const review = p.locator('dialog.imp')
      await review.locator('select').selectOption('-')
      await check('es: la revisión mantiene el flujo de asignar el punto', await review.locator('.advanced').count() === 0)
      await review.locator('.btn.primary').click()
      await review.waitFor({ state: 'hidden' })
      const year = p.locator('.log .chron .yr').filter({ hasText: '2026' }).first()
      if (!await year.evaluate(e => e.classList.contains('on'))) await year.locator('h3 button').click()
      await p.locator('.log .dives .go').filter({ hasText: 'Prueba CSV 013' }).click()
      await facts.locator('summary').click()
      const imported = await facts.locator('dd').allTextContents()
      await check('es: la importación guarda profundidad media y mezcla', imported.includes('14,5 m') && imported.includes('32 %'))
    }
    assert.deepEqual(errors, [])
    await ctx.close()
  }
  console.log('TODO BIEN')
} finally {
  await browser.close()
}
