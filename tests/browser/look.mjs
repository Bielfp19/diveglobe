import { chromium } from '@playwright/test'
const dir = process.env.SHOT, url = 'http://localhost:4179/diveglobe/'
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
for (const [n, viewport, mobile] of [['desk', { width: 1366, height: 820 }, false], ['mob', { width: 390, height: 844 }, true]]) {
  const p = await (await b.newContext({ viewport, hasTouch: mobile, isMobile: mobile, locale: 'ca-ES' })).newPage()
  p.on('console', m => m.type() === 'error' && console.log(n, 'ERR', m.text().slice(0, 300))); p.on('pageerror', e => console.log(n, 'PAGEERR', e.message.slice(0, 400)))
  await p.goto(url); await p.waitForTimeout(12000); await p.screenshot({ path: `${dir}/${n}-1.png` })
  console.log(n, await p.locator('.count').textContent().catch(() => 'sin recuento'))
}
await b.close()
