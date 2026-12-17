// Amigos en la inmersión: se marcan con un toque y lo demás se escribe a mano. Sin nube (URL de un servidor sin Supabase): node tests/browser/pals.mjs
import { launch } from './launch.mjs'
import { seed } from './seed.mjs'
const dir = process.env.SHOT ?? (await import('node:os')).tmpdir(), url = process.env.URL ?? 'http://localhost:4179/diveglobe/'
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'OK ' : 'MAL', n, x) }
const b = await launch()
for (const viewport of [{ width: 1366, height: 820 }, { width: 390, height: 844 }]) {
  const p = await (await b.newContext({ serviceWorkers: 'block', viewport })).newPage(); p.on('pageerror', e => { bad++; console.log('PAGEERR', e.message.slice(0, 300)) })
  await p.goto(url); await p.locator('.count').waitFor({ timeout: 120000 }); await seed(p, { photos: false })
  await p.evaluate(async () => {
    const db = await new Promise((ok, ko) => { const r = indexedDB.open('diveglobe'); r.onsuccess = () => ok(r.result); r.onerror = ko })
    const f = (id, name, color) => ({ id, name, color, at: '2026-12-01', shown: true, dives: [] })
    await new Promise(ok => { const t = db.transaction(['friends', 'dives'], 'readwrite'); [f('a', 'Ona', '#ff9ac1'), f('b', 'Marta', '#b8f06a')].forEach(x => t.objectStore('friends').put(x))
      const g = t.objectStore('dives').getAll(); g.onsuccess = () => g.result.forEach(d => t.objectStore('dives').put({ ...d, buddy: 'ona, Pau' })); t.oncomplete = ok })
  })
  await p.reload(); await p.locator('.count').waitFor()
  await p.locator('.mylog >> visible=true').click(); await p.locator('.dives .go').first().click()
  await p.locator('.dive button', { hasText: /^(Edita|Editar|Edit)$/ }).first().click()
  const box = p.locator('dialog.modal .pals-in'); await box.waitFor()
  const on = async n => (await box.locator('button', { hasText: n }).getAttribute('aria-pressed')) === 'true'
  ok('legend Amics/Amigos', /Amics|Amigos|Buddies/.test(await box.locator('legend').textContent()))
  ok('Ona marcada y Marta no', await on('Ona') && !await on('Marta'))
  ok('lo demás, a mano', await box.locator('input').inputValue() === 'Pau')
  await box.locator('button', { hasText: 'Marta' }).click(); await box.locator('button', { hasText: 'Ona' }).click()
  await box.scrollIntoViewIfNeeded(); await p.waitForTimeout(400); await p.screenshot({ path: `${dir}/pals-${viewport.width}.png` })
  await p.locator('dialog.modal .btn.primary').click(); await p.waitForTimeout(800)
  const saved = await p.evaluate(async () => { const db = await new Promise(ok => { const r = indexedDB.open('diveglobe'); r.onsuccess = () => ok(r.result) }); return new Promise(ok => { const g = db.transaction('dives').objectStore('dives').getAll(); g.onsuccess = () => ok(g.result.map(d => d.buddy).find(x => x !== 'ona, Pau')) }) })
  ok('guarda «Marta, Pau»', saved === 'Marta, Pau', saved)
  ok('lo enseña en la inmersión', (await p.locator('.dive').first().textContent()).includes('Marta, Pau'))
  await p.context().close()
}
await b.close(); console.log(bad ? `${bad} MAL` : 'TODO BIEN'); process.exit(bad ? 1 : 0)
