// Cromos, arrecife, amigos, revivir y barco, de punta a punta. SHOT=carpeta [URL=…] [MOBILE=1] [L=ca|es|en]
import { launch } from './launch.mjs'
import { seed } from './seed.mjs'
import { readFileSync } from 'node:fs'
const dir = process.env.SHOT ?? (await import('node:os')).tmpdir(), url = process.env.URL ?? 'http://localhost:4179/diveglobe/', phone = !!process.env.MOBILE, pre = phone ? 'm' : 'd'
let bad = 0; const seen = new Set(); const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'OK ' : 'MAL', n, x) }
const b = await launch(), opt = { viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 820 }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone, permissions: ['geolocation', 'clipboard-read', 'clipboard-write'], geolocation: { latitude: 42.0485, longitude: 3.2262, accuracy: 12 }, acceptDownloads: true }
const open = async () => { const ctx = await b.newContext(opt); await ctx.addInitScript(l => { try { localStorage.setItem('lang', l) } catch { /* about:blank */ } }, process.env.L ?? 'ca'); const p = await ctx.newPage(); p.on('pageerror', e => { bad++; console.log('PAGEERR', e.message.slice(0, 400)) }); p.on('response', r => { if (r.status() > 399) { const k = r.url().replace(/\d+/g, '#'); if (!seen.has(k)) { seen.add(k); console.log('HTTP', r.status(), r.url().slice(0, 140)) } } }); await p.goto(url); await p.locator('.count').waitFor(); return { ctx, p } }
const { ctx, p } = await open(), shot = (n, q = p) => q.screenshot({ path: `${dir}/${pre}-${n}.png` }), wait = ms => p.waitForTimeout(ms)
await seed(p); await p.reload(); await p.locator('.count').waitFor(); await wait(2500); await shot('portada')
const wide = async q => ok('sin desbordamiento', await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.panel:not([hidden] *) .body, dialog[open]')].every(e => e.scrollWidth <= e.clientWidth + 1)))

// álbum y arrecife
await p.locator('.mylog >> visible=true').click(); await wait(1500); await shot('diario'); await p.locator('.log .body').evaluate(e => e.scrollTo(0, 1e6)); await wait(1800); await shot('diario-fondo')
await p.locator('[data-go=album] >> visible=true').click(); await wait(2500); ok('álbum con cromos', await p.locator('.album .cromo.got').count() > 4, await p.locator('.album .say.big').textContent()); await shot('album'); await wide(p)
await p.locator('.album .body').evaluate(e => e.scrollTo(0, 820)); await wait(1500); await shot('album2')
await p.locator('.album .cbtn').first().click(); await wait(900); await shot('cromo'); await p.keyboard.press('Escape'); await wait(300)
await p.locator('.swimin .btn').click(); await wait(3500); await shot('arrecife'); ok('arrecife abierto', await p.locator('.reefview[open]').count() === 1)
{ const r = await p.locator('.reefbig').boundingBox(); let hit = false; for (let y = .25; y < .95 && !hit; y += .06) for (let x = .1; x < .95 && !hit; x += .08) { await p.mouse.click(r.x + r.width * x, r.y + r.height * y); hit = await p.locator('.hand-card[open]').count() > 0 } ok('tocar un animal abre su cromo', hit); await p.keyboard.press('Escape'); await wait(200); ok('el arrecife sigue debajo', await p.locator('.reefview[open]').count() === 1); await p.keyboard.press('Escape') }

// la misión de una inmersión: sobre cerrado, seis animales, y el que se marca queda sellado
await wait(300); await p.locator('.leaves:visible button').first().click()
// una inmersión de mar: en un cenote no hay bastante vida conocida para un sobre de seis, y no sale
for (let i = 0; i < 6; i++) { await p.locator('.log .dives .go').nth(i).click(); if (await p.locator('.quest .sealed').waitFor({ timeout: 8000 }).then(() => true, () => false)) break; await p.locator('.mylog >> visible=true').click(); await wait(400); if (!await p.locator('.leaves:visible').count()) await p.locator('.mylog >> visible=true').click(); await p.locator('.leaves:visible button').first().click(); await wait(500) }
await p.locator('.quest .sealed').waitFor({ timeout: 20000 }); await p.locator('.quest .sealed').scrollIntoViewIfNeeded(); await wait(600); await shot('sobre'); ok('con una frase de respeto o curiosidad', await p.locator('.quest .tip').count() === 1)
await p.locator('.quest .sealed').click(); await wait(1500); await p.locator('.quest').evaluate(e => e.scrollIntoView({ block: 'start' })); await wait(600); await shot('sobre-abierto'); ok('seis cromos', await p.locator('.quest .cromo').count() === 6)
const before = await p.locator('.quest .foundst').count(), miss = p.locator('.quest li:not(:has(.foundst)) .cbtn').last(); await miss.click(); await wait(700); await shot('cromo-falta'); await p.locator('.hand-card .btn.primary').click(); await p.locator('.won[open]').waitFor({ timeout: 5000 }); await wait(2400); await shot('cromo-nuevo'); await p.locator('.won .btn.primary').click(); await wait(600)
ok('el visto queda sellado y cuenta', await p.locator('.quest .foundst').count() === before + 1 && new RegExp(`${before + 1}/6`).test(await p.locator('.quest h3').textContent()), await p.locator('.quest h3').textContent())
// y desde el punto: «Buceo aquí hoy» abre el sobre de hoy ahí mismo. No crea ninguna inmersión ni cuenta nada: solo enseña los cromos
await p.locator('.dive .link').first().click(); await p.locator('.gohere .btn').waitFor({ timeout: 20000 }); await p.locator('.gohere').scrollIntoViewIfNeeded(); await wait(500); await shot('bussejo-aqui')
const dives0 = await p.evaluate(() => document.querySelectorAll('.panel.site ol.mine li').length)
await p.locator('.gohere .btn').click(); await p.locator('.panel.site .quest .cromo').first().waitFor({ timeout: 20000 }); await wait(1200); await p.locator('.panel.site .quest').evaluate(e => e.scrollIntoView({ block: 'start' })); await wait(500); await shot('sobre-en-la-ficha')
const deal = await p.locator('.panel.site .quest .cromo .nm b').allInnerTexts()
ok('enseña los seis cromos en la ficha, sin cambiar de pantalla', deal.length === 6 && !await p.locator('.panel.dive').count() && !await p.locator('.gohere').count())
ok('abrir el sobre no apunta ninguna inmersión', await p.evaluate(() => document.querySelectorAll('.panel.site ol.mine li').length) === dives0)
await p.locator('.panel.site .quest .cbtn').first().click(); await p.locator('.hand-card[open]').waitFor({ timeout: 5000 }); await wait(500); await shot('cromo-sin-bucear')
ok('sin inmersión no se puede marcar', await p.locator('.hand-card[open] .row .btn').filter({ has: p.locator('.hand') }).count() === 0)
ok('el cromo de la misión se ve a color', await p.locator('.hand-card[open] .cromo.got').count() === 1 && await p.locator('.hand-card[open] .say').count() >= 1)
await p.locator('.hand-card[open] .flipb.primary').click(); await p.locator('.hand-card[open] .cback').waitFor({ timeout: 5000 }); await wait(1500); await shot('cromo-ficha'); ok('y se ve su ficha', await p.locator('.hand-card[open] .cback h3').count() === 1)
await p.keyboard.press('Escape'); await wait(300)
// al volver se apunta la inmersión (con profundidad y tiempo): se queda el mismo sobre y ya se pueden marcar los encontrados
await p.locator('.panel.site .quest .btn.primary').click(); const form = p.locator('dialog.slate[open]'); await form.waitFor({ timeout: 5000 })
await form.locator('input[name=depth]').fill('14'); await form.locator('input[name=min]').fill('45'); await form.locator('.btn.primary').click(); await wait(1500)
await p.locator('.panel.site .quest .cromo').first().waitFor({ timeout: 10000 }); const kept = await p.locator('.panel.site .quest .cromo .nm b').allInnerTexts()
ok('la inmersión apuntada se queda el sobre de la ficha', kept.join() === deal.join() && await p.evaluate(() => document.querySelectorAll('.panel.site ol.mine li').length) === dives0 + 1, kept.length)
await p.locator('.panel.site .quest .cbtn').first().click(); await p.locator('.hand-card[open]').waitFor({ timeout: 5000 })
ok('ya se puede marcar', await p.locator('.hand-card[open] .btn.primary').count() === 1); await p.keyboard.press('Escape'); await wait(300)
await p.locator('.panel.dive .shut:not(.backp) >> visible=true').click().catch(() => {})

// invitación entre dos navegadores
await p.locator('.mylog >> visible=true').click(); await wait(300); if (!await p.locator('.leaves:visible').count()) await p.locator('.mylog >> visible=true').click(); await p.locator('[data-go=friends] >> visible=true').click(); await wait(500); await shot('amigos-vacio'); await p.evaluate(() => { Object.defineProperty(navigator, 'share', { value: undefined }) })
await p.locator('.friends .btn.primary').click(); await p.locator('.friends input.field').fill('Biel'); await p.locator('.friends form .btn').click(); await p.locator('.friends .msg').waitFor(); const link = await p.evaluate(() => navigator.clipboard.readText()); ok('enlace copiado', link.includes('#amic='), `${link.length} caracteres`)
await p.goto('about:blank'); await p.goto(link); await p.locator('.hello[open]').waitFor({ timeout: 20000 }); ok('el propio enlace se reconoce', await p.locator('.hello h2').count() === 0); ok('la dirección queda limpia', !p.url().includes('amic')); await p.keyboard.press('Escape')
const two = await open(), q = two.p; await seed(q, { photos: false })
await q.evaluate(async () => { const d = await new Promise(r => { const o = indexedDB.open('diveglobe'); o.onsuccess = () => r(o.result) }); await new Promise(r => { const t = d.transaction('dives', 'readwrite'), s = t.objectStore('dives'); for (const i of [4, 5, 7, 8, 9]) s.delete('p' + i); const g = s.get('p0'); g.onsuccess = () => s.put({ ...g.result, species: ['Octopus vulgaris', 'Mola mola', 'Coris julis'] }); t.oncomplete = r }) })
await q.goto('about:blank'); await q.goto(link.replace(/^[^#]*/, url)); await q.locator('.hello[open]').waitFor({ timeout: 20000 }); await q.waitForTimeout(900); await shot('invitacion', q); await q.locator('.hello .primary').click(); await q.locator('.friend').waitFor(); await q.waitForTimeout(6500); console.log('   puntos del amigo:', await q.evaluate(() => window.__map?.queryRenderedFeatures({ layers: ['pal-dot', 'pal-dot2'] }).length)); await shot('amigo', q); await wide(q)
ok('coincidencias', await q.locator('.friend .b-note .spots li').count() > 0, await q.locator('.friend .b-note h3').first().textContent()); ok('mismo día marcado', await q.locator('.same').count() > 0); ok('cromos que faltan', await q.locator('.friend .b-4 .cromo').count() > 0)
for (const [i, y] of [[2, 700], [3, 1500], [4, 99999]]) { await q.locator('.friend .body').evaluate((e, y) => e.scrollTo(0, y), y); await q.waitForTimeout(1300); await shot('amigo' + i, q) }
await q.reload(); await q.locator('.count').waitFor(); await q.waitForTimeout(6000); await shot('globo-amigo', q); await q.locator('.mylog >> visible=true').click(); await q.locator('[data-go=friends] >> visible=true').click(); ok('el amigo se guarda', await q.locator('.pals li').count() === 1); await shot('amigos', q); await two.ctx.close()
await p.goto('about:blank'); await p.goto(url + '#amic=abcdefghijklmnop'); await p.locator('.hello[open]').waitFor({ timeout: 20000 }); ok('enlace roto: lo dice y no rompe', await p.locator('.hello h2').count() === 0); await p.keyboard.press('Escape')

// revivir
await p.locator('.mylog >> visible=true').click(); for (const b of await p.locator('.chron .yr:not(.on) h3 button').all()) await b.click(); await p.locator('.log .dives .go').last().click(); await wait(1200); await shot('ficha-inmersion'); await p.locator('.dive .btn.primary').first().click(); await p.locator('.replay[open]').waitFor(); await wait(1500); await shot('revivir1')
const at = v => p.locator('.scrub input').evaluate((e, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, String(Math.round(+e.max * v))); e.dispatchEvent(new Event('input', { bubbles: true })) }, v)
await at(.12); await wait(3200); await shot('revivir2'); await at(.4); await wait(1800); await shot('revivir3'); await at(0); await wait(300); await p.locator('.print').waitFor({ timeout: 15000 }); await wait(600); await shot('revivir-foto'); ok('salta la foto', true, await p.locator('.print span').textContent())
await p.locator('.print').click(); await at(.985); await p.locator('.up').waitFor({ timeout: 15000 }); await wait(1200); await shot('revivir-fin'); await p.locator('.cam .icon').last().click(); ok('se ajusta el reloj de la cámara', /\+1|1 min/.test(await p.locator('.cam b').textContent())); await wide(p)
const fps = await p.evaluate(() => new Promise(r => { let n = 0; const t0 = performance.now(), f = () => { n++; performance.now() - t0 < 2000 ? requestAnimationFrame(f) : r(Math.round(n / 2)) }; f() })); console.log('   fps revivir:', fps); await p.keyboard.press('Escape'); await wait(300)

// barco (solo en el móvil)
if (phone) {
await p.locator('.shut:not(.backp):visible').click().catch(() => {}); await p.locator('.dock [data-go=explore]').click(); await p.locator('.boatgo').click(); await p.locator('.boat[open]').waitFor(); await p.locator('.around li').first().waitFor({ timeout: 15000 }); await wait(3500); await shot('barco'); ok('puntos cerca', await p.locator('.around li').count() > 3, (await p.locator('.around li').first().textContent())); ok('previsión', await p.locator('.hours td').count() > 5, await p.locator('.now').textContent().catch(() => 'sin datos'))
await p.locator('.boat').evaluate(e => e.scrollTo(0, 800)); await wait(400); await shot('barco2'); await wide(p); await p.locator('.boat').evaluate(e => e.scrollTo(0, 0)); await p.locator('.huge').click(); await wait(600); await shot('barco-apuntar'); ok('propone el punto más cercano', (await p.locator('dialog.slate input').first().inputValue()).length > 2, await p.locator('dialog.slate input').first().inputValue()); await p.locator('dialog.slate .btn.primary').click(); await p.locator('.panel.dive').waitFor({ timeout: 4000 }); ok('pasa a la ficha nueva', await p.locator('.boat[open]').count() === 0)
}
console.log(bad ? `${bad} FALLOS` : 'TODO BIEN'); await b.close()
