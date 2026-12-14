import { chromium } from '@playwright/test'
const dir = process.env.SHOT, url = process.env.URL ?? 'http://localhost:4179/diveglobe/'
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const p = await (await b.newContext({ viewport: { width: 1366, height: 820 } })).newPage()
p.on('console', m => m.type() === 'error' && console.log('ERR', m.text().slice(0, 250))); p.on('pageerror', e => console.log('PAGEERR', e.message))
await p.goto(url); await p.locator('.count').waitFor(); await p.locator('.acts button').first().click(); await p.waitForTimeout(3000); await p.screenshot({ path: `${dir}/f1.png` })
const s = p.locator('.search input'); await s.fill('manta'); await p.waitForTimeout(1500); await p.screenshot({ path: `${dir}/f2.png` }); console.log(await p.locator('.results').innerText())
await p.locator('.animals button').first().click(); await p.waitForTimeout(3000); await p.screenshot({ path: `${dir}/f3.png` }); console.log(await p.locator('.panel .lead').first().innerText())
await s.fill('carall bernat'); await p.locator('.results button').first().click(); await p.waitForTimeout(8000); await p.locator('.panel.site .body').evaluate(e => e.scrollTop = 230); await p.waitForTimeout(800); await p.screenshot({ path: `${dir}/f4.png` })
await b.close()
