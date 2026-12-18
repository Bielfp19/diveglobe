import { expect } from '@playwright/test'
import { launch } from './launch.mjs'
import { seed } from './seed.mjs'

const url = process.env.URL ?? 'http://localhost:4283/diveglobe/'
const phone = process.env.MOBILE === '1', mode = phone ? 'móvil' : 'escritorio'
const names = {
  ca: ['Comentaris', 'Entra al teu compte', 'Escriu almenys 10', 'No hem pogut llegir', 'No hi ha connexió', 'Gràcies, ho llegirem.'],
  es: ['Comentarios', 'Entra en tu cuenta', 'Escribe al menos 10', 'No hemos podido leer', 'No hay conexión', 'Gracias, lo leeremos.'],
  en: ['Feedback', 'Sign in to send feedback', 'Enter at least 10', 'We could not read', 'You’re offline', 'Thank you. We’ll read it.'],
}
const browser = await launch(), errors = []
try {
  const context = await browser.newContext({
    viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 820 },
    isMobile: phone, hasTouch: phone, serviceWorkers: 'block',
  })
  await context.addInitScript(() => { if (!localStorage.getItem('lang')) localStorage.setItem('lang', 'es') })
  const p = await context.newPage()
  p.on('pageerror', e => { errors.push(e.message); console.log('PAGEERR', e.message) })
  await p.goto(url)
  await p.locator('.count').waitFor({ timeout: 90000 })
  await seed(p, { photos: false })
  await p.reload()
  await p.locator('.count').waitFor({ timeout: 90000 })
  await p.locator('.inbtn').click()
  await expect(p.getByRole('button', { name: 'Comentarios' })).toBeDisabled()
  await expect(p.locator('.account').getByText(/Entra en tu cuenta para enviar un comentario/)).toBeVisible()
  console.log('OK', mode, 'sin sesión')
  await p.locator('.account .google').click()
  await p.getByText('Entrada de prueba').waitFor()
  const login = new URL(p.url())
  login.searchParams.set('as', `Comentarios ${mode} ${Date.now()}`)
  await p.goto(login.href)
  await p.waitForURL(/diveglobe/)
  await p.locator('.inbtn').waitFor({ state: 'hidden', timeout: 60000 })
  const account = async () => {
    await p.locator('.mylog:visible').click()
    await p.locator('.log .me').click({ timeout: 60000 })
  }
  if (!phone) await account()

  const base64 = await p.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 2400
    c.height = 1400
    const g = c.getContext('2d')
    g.fillStyle = '#00aacc'
    g.fillRect(0, 0, c.width, c.height)
    return c.toDataURL('image/png').split(',')[1]
  })
  for (const [lang, [title, , short, imageError, offline, thanks]] of Object.entries(names)) {
    if (phone) {
      await p.locator('.acts button:has(.lucide-info)').click()
      await p.locator(`.langs button[lang=${lang}]`).click()
      await account()
    } else await p.locator('.acts select').selectOption(lang)
    const entry = phone ? p.locator('.account') : p.locator('.top')
    await entry.getByRole('button', { name: title, exact: true }).click()
    const dialog = p.getByRole('dialog', { name: title })
    const message = dialog.locator('textarea'), send = dialog.locator('button[type=submit]')
    await expect(dialog).toBeVisible()
    await message.fill('corto')
    await send.click()
    await expect(dialog.getByRole('alert')).toContainText(short)
    const files = dialog.locator('input[type=file]')
    await files.setInputFiles({ name: 'falsa.png', mimeType: 'image/png', buffer: Buffer.from('texto') })
    await expect(dialog.getByRole('alert')).toContainText(imageError)
    await files.setInputFiles({ name: 'captura.png', mimeType: 'image/png', buffer: Buffer.from(base64, 'base64') })
    await expect(dialog.locator('li img')).toHaveCount(1)
    await message.evaluate((el, png) => {
      const data = new DataTransfer()
      data.items.add(new File([Uint8Array.from(atob(png), c => c.charCodeAt(0))], 'pegada.png', { type: 'image/png' }))
      el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
    }, base64)
    await expect(dialog.locator('li img')).toHaveCount(2)
    expect(await dialog.locator('li img').first().evaluate(img => img.decode().then(() => img.naturalWidth))).toBe(1280)
    await expect(dialog.getByRole('checkbox')).toBeChecked()
    const body = `<b>Prueba de comentarios: ${mode}, ${lang}</b>`
    await message.fill(body)
    await context.setOffline(true)
    await send.click()
    await expect(dialog.getByRole('alert')).toContainText(offline)
    await expect(message).toHaveValue(body)
    await context.setOffline(false)
    if (lang === 'en') await dialog.getByRole('checkbox').uncheck()
    const promise = p.waitForResponse(r => r.url().endsWith('/rpc/feedback_send'))
    await send.click()
    const response = await promise
    expect(response.ok(), (await response.text()).slice(0, 300)).toBe(true)
    const payload = response.request().postDataJSON()
    expect(payload.message).toBe(body)
    expect(payload.shots).toHaveLength(2)
    for (const shot of payload.shots) expect(Buffer.from(shot, 'base64').length).toBeLessThanOrEqual(400000)
    if (lang === 'en') expect(payload.ctx).toBeNull()
    else expect(payload.ctx).toMatchObject({ lang, screen: 'account', version: '0.1.0' })
    await expect(dialog.getByRole('status')).toHaveText(thanks)
    await p.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    console.log('OK', mode, lang, 'validación, dos JPEG, sin conexión, envío y confirmación')
  }
  expect(errors).toEqual([])
  console.log('TODO BIEN')
} finally {
  await browser.close()
}
