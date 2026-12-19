// Genera los vídeos sintéticos y mide aperturas frías y calientes de la película.
// CASE=small|large URL=http://localhost:4291/diveglobe/ node tests/browser/reel-bench.mjs
import { launch } from './launch.mjs'
import { seed } from './seed.mjs'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

const root = 'data/cache/reel-baseline', corpus = `${root}/corpus`, base = process.env.URL ?? 'http://localhost:4291/diveglobe/'
mkdirSync(corpus, { recursive: true })
const browser = await launch(), context = await browser.newContext({ viewport: { width: 1366, height: 820 }, acceptDownloads: true })
const page = await context.newPage()
page.on('pageerror', e => console.log('PAGEERR', e.message.slice(0, 300)))

async function makeVideo(shape) {
  return page.evaluate(async shape => {
    const [w, h] = shape === 'tall' ? [480, 854] : [854, 480], c = document.createElement('canvas')
    c.width = w; c.height = h
    const g = c.getContext('2d'), stream = c.captureStream(12), mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(x => MediaRecorder.isTypeSupported(x))
    if (!mime) throw new Error('MediaRecorder WebM no disponible')
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 900_000 }), chunks = [], stopped = new Promise(resolve => rec.onstop = resolve)
    let seed = 2501919
    const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
    rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data) }; rec.start(); const start = performance.now()
    await new Promise(resolve => { const draw = now => {
      const t = (now - start) / 1000; g.fillStyle = `hsl(${Math.floor(t * 37) % 360} 70% 30%)`; g.fillRect(0, 0, w, h)
      for (let i = 0; i < 36; i++) { g.fillStyle = `hsla(${Math.floor(rand() * 360)} 90% 70% / .8)`; g.beginPath(); g.arc(rand() * w, rand() * h, 5 + rand() * 32, 0, Math.PI * 2); g.fill() }
      g.fillStyle = 'white'; g.font = `${Math.max(20, w / 18)}px sans-serif`; g.fillText(`${shape} ${t.toFixed(1)}`, 20, h / 2)
      if (t < 3) requestAnimationFrame(draw); else { rec.stop(); resolve() }
    }; requestAnimationFrame(draw) })
    await stopped; stream.getTracks().forEach(x => x.stop())
    const blob = new Blob(chunks, { type: mime }), bytes = new Uint8Array(await blob.arrayBuffer()), probe = document.createElement('video'), objectUrl = URL.createObjectURL(blob); let binary = ''
    probe.preload = 'metadata'; probe.src = objectUrl
    await new Promise((resolve, reject) => { probe.onloadedmetadata = resolve; probe.onerror = () => reject(new Error('No se pudo leer la duración del vídeo generado')) })
    const duration = probe.duration; probe.removeAttribute('src'); URL.revokeObjectURL(objectUrl)
    for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
    return { data: btoa(binary), mime, duration, width: w, height: h }
  }, shape)
}

if (process.argv.includes('--generate') || !existsSync(`${corpus}/wide.webm`) || !existsSync(`${corpus}/tall.webm`)) {
  await page.goto('about:blank'); const files = []
  for (const shape of ['wide', 'tall']) {
    const v = await makeVideo(shape), bytes = Buffer.from(v.data, 'base64'), path = `${corpus}/${shape}.webm`; writeFileSync(path, bytes)
    files.push({ id: shape, path, sha256: createHash('sha256').update(bytes).digest('hex'), durationSeconds: v.duration, bytes: bytes.length, codec: v.mime, width: v.width, height: v.height, origin: 'synthetic-browser-canvas', profile: shape === 'wide' ? 'measured' : 'manual', time: shape === 'wide' ? 'valid' : 'absent', seed: 2501919, expectedMarks: [`orientation:${shape}`, `profile:${shape === 'wide' ? 'measured' : 'manual'}`, `time:${shape === 'wide' ? 'valid' : 'absent'}`] })
  }
  writeFileSync(`${root}/corpus-generated.json`, JSON.stringify({ seed: 2501919, generatedBy: 'tests/browser/reel-bench.mjs', browser: browser.version(), files }, null, 2))
  console.log('CORPUS', JSON.stringify(files.map(({ id, sha256, bytes, codec }) => ({ id, sha256, bytes, codec }))))
}

if (process.env.CASE) {
  const count = ({ empty: 0, one: 1, small: 4, degraded: 4, large: 16 })[process.env.CASE] ?? 4, records = []
  await page.addInitScript(() => {
    window.__benchEvents = []; window.__benchCycle = 0
    window.__diveReelBench = event => { if (event.type === 'open') window.__benchCycle++; window.__benchEvents.push({ ...event, cycle: window.__benchCycle }) }
  })
  await page.goto(base); await page.locator('.count').waitFor({ timeout: 60000 }); await seed(page, { photos: false })
  const data = readFileSync(`${corpus}/wide.webm`).toString('base64'), tall = readFileSync(`${corpus}/tall.webm`).toString('base64')
  await page.evaluate(async ({ count, data, tall, mixed }) => {
    const decode = x => Uint8Array.from(atob(x), c => c.charCodeAt(0)), db = await new Promise((ok, no) => { const r = indexedDB.open('diveglobe'); r.onsuccess = () => ok(r.result); r.onerror = no })
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#064'; g.fillRect(0, 0, 64, 64); const thumb = await new Promise(resolve => c.toBlob(resolve, 'image/jpeg'))
    const dives = await new Promise((ok, no) => { const r = db.transaction('dives').objectStore('dives').getAll(); r.onsuccess = () => ok(r.result); r.onerror = no }), tx = db.transaction(['dives', 'media', 'blobs'], 'readwrite'), media = tx.objectStore('media'), blobs = tx.objectStore('blobs'), diveStore = tx.objectStore('dives'), stamp = Date.parse('2025-06-14T10:20:30Z')
    media.clear(); blobs.clear()
    for (let d = 0; d < dives.length; d++) {
      const dive = dives[d]; if (count > 4 || (mixed && d % 2)) delete dive.profile; diveStore.put(dive)
      for (let i = 0; i < count; i++) {
        const id = `bench-${d}-${i}`, bytes = decode(i % 2 ? tall : data), blob = new Blob([bytes], { type: 'video/webm' })
        const m = { id, kind: 'video', name: `bench-${i}.webm`, size: blob.size, full: true, diveId: dive.id, thumb }; if (count === 4 && (!mixed || i % 2 === 0)) m.taken = new Date(stamp + i * 60_000).toISOString().slice(0, 19); media.put(m); blobs.put(blob, id)
      }
    }
    await new Promise((ok, no) => { tx.oncomplete = ok; tx.onerror = no }); db.close()
  }, { count, data, tall, mixed: process.env.CASE === 'degraded' })
  await page.reload(); await page.locator('.count').waitFor(); await page.locator('.mylog').click(); await page.locator('.log .dives .go').last().click(); await page.locator('.dive').waitFor()
  if (process.env.CASE === 'degraded' && process.env.NETWORK) {
    const cdp = await context.newCDPSession(page); await cdp.send('Network.enable')
    await cdp.send('Network.emulateNetworkConditions', { offline: process.env.NETWORK === 'offline', latency: 150, downloadThroughput: 625000, uploadThroughput: 625000 })
  }
  const saveCsv = () => { const header = Object.keys(records[0] ?? { case: '', device: '' }), esc = x => `"${String(x ?? '').replaceAll('"', '""')}"`; writeFileSync(`${root}/${process.env.CASE}.csv`, [header.join(','), ...records.map(r => header.map(k => esc(r[k])).join(','))].join('\n')) }
  if (process.env.CASE === 'empty') {
    const absent = await page.locator('.dive .poster').count() === 0
    records.push({ case: 'empty', device: 'desktop-edge', network: 'unthrottled', route: 'local-indexeddb', cache: 'n/a', pair: 1, click_ms: '', first_canvas_ms: '', video_frame_ms: '', visible_progress: false, media: 0, samples: 0, analysis_ms: 0, per_media: '[]', audio_ms: '', export_ms: '', requests: 0, bytes: 0, poster_absent: absent })
    saveCsv(); console.log(absent ? 'EMPTY OK sin medios no aparece póster' : 'EMPTY MAL');
  } else {
  const measureOpen = async (pair, cache) => {
    if (cache === 'cold') await page.evaluate(() => window.__diveReelBench.clearStudies?.())
    const before = await page.evaluate(() => window.__benchEvents.length), readyBefore = await page.evaluate(() => window.__benchEvents.filter(x => x.type === 'ready').length), requestBefore = await page.evaluate(() => performance.getEntriesByType('resource').length)
    await page.locator('.dive .poster').click(); await page.locator('.cine[open]').waitFor(); await page.locator('.screen canvas').waitFor({ timeout: 90000 })
    await page.waitForFunction(n => window.__benchEvents.filter(x => x.type === 'ready').length > n, readyBefore, { timeout: 90000 })
    await page.waitForTimeout(pair === 0 && cache === 'cold' ? 12000 : 3600)
    const events = await page.evaluate(n => window.__benchEvents.slice(n), before), ready = events.find(x => x.type === 'ready'), open = events.find(x => x.type === 'open'), click = events.find(x => x.type === 'click'), paint = events.find(x => x.type === 'paint')
    let exportMs = ''
    if ((process.env.CASE === 'small' || process.env.CASE === 'large') && pair === 0 && cache === 'cold') {
      await page.locator('.cine footer .row .btn.primary').click()
      await page.waitForFunction(() => window.__benchEvents.some(x => x.type === 'export-start'), null, { timeout: 30000 })
      await page.locator('.cine .dev button').click()
      await page.waitForFunction(() => window.__benchEvents.some(x => x.type === 'export-cancel'), null, { timeout: 30000 })
      exportMs = (await page.evaluate(() => window.__benchEvents.findLast(x => x.type === 'export-cancel')?.ms)) ?? ''
    }
    const network = await page.evaluate(n => { const a = performance.getEntriesByType('resource').slice(n); return { requests: a.length, bytes: a.reduce((s, x) => s + (x.transferSize || 0), 0) } }, requestBefore)
    const vf = events.find(x => x.type === 'video-frame' && open && x.at >= open.at)
    records.push({ case: process.env.CASE, device: 'desktop-edge', network: process.env.NETWORK ?? 'unthrottled', route: 'local-indexeddb', cache, pair: pair + 1, click_ms: ready && click ? Math.round(ready.at - click.at) : '', first_canvas_ms: paint && open ? Math.round(paint.at - open.at) : '', video_frame_ms: vf && open ? Math.round(vf.at - open.at) : '', visible_progress: events.some(x => x.type === 'progress' && x.visible), media: count, samples: events.filter(x => x.type === 'analysis').reduce((n, x) => n + (x.samples || 0), 0), analysis_ms: events.filter(x => x.type === 'analysis').reduce((n, x) => n + x.ms, 0), per_media: JSON.stringify(events.filter(x => x.type === 'analysis-detail')), audio_ms: events.find(x => x.type === 'audio-ready')?.ms ?? '', export_ms: exportMs, requests: network.requests, bytes: network.bytes })
    saveCsv(); console.log('MEASURE', cache, pair + 1, records.at(-1).click_ms, records.at(-1).first_canvas_ms, records.at(-1).analysis_ms)
    await page.locator('.cine .out').click(); await page.locator('.dive .poster').waitFor()
  }
  const pairs = process.env.CASE === 'small' || process.env.CASE === 'large' ? 10 : 1
  for (let pair = 0; pair < pairs; pair++) {
    await measureOpen(pair, 'cold'); await measureOpen(pair, 'warm')
  }
  }
  saveCsv()
  const stats = values => { const a = values.filter(Number.isFinite).sort((x, y) => x - y); return a.length ? { median: a[Math.floor((a.length - 1) * .5)], p90: a[Math.ceil(a.length * .9) - 1] } : null }
  console.log('SUMMARY', JSON.stringify({ case: process.env.CASE, coldClick: stats(records.filter(r => r.cache === 'cold').map(r => +r.click_ms)), warmClick: stats(records.filter(r => r.cache === 'warm').map(r => +r.click_ms)), firstCanvas: stats(records.filter(r => r.first_canvas_ms).map(r => +r.first_canvas_ms)), videoFrame: stats(records.filter(r => r.video_frame_ms).map(r => +r.video_frame_ms)), audio: stats(records.filter(r => r.audio_ms).map(r => +r.audio_ms)) }))
}
await browser.close()
