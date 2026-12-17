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
    const own = await new Promise(ok => { const q = db.transaction('dives').objectStore('dives').getAll(); q.onsuccess = () => ok(q.result) })
    await new Promise(ok => { const t = db.transaction('friends', 'readwrite'); t.objectStore('friends').put({ id: 'a', name: 'Ona', color: '#ff9ac1', at: '2026-12-01', shown: true, dives: own.filter(d => d.siteId).slice(0, 2) }); t.oncomplete = ok })
  })
  await p.reload(); await p.locator('.count').waitFor(); const home = p.url()
  const title = () => p.locator('.panel h2 >> visible=true').first().textContent(), backBtn = p.locator('.panel .backp >> visible=true')
  await p.locator('.mylog >> visible=true').click(); await p.locator('.panel.log').waitFor()
  ok(`${w} sin atrás en la primera ficha`, await backBtn.count() === 0)
  await p.locator('.dives .go').first().click(); await p.locator('.panel .dive, .panel.dive').first().waitFor()
  ok(`${w} atrás en la inmersión`, await backBtn.isVisible()); await p.screenshot({ path: `${dir}/nav-dive-${w}.png` })
  await backBtn.click(); await p.waitForTimeout(400); ok(`${w} el botón vuelve al diario`, await p.locator('.panel.log').isVisible())
  await p.locator('[data-go=friends] >> visible=true').click(); await p.locator('.panel.friends').waitFor(); await p.locator('.panel.friends .pals .go').first().click(); await p.locator('.panel.friend').waitFor()
  await p.screenshot({ path: `${dir}/nav-friend-${w}.png` })
  await backBtn.click(); await p.waitForTimeout(400); ok(`${w} del amigo a la lista`, await p.locator('.panel.friends').count() === 1)
  await backBtn.click(); await p.waitForTimeout(400); ok(`${w} de la lista al diario`, await p.locator('.panel.log').isVisible(), await title())
  // el gesto de atrás: primero la ficha anterior, luego cierra, y nunca sale de la web
  await p.locator('.dives .go').first().click(); await p.locator('.panel .backp >> visible=true').waitFor()
  await p.goBack(); await p.waitForTimeout(500); ok(`${w} gesto: vuelve al diario`, await p.locator('.panel.log').isVisible())
  await p.goBack(); await p.waitForTimeout(500); ok(`${w} gesto: cierra`, await p.locator('.panel:visible').count() === 0 && p.url() === home, p.url())
  // con la X, el historial queda limpio: un solo gesto más sale de la web
  await p.locator('.mylog >> visible=true').click(); await p.locator('.dives .go').first().click(); await p.locator('.panel .shut:not(.backp) >> visible=true').click(); await p.waitForTimeout(500)
  ok(`${w} la X cierra sin dejar rastro`, await p.locator('.panel:visible').count() === 0 && await p.evaluate(() => !history.state?.dg))
  // formulario: con el formulario abierto, el gesto lo cierra a él y no la ficha
  await p.locator('.mylog >> visible=true').click(); await p.locator('.dives .go').first().click(); await p.locator('.dive button', { hasText: /^(Edita|Editar|Edit)$/ }).first().click()
  const save = p.locator('dialog.modal .stick .btn.primary'); await save.waitFor(); await p.waitForTimeout(700)
  const box = await save.boundingBox(); ok(`${w} Guardar a la vista sin bajar`, box && box.y + box.height <= viewport.height, JSON.stringify(box)); await p.screenshot({ path: `${dir}/nav-form-${w}.png` })
  await p.goBack(); await p.waitForTimeout(500); ok(`${w} gesto: cierra el formulario y deja la ficha`, await p.locator('dialog.modal[open]').count() === 0 && await p.locator('.panel:visible').count() === 1)
  // explorar y la barra de abajo
  await p.locator('.shut:not(.backp):visible').click().catch(() => {}); await p.waitForTimeout(400)
  ok(`${w} portada: el azar ya no está a la vista`, await p.locator('.count .btn', { hasText: /zar|random/i }).count() === 0); ok(`${w} el barco no está en la portada`, await p.locator('.boatgo').count() === 0)
  if (w < 720) {
    // el globo despejado: ni botones bajo la cifra, ni combate arriba, y solo tres botones de mapa
    ok(`${w} sin botones bajo la cifra`, await p.locator('.count button').count() === 0); ok(`${w} sin combate arriba`, await p.locator('.top .duelbtn').count() === 0)
    ok(`${w} tres botones de mapa`, await p.locator('.mapctl button').count() === 3, `${await p.locator('.mapctl button').count()}`); await p.screenshot({ path: `${dir}/nav-globe-${w}.png` })
    await p.locator('.dock [data-go=explore]').click()
  } else await p.locator('.explink').click()
  await p.locator('.panel.explore').waitFor(); await p.waitForTimeout(600); await p.screenshot({ path: `${dir}/nav-explore-${w}.png` }); ok(`${w} el barco dentro de Explorar, solo en el móvil`, await p.locator('.explore .boatgo').count() === (w < 720 ? 1 : 0))
  const first = await p.locator('.explore .spots').first().textContent(); ok(`${w} por descubrir`, await p.locator('.explore .spots').first().locator('li').count() >= 3)
  await p.locator('.explore .btn', { hasText: /altres|otros|other/i }).click(); await p.waitForTimeout(300); ok(`${w} «otros» cambia la lista`, (await p.locator('.explore .spots').first().textContent()) !== first)
  ok(`${w} donde han bajado los amigos`, (await p.locator('.explore .spots').last().locator('.who').count()) > 0)
  // por zonas: «por descubrir» son zonas; la ficha de zona lleva a sus puntos, y atrás vuelve a ella
  await p.locator('.explore .spots.areas .go').first().click(); await p.locator('.panel.zone').waitFor(); const zt = await title()
  ok(`${w} la zona tiene sus mejores puntos`, await p.locator('.zone .spots li').count() >= 3, zt); await p.waitForTimeout(600); await p.screenshot({ path: `${dir}/nav-zone-${w}.png` })
  await p.locator('.zone .spots .go').first().click(); await p.locator('.panel.site').waitFor()
  await p.locator('.panel .backp >> visible=true').click(); await p.waitForTimeout(400); ok(`${w} del punto vuelve a la zona`, await title() === zt)
  await p.locator('.zone .btn', { hasText: /altra|otra|another/i }).click(); await p.waitForTimeout(400); ok(`${w} «otra zona» cambia de zona`, await p.locator('.panel.zone').count() === 1 && await title() !== zt, await title())
  await p.locator('.panel .backp >> visible=true').click(); await p.waitForTimeout(400); await p.locator('.panel .backp >> visible=true').click(); await p.waitForTimeout(400)
  await p.locator('.explore .btn.primary').click(); await p.locator('.panel.zone').waitFor(); ok(`${w} «llévame a una zona» abre una zona`, true, await title())
  if (w < 720) {
    ok(`${w} barra con cinco destinos`, await p.locator('.dock button').count() === 5)
    const tab = await p.locator('.dock [data-go=album]').boundingBox(), mid = await p.locator('.dock .mylog').boundingBox(); ok(`${w} el diario sobresale`, mid.y < tab.y - 8 && mid.width > tab.width, JSON.stringify([mid, tab])); ok(`${w} sin botón de diario arriba`, await p.locator('.acts .mylog').count() === 0)
    await p.locator('.dock [data-go=album]').click(); await p.locator('.panel.album').waitFor(); await p.waitForTimeout(700); ok(`${w} cromos desde la barra`, await p.locator('.dock [data-go=album]').getAttribute('aria-current') === 'page')
    const box = await p.locator('.dock').boundingBox(), pan = await p.locator('.panel.album').boundingBox(); ok(`${w} la ficha no tapa la barra`, pan.y + pan.height <= box.y + 1, JSON.stringify([pan, box])); await p.screenshot({ path: `${dir}/nav-dock-${w}.png` })
    await p.locator('.dock [data-go=album]').click(); await p.waitForTimeout(400); ok(`${w} otra vez cierra`, await p.locator('.panel:visible').count() === 0)
  } else ok(`${w} sin barra abajo en el ordenador`, await p.locator('.dock').count() === 0)
  await p.context().close()
}
await b.close(); console.log(bad ? `${bad} MAL` : 'TODO BIEN'); process.exit(bad ? 1 : 0)
