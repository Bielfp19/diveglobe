// Volver atrás: el botón de la ficha y el gesto del navegador; y en el formulario, Guardar y Cancel·lar siempre a la vista. Sin nube: node tests/browser/nav.mjs
import { launch } from './launch.mjs'
import { seed } from './seed.mjs'
const dir = process.env.SHOT ?? (await import('node:os')).tmpdir(), url = process.env.URL ?? 'http://localhost:4179/diveglobe/'
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'OK ' : 'MAL', n, x) }
const b = await launch()
for (const viewport of [{ width: 1366, height: 820 }, { width: 390, height: 844 }]) {
  const w = viewport.width, p = await (await b.newContext({ serviceWorkers: 'block', viewport })).newPage(); p.on('pageerror', e => { bad++; console.log('PAGEERR', e.message.slice(0, 300)) })
  await p.goto(url); await p.locator('.count').waitFor({ timeout: 120000 }); await seed(p, { photos: false })
  await p.evaluate(async () => {
    const db = await new Promise((ok, ko) => { const r = indexedDB.open('diveglobe'); r.onsuccess = () => ok(r.result); r.onerror = ko })
    await new Promise(ok => { const t = db.transaction('friends', 'readwrite'); t.objectStore('friends').put({ id: 'a', name: 'Ona', color: '#ff9ac1', at: '2026-12-01', shown: true, dives: [] }); t.oncomplete = ok })
  })
  await p.reload(); await p.locator('.count').waitFor(); const home = p.url()
  const title = () => p.locator('.panel h2 >> visible=true').first().textContent(), backBtn = p.locator('.panel .backp >> visible=true')
  await p.locator('.acts .mylog').click(); await p.locator('.panel.log').waitFor()
  ok(`${w} sin atrás en la primera ficha`, await backBtn.count() === 0)
  await p.locator('.dives .go').first().click(); await p.locator('.panel .dive, .panel.dive').first().waitFor()
  ok(`${w} atrás en la inmersión`, await backBtn.isVisible()); await p.screenshot({ path: `${dir}/nav-dive-${w}.png` })
  await backBtn.click(); await p.waitForTimeout(400); ok(`${w} el botón vuelve al diario`, await p.locator('.panel.log').isVisible())
  await p.locator('.leaves button').nth(3).click(); await p.locator('.panel.friends').waitFor(); await p.locator('.panel.friends .pals .go').first().click(); await p.locator('.panel.friend').waitFor()
  await p.screenshot({ path: `${dir}/nav-friend-${w}.png` })
  await backBtn.click(); await p.waitForTimeout(400); ok(`${w} del amigo a la lista`, await p.locator('.panel.friends').count() === 1)
  await backBtn.click(); await p.waitForTimeout(400); ok(`${w} de la lista al diario`, await p.locator('.panel.log').isVisible(), await title())
  // el gesto de atrás: primero la ficha anterior, luego cierra, y nunca sale de la web
  await p.locator('.dives .go').first().click(); await p.locator('.panel .backp >> visible=true').waitFor()
  await p.goBack(); await p.waitForTimeout(500); ok(`${w} gesto: vuelve al diario`, await p.locator('.panel.log').isVisible())
  await p.goBack(); await p.waitForTimeout(500); ok(`${w} gesto: cierra`, await p.locator('.panel:visible').count() === 0 && p.url() === home, p.url())
  // con la X, el historial queda limpio: un solo gesto más sale de la web
  await p.locator('.acts .mylog').click(); await p.locator('.dives .go').first().click(); await p.locator('.panel .shut:not(.backp) >> visible=true').click(); await p.waitForTimeout(500)
  ok(`${w} la X cierra sin dejar rastro`, await p.locator('.panel:visible').count() === 0 && await p.evaluate(() => !history.state?.dg))
  // formulario: con el formulario abierto, el gesto lo cierra a él y no la ficha
  await p.locator('.acts .mylog').click(); await p.locator('.dives .go').first().click(); await p.locator('.dive button', { hasText: /^(Edita|Editar|Edit)$/ }).first().click()
  const save = p.locator('dialog.modal .stick .btn.primary'); await save.waitFor(); await p.waitForTimeout(700)
  const box = await save.boundingBox(); ok(`${w} Guardar a la vista sin bajar`, box && box.y + box.height <= viewport.height, JSON.stringify(box)); await p.screenshot({ path: `${dir}/nav-form-${w}.png` })
  await p.goBack(); await p.waitForTimeout(500); ok(`${w} gesto: cierra el formulario y deja la ficha`, await p.locator('dialog.modal[open]').count() === 0 && await p.locator('.panel:visible').count() === 1)
  await p.context().close()
}
await b.close(); console.log(bad ? `${bad} MAL` : 'TODO BIEN'); process.exit(bad ? 1 : 0)
