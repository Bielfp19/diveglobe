// Une varias capturas en una sola imagen para revisarlas de un vistazo.
import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'
const [out, w, ...f] = process.argv.slice(2), b = await chromium.launch(), p = await b.newPage({ viewport: { width: f.length * (Number(w) + 10), height: 400 } })
await p.setContent(`<body style="margin:0;display:flex;align-items:flex-start;gap:10px;background:#888">${f.map(x => `<img style="width:${w}px" src="data:image/png;base64,${readFileSync(x).toString('base64')}">`).join('')}`); await p.waitForTimeout(400); await p.screenshot({ path: out, fullPage: true }); await b.close()
