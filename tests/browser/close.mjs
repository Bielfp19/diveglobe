// Experiencia de cerca: ficha, imagen del lugar y entrada automática al acercarse del todo.
import { chromium } from '@playwright/test'
const dir = process.env.SHOT, url = process.env.URL ?? 'http://localhost:4179/diveglobe/', b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width: 1366, height: 820 }, serviceWorkers: 'block' })).newPage()
p.on('pageerror', e => console.log('PAGEERR', e.message)); await p.goto(url); await p.locator('.count').waitFor()
for (const [i, q] of ['yongala', 'thistlegorm', 'silfra', 'barracuda point'].entries()) { await p.locator('.search input').fill(q); await p.locator('.results button').first().click(); await p.waitForTimeout(8000); await p.screenshot({ path: `${dir}/c${i}.png` }) }
await p.locator('.cover').click(); await p.waitForTimeout(5000); await p.screenshot({ path: `${dir}/c4.png` }); console.log('visor:', await p.locator('.dip footer').textContent()); await p.keyboard.press('Escape')
await p.locator('.search input').fill('thistlegorm'); await p.locator('.results button').first().click(); await p.waitForTimeout(6000); await p.mouse.move(893, 410)
for (let i = 0; i < 30 && !await p.locator('.dip').count(); i++) { await p.mouse.wheel(0, -300); await p.waitForTimeout(400) }
console.log('entra al acercarse:', await p.locator('.dip').count()); await b.close()
