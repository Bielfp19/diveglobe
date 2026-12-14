// Genera los iconos PNG de la PWA a partir de public/icon.svg
import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'
const b = await chromium.launch(), svg = readFileSync('public/icon.svg', 'utf8')
for (const n of [192, 512]) {
  const p = await b.newPage({ viewport: { width: n, height: n } })
  await p.setContent(`<style>*{margin:0}svg{display:block;width:${n}px;height:${n}px}</style>${svg}`)
  await p.screenshot({ path: `public/icon-${n}.png` })
}
await b.close()
