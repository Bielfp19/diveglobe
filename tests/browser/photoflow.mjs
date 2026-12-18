import { launch } from './launch.mjs'
import { readFileSync, mkdirSync } from 'node:fs'
import { transformWithOxc } from 'vite'
const { code } = await transformWithOxc(readFileSync(new URL('../fixtures.ts', import.meta.url), 'utf8'), 'fixtures.ts', { lang: 'ts' })
const fx = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`)
const b = await launch(), mobile = process.env.MOBILE === '1', dir = 'data/cache/codex-fotos'
mkdirSync(dir, { recursive: true })
const p = await b.newPage({ viewport: mobile ? { width: 390, height: 844 } : { width: 1366, height: 820 } })
try {
  await p.goto(process.env.URL || 'http://localhost:4291/diveglobe/')
  await p.locator('.count').waitFor({ timeout: 120000 })
  const jpg = Uint8Array.from(await p.evaluate(async () => { const c = document.createElement('canvas'); c.width = 100; c.height = 100; return [...new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/jpeg'))).arrayBuffer())] }))
  await p.locator('.mylog >> visible=true').click()
  await p.locator('.log .addm > .btn').click()
  await p.locator('.log .addm-menu input[type=file]').setInputFiles({ name: 'gps.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(fx.exifJpeg('2026:07:04 10:05:00', 0.1, 0.1, jpg)) })
  await p.locator('.review2 section').first().waitFor({ timeout: 60000 })
  await p.locator('.sitepick input').waitFor()
  await p.screenshot({ path: `${dir}/sin-puntos-${mobile ? 'movil' : 'escritorio'}.png` })
  if (!await p.locator('.sitepick .note').count()) throw new Error('Falta aviso de ausencia de puntos')
  await p.locator('.sitepick input[type=search]').fill('Punto de prueba')
  await p.locator('.sitepick .btn').click()
  await p.locator('.review2 .where').getByText('Punto de prueba').waitFor()
  if (await p.locator('.review2 .strip img').count() !== 1) throw new Error('Se perdió la foto al pedir el punto')
  await p.screenshot({ path: `${dir}/punto-pedido-${mobile ? 'movil' : 'escritorio'}.png`, animations: 'disabled' })
  await p.locator('.review2 .btn.primary').click()
  await p.locator('dialog.dive-form').waitFor({ timeout: 60000 })
  const form = p.locator('dialog.dive-form')
  await form.locator('.media-in .shots li').first().waitFor()
  await form.locator('.media-in').scrollIntoViewIfNeeded()
  await p.screenshot({ path: `${dir}/formulario-${mobile ? 'movil' : 'escritorio'}.png`, animations: 'disabled' })
  await form.locator('.kill').click()
  if (!await form.isVisible()) throw new Error('Eliminar foto cerró el formulario')
  await form.locator('.kill').click()
  await form.locator('.shots li').waitFor({ state: 'detached' })
  await form.locator('.media-in input[type=file]').setInputFiles({ name: 'otra.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpg) })
  if (!await form.locator('.media-in').innerText().then(x => x.includes('1'))) throw new Error('No se añadió el archivo')
  console.log('TODO BIEN: GPS sin puntos y búsqueda manual visible')
} finally { await b.close() }

