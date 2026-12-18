// Amigos por solicitud: una persona busca a otra por el nombre y le pide amistad; hasta que la otra no acepta, no son amigas.
//   node tests/backend/server.ts 54329  ·  build con VITE_SUPABASE_URL=http://localhost:54329 y preview en 4183
//   SHOT=carpeta [MOBILE=1] [URL=…] node tests/browser/asks.mjs
import { launch } from './launch.mjs'
const dir = process.env.SHOT ?? (await import('node:os')).tmpdir(), url = process.env.URL ?? 'http://localhost:4183/diveglobe/', phone = !!process.env.MOBILE, tag = Date.now().toString(36), A = `Núria${tag}`, B = `Quim${tag}`
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'OK ' : 'MAL', n, x) }
const b = await launch()
const open = async (who, l) => {
  const ctx = await b.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 820 }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone, serviceWorkers: 'block' })
  await ctx.addInitScript(l => { try { localStorage.setItem('lang', l) } catch { /* about:blank */ } }, l)
  const p = await ctx.newPage(); p.on('pageerror', e => { bad++; console.log('PAGEERR', who, e.message.slice(0, 300)) })
  await p.goto(url); await p.locator('.count').waitFor({ timeout: 120000 }); await p.locator('.acts .inbtn').click(); await p.locator('.account .google').click(); await p.getByText('Entrada de prueba').waitFor()
  const u = new URL(p.url()); u.searchParams.set('as', who); await p.goto(u.href); await p.waitForURL(/diveglobe/); await p.locator('.count').waitFor(); await p.waitForTimeout(3000)
  await p.locator('.stepd[open]').waitFor({ timeout: 60000 }).catch(() => {}) // la guía de la cuenta nueva sale tras sincronizar: sin espera fija
  for (let i = 0; i < 4; i++) {
    const out = p.locator('.stepd[open] .out, .coach .link').first()
    if (await out.count()) { await out.click(); await p.waitForTimeout(250) }
  }
  while (await p.locator('dialog[open]').count()) { await p.keyboard.press('Escape'); await p.waitForTimeout(250) }
  return p
}
const shot = (p, n) => p.screenshot({ path: `${dir}/${phone ? 'm' : 'd'}-${n}.png` })
const friends = async p => { await p.locator('.mylog >> visible=true').click(); await p.waitForTimeout(500); await p.locator('[data-go=friends] >> visible=true').click(); await p.locator('.panel.friends').waitFor(); await p.waitForTimeout(500) }

const a = await open(A, 'es'), q = await open(B, 'ca')
await friends(a); await a.locator('.find input').fill(B.toLowerCase()); await a.locator('.find .people .person').filter({ hasText: B }).waitFor({ timeout: 10000 }); await shot(a, 'buscar')
const row = a.locator('.find .people .person').filter({ hasText: B }).first()
ok('sale en el buscador, sin ser amigos', await row.locator('.btn.primary').isVisible())
await row.locator('.btn.primary').click(); await a.waitForTimeout(1200); ok('pasa a pendiente', /Pendiente/.test(await row.textContent()))
ok('y sale en «Esperando respuesta»', (await a.locator('.find h4 ~ .people').textContent()).includes(B)); await shot(a, 'pendiente')
ok('pedir no hace amigos', await a.locator('.pals li').count() === 0)

// la otra persona ve el aviso (se mira cada medio minuto o al volver a la pestaña)
await q.reload(); await q.locator('.count').waitFor(); await q.waitForTimeout(3000)
ok('aviso en el botón del diario', await q.locator('.acts .mylog .ping, .dock .ping').textContent().catch(() => '') === '1'); await shot(q, 'aviso')
await friends(q); ok('la solicitud, arriba', (await q.locator('.asks').textContent()).includes(A) && await q.locator('.leaves .ping').count() >= 1, JSON.stringify([await q.locator('.asks').textContent(), A, await q.locator('.leaves .ping').count()])); await shot(q, 'solicitud')
await q.locator('.asks .person .btn.primary').click(); await q.waitForTimeout(2500)
ok('al aceptar desaparece la solicitud', await q.locator('.asks').count() === 0 && await q.locator('.acts .mylog .ping, .dock .ping').count() === 0)
ok('y ya son amigos aquí', (await q.locator('.pals').textContent().catch(() => '')).includes(A)); await shot(q, 'amigos')

// quien pidió se entera solo
let t0 = Date.now(); while (Date.now() - t0 < 45000 && !(await a.locator('.pals').textContent().catch(() => '')).includes(B)) await a.waitForTimeout(2000)
ok('y allí también, sin recargar', (await a.locator('.pals').textContent().catch(() => '')).includes(B), `${Math.round((Date.now() - t0) / 1000)} s`); await shot(a, 'amigos')
ok('ya no espera respuesta', await a.locator('.find h4').count() === 0)
console.log(bad ? `${bad} fallos` : 'TODO BIEN'); await b.close(); process.exit(0)
