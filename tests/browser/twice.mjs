// La misma cuenta en un segundo navegador: cuánto tarda en tener todas las fotos.
//   node tests/backend/server.ts 54329  ·  build con VITE_SUPABASE_URL=http://localhost:54329 y preview en 4183
//   [N=40] [URL=…] node tests/browser/twice.mjs
import { launch } from './launch.mjs'
import { seed } from './seed.mjs'
const url = process.env.URL ?? 'http://localhost:4183/diveglobe/', N = Number(process.env.N ?? 40), who = `Tina ${Date.now().toString(36)}`
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'OK ' : 'MAL', n, x) }
const b = await launch(), count = p => p.evaluate(() => new Promise(r => { const o = indexedDB.open(localStorage.getItem('db') ?? 'diveglobe'); o.onsuccess = () => { const t = o.result.transaction(['media', 'outbox']), m = t.objectStore('media').getAll(), q = t.objectStore('outbox').getAll(); t.oncomplete = () => r({ thumbs: m.result.filter(x => x.thumb).length, all: m.result.length, queue: q.result.length }) } }))
const login = async p => { await p.locator('.mylog >> visible=true').click(); await p.waitForTimeout(800); await p.locator('.log .google >> nth=0').click(); await p.getByText('Entrada de prueba').waitFor(); const u = new URL(p.url()); u.searchParams.set('as', who); await p.goto(u.href); await p.waitForURL(/diveglobe/); await p.locator('.count').waitFor() }
// 1. el primero sube las N fotos
const a = await (await b.newContext()).newPage(); await a.goto(url); await a.locator('.count').waitFor({ timeout: 120000 }); await seed(a, { many: N }); await a.reload(); await a.locator('.count').waitFor(); await login(a)
let t0 = Date.now(), c; do { await a.waitForTimeout(1500); c = await count(a) } while (c.queue > 0 && Date.now() - t0 < 300000)
ok(`el primero lo sube todo (${N} fotos)`, c.queue === 0, `${Math.round((Date.now() - t0) / 1000)} s`)
// 2. el segundo entra y espera a tenerlas
const p = await (await b.newContext()).newPage(); await p.goto(url); await p.locator('.count').waitFor({ timeout: 120000 }); t0 = Date.now(); await login(p)
const marks = []; do { await p.waitForTimeout(500); c = await count(p); if (c.thumbs && !marks.length) marks.push(Date.now() - t0) } while (c.thumbs < N && Date.now() - t0 < 300000)
ok('el segundo navegador las tiene todas', c.thumbs >= N, `primera a los ${((marks[0] ?? 0) / 1000).toFixed(1)} s, todas a los ${((Date.now() - t0) / 1000).toFixed(1)} s`)
console.log(bad ? `${bad} FALLOS` : 'TODO BIEN'); await b.close()
