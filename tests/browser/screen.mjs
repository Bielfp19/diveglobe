// Inmersiones desde una captura del diario de otra app: una pantalla inventada al estilo de un diario de reloj,
// leída de verdad en el navegador, y la revisión con la que ya estaba señalada. SHOT=carpeta [URL=…] [MOBILE=1]
// Con API=http://localhost:54329 y URL de la copia de la nube (4183), entra con una cuenta de prueba y mira que la petición del punto llega al servidor.
import { launch } from './launch.mjs'
const dir = process.env.SHOT ?? (await import('node:os')).tmpdir(), url = process.env.URL ?? 'http://localhost:4191/diveglobe/', phone = !!process.env.MOBILE, pre = phone ? 'm' : 'd'
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'OK ' : 'MAL', n, x) }
const b = await launch(), ctx = await b.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 820 }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone })
await ctx.addInitScript(() => { try { localStorage.setItem('lang', 'es') } catch { /* about:blank */ } })

// la pantalla inventada: cinco tarjetas, una de un punto que no existe (número, nombre, fecha, país, metros y minutos).
// Se dibuja siempre igual, también en la vuelta de móvil: esa vuelta prueba la pantalla del móvil, no el lector.
const cards = [[41, 'Illes Medes', '14/9/2025', 'Spain', '24,8 m', '47 min'], [40, 'Cala Montgó', '13/9/2025', 'Spain', '12,0 m', '55 min'],
  [39, 'Thistlegorm', '2/5/2025', 'Egypt', '30,2 m', '38 min'], [38, 'Ras Mohammed', '1/5/2025', 'Egypt', '21,5 m', '44 min'], [37, 'Bajo Inventado', '30/4/2025', 'Egypt', '18,0 m', '50 min']]
const artCtx = await b.newContext({ viewport: { width: 592, height: 1100 } }), art = await artCtx.newPage()
await art.setContent(`<body style="margin:0;background:#111;color:#eee;font:22px system-ui,sans-serif">
  <h1 style="font-size:30px;padding:24px 20px 4px">2025</h1><p style="padding:0 20px;color:#aaa;font-size:19px">9 Dives, 0 Freedive Sessions</p>
  ${cards.map(([n, name, day, cc, m, min]) => `<div style="display:grid;grid-template-columns:90px 1fr 120px;gap:8px;padding:22px 20px;border-top:1px solid #333">
    <div style="color:#aaa;font-size:18px">Scuba<br><br>#${n}</div><div><b style="font-size:24px">${name}</b><br>${day}<br><span style="color:#aaa">${cc}</span></div>
    <div style="text-align:right">${m}<br>${min}</div></div>`).join('')}</body>`)
const png = await art.screenshot({ fullPage: true }); await artCtx.close()

const p = await ctx.newPage(); p.on('pageerror', e => { bad++; console.log('PAGEERR', e.message.slice(0, 300)) }); p.on('console', m => m.type() === 'error' && console.log('ERR', m.text().slice(0, 200))); p.on('response', r => r.status() >= 400 && console.log('HTTP', r.status(), r.url().slice(0, 120)))
const shot = n => p.screenshot({ path: `${dir}/${pre}-${n}.png` })
await p.goto(url); await p.locator('.count').waitFor()
// una ya estaba: la de Ras Mohammed, del mismo día y con la misma profundidad
await p.evaluate(() => new Promise((ok, no) => { const r = indexedDB.open('diveglobe'); r.onerror = no; r.onsuccess = () => { const db = r.result, x = db.transaction('dives', 'readwrite')
  x.objectStore('dives').put({ id: 'ya-1', date: '2025-05-01T10:00', name: '', species: [], source: 'manual', maxDepth: 21.5, duration: 44 }); x.oncomplete = () => { db.close(); ok() }; x.onerror = no } }))
await p.reload(); await p.locator('.count').waitFor()
const api = process.env.API
if (api) { // entrar con la cuenta de prueba, como en points.mjs
  await p.locator('.mylog >> visible=true').click(); await p.waitForTimeout(700); await p.locator('.log .google >> nth=0').click(); await p.getByText('Entrada de prueba').waitFor()
  const u = new URL(p.url()); u.searchParams.set('as', `Pau ${Date.now().toString(36)}`); await p.goto(u.href); await p.waitForURL(/diveglobe/); await p.locator('.count').waitFor(); await p.waitForTimeout(4000)
}
await p.locator('.mylog >> visible=true').click(); await p.waitForTimeout(500)
const t0 = Date.now()
await p.locator('.log label.btn:has(.lucide-scan-text) input[type=file]').first().setInputFiles({ name: 'diario.png', mimeType: 'image/png', buffer: png })
await p.locator('.reading').waitFor({ timeout: 5000 }).then(() => ok('se ve que está leyendo', true), () => ok('se ve que está leyendo', false))
await p.locator('dialog.imp').waitFor({ timeout: 180000 }); console.log(`   leída en ${((Date.now() - t0) / 1000).toFixed(1)} s`); await p.waitForTimeout(400); await shot('captura-revisa')
const items = await p.locator('.imps li .pickd b').allTextContents(); console.log('   ', items.join(' · '))
ok('las cinco tarjetas', items.length === 5, items.length)
ok('nombres leídos', ['Medes', 'Montg', 'Thistlegorm', 'Ras Mohammed', 'Inventado'].every(n => items.some(x => x.includes(n))), items.join(', '))
ok('la que ya tenías, señalada y sin marcar', await p.locator('.imps li.dup').count() === 1 && !(await p.locator('.imps li.dup input[type=checkbox]').isChecked()))
ok('sin punto no se guarda', await p.locator('.imps li.need').count() === 0 || await p.locator('dialog.imp .btn.primary').isDisabled())
// el punto que no existe: se propone lo de esos días en Egipto, y se puede pedir; queda como punto propio aproximado
const inv = p.locator('.imps li', { hasText: 'Inventado' })
ok('sin nombre conocido, se proponen los puntos de esos días', (await inv.locator('select option').allTextContents()).some(x => /Egipto/.test(x)))
await inv.locator('.other').click(); await inv.locator('.seek .want').scrollIntoViewIfNeeded(); await shot('captura-buscar'); await inv.locator('.seek .want').click(); await inv.locator('.asked').waitFor({ timeout: 5000 }).catch(() => {})
ok('pedido: queda como punto propio, con la zona', await inv.locator('.asked').count() === 1 && !!await inv.locator('select').inputValue(), await inv.locator('.asked').textContent().catch(() => '')); await shot('captura-pedido')
const sel = p.locator('.imps li.on select')
for (let i = 0; i < await sel.count(); i++) { const x = sel.nth(i); if (!await x.inputValue()) await x.selectOption((await x.locator('option').count()) > 2 ? { index: 1 } : '-') }
await p.locator('dialog.imp .btn.primary').click(); await p.locator('dialog.imp').waitFor({ state: 'detached' }); await p.waitForTimeout(600)
const n = (await p.locator('.chron .yr h3 small').allTextContents()).reduce((a, x) => a + parseInt(x), 0)
ok('cuatro nuevas en el diario, sin repetir la que había', n === 5, n); await shot('captura-diario')
ok('sin desbordamiento horizontal', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
if (api) {
  const mine = await p.evaluate(async api => { const tok = JSON.parse(localStorage.getItem('dg-auth')).access_token
    const r = await fetch(`${api}/rest/v1/rpc/site_requests_mine`, { method: 'POST', headers: { authorization: `Bearer ${tok}`, apikey: 'x', 'content-type': 'application/json' }, body: '{}' }); return r.json() }, api)
  const one = Array.isArray(mine) ? mine.find(x => x.name === 'Bajo Inventado') : null
  ok('la petición llega al servidor, pendiente, con el punto propio', !!one && one.status === 'pending' && /^u/.test(one.siteId), JSON.stringify(one ?? mine).slice(0, 200))
}
console.log(bad ? `${bad} fallos` : 'TODO BIEN'); await b.close()
