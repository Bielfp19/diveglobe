// Las caras de los cromos: el animal entero, aunque la foto sea alargada.
//   SHOT=carpeta [URL=…] node tests/browser/faces.mjs
import { launch } from './launch.mjs'
import { seed } from './seed.mjs'
const dir = process.env.SHOT ?? (await import('node:os')).tmpdir(), url = process.env.URL ?? 'http://localhost:4179/diveglobe/'
const b = await launch(), p = await (await b.newContext({ viewport: { width: 1366, height: 820 } })).newPage(); await p.addInitScript(() => localStorage.setItem('lang', 'es'))
await p.goto(url); await p.locator('.count').waitFor({ timeout: 60000 }); await seed(p, { photos: false })
await p.evaluate(() => new Promise(ok => { const r = indexedDB.open('diveglobe'); r.onsuccess = () => { const t = r.result.transaction('dives', 'readwrite'); t.objectStore('dives').put({ id: 'cara', date: '2026-05-01T10:00', name: 'Prueba', lat: -8.5, lon: 115.5, species: ['Choridactylus multibarbus', 'Synanceia verrucosa', 'Eucrossorhinus dasypogon', 'Aluterus monoceros', 'Rhincodon typus'], source: 'manual' }); t.oncomplete = ok } }))
await p.reload(); await p.locator('.count').waitFor(); await p.locator('.mylog >> visible=true').click(); await p.waitForTimeout(700); await p.locator('[data-go=album] >> visible=true').click(); await p.waitForTimeout(2500); await p.screenshot({ path: `${dir}/album.png` })
await p.locator('.cards button', { hasText: /piedra barbudo/i }).first().click(); await p.waitForTimeout(2500); await p.screenshot({ path: `${dir}/barbudo.png` }); await b.close()
