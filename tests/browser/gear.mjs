// Lámina con todos los dibujos, para revisarlos de un vistazo: node tests/browser/gear.mjs salida.png
import { createServer } from 'vite'
import { chromium } from '@playwright/test'
import { createElement as h } from 'react'
import { renderToStaticMarkup as r } from 'react-dom/server'
import { readFileSync } from 'node:fs'
const v = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent', optimizeDeps: { noDiscovery: true, entries: [] } }), g = await v.ssrLoadModule('/src/components/Gear.tsx')
const font = readFileSync('node_modules/@fontsource-variable/anybody/files/anybody-latin-wdth-normal.woff2').toString('base64')
const types = ['reef', 'wreck', 'wall', 'cave', 'lake', 'artificial', 'custom', null], names = ['Dofí Nord', 'SS Thistlegorm', 'Blue Hole', 'Cova de la Vaca', 'Cenote Dos Ojos', 'Illes Medes: el Salpatxot', 'Manta Point', 'La Ferranelles']
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 860 } })
await p.setContent(`<style>@font-face{font-family:'Anybody Variable';src:url(data:font/woff2;base64,${font});font-stretch:50% 150%;font-weight:100 900}${readFileSync('src/styles.css', 'utf8').split('\n').filter(l => /^\.(stamp|tm)/.test(l)).join('')}body{margin:0;background:#8fe3d9;padding:16px;height:auto;overflow:auto}div{display:flex;gap:18px;align-items:center;flex-wrap:wrap;margin-bottom:12px}.tm{width:60px}</style>
<div>${r(h(g.Mask)).replace('<svg', '<svg width=440')}${['down', 'up', 'ok'].map(s => r(h(g.Hand, { sign: s, size: 130 }))).join('')}${r(h(g.Buoy)).replace('<svg', '<svg height=200')}${r(h(g.Diver)).replace('<svg', '<svg height=150')}</div>
<div>${types.map(t => r(h(g.TypeMark, { type: t }))).join('')}</div><div style="background:#f3fbf8;padding:10px">${names.map((n, i) => r(h(g.Stamp, { name: n, place: ['Espanya', 'Egipte', 'Belize'][i % 3], date: '14 juny 2025', depth: '24,5 m', type: types[i], n: i % 3 + 1 })).replace('<svg', '<svg width=130')).join('')}</div>
<div style="width:440px;background:#041f3a">${r(h(g.Seabed))}</div>`)
await p.waitForTimeout(500); await p.screenshot({ path: process.argv[2], fullPage: true }); await b.close(); await v.close()
