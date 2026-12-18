// URL=http://localhost:4283/diveglobe/ MOBILE=1 node tests/browser/giftwhat.mjs
import { createHash, randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { expect } from '@playwright/test'
import { launch } from './launch.mjs'

const url = process.env.URL ?? 'http://localhost:4283/diveglobe/'
const api = process.env.BACKEND ?? 'http://localhost:54429'
const dir = process.env.SHOT ?? 'data/cache/codex-regalo'
const phone = process.env.MOBILE === '1', pre = phone ? 'm' : 'd'
const tag = randomUUID().slice(0, 8)
const words = {
  ca: ['Què és aquest regal', 'El teu diari d’immersions', 'immersió amb', 'immersions amb', 'Comparteix amb qui vulguis', 'Cromos i punts de busseig', 'No es comparteix res si tu no vols', 'Baixem'],
  es: ['Qué es este regalo', 'Tu diario de inmersiones', 'inmersión con', 'inmersiones con', 'Comparte con quien tú elijas', 'Cromos y puntos de buceo', 'Nada se comparte si tú no quieres', 'Bajamos'],
  en: ['What’s in this gift', 'Your dive logbook', 'dive with', 'dives with', 'Share with friends you choose', 'Collect cards and find dive sites', 'Nothing is shared unless you want it to be', 'Let’s go down'],
}

async function post(path, body, session) {
  const headers = { 'content-type': 'application/json' }
  if (session) headers.authorization = `Bearer ${session.access_token}`
  const response = await fetch(api + path, { method: 'POST', headers, body: JSON.stringify(body) })
  if (!response.ok) throw new Error(`${path}: ${response.status} ${await response.text()}`)
  return response.status === 204 ? null : response.json()
}
const rpc = (session, fn, args) => post(`/rest/v1/rpc/${fn}`, args, session)

async function account(name) {
  const verifier = randomUUID() + randomUUID()
  const challenge = createHash('sha256').update(verifier).digest('base64url')
  const params = new URLSearchParams({ as: name + tag, redirect_to: url, code_challenge: challenge })
  const response = await fetch(`${api}/auth/v1/authorize?${params}`, { redirect: 'manual' })
  const code = new URL(response.headers.get('location')).searchParams.get('code')
  const session = await post('/auth/v1/token?grant_type=pkce', { auth_code: code, code_verifier: verifier })
  await rpc(session, 'profile_save', { name, guided: true })
  return session
}

let bad = 0
async function check(name, run) {
  try {
    await run()
    console.log('OK', pre, name)
  } catch (error) {
    bad++
    console.log('MAL', pre, name, error.message)
  }
}

const b = await launch()
async function visit(code, lang, run, { session, reduce = false } = {}) {
  const ctx = await b.newContext({
    viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    isMobile: phone, hasTouch: phone, serviceWorkers: 'block', reducedMotion: reduce ? 'reduce' : 'no-preference',
  })
  try {
    await ctx.addInitScript(({ lang, session }) => {
      localStorage.setItem('lang', lang)
      if (session) localStorage.setItem('dg-auth', JSON.stringify(session))
    }, { lang, session })
    const p = await ctx.newPage()
    p.on('pageerror', e => { bad++; console.log('PAGEERR', pre, lang, e.message) })
    await p.goto(new URL(`#obre=${code}`, url).href)
    await run(p)
  } finally {
    await ctx.close()
  }
}

const reveal = async p => {
  const tug = p.locator('.present .tug')
  if (phone) await tug.tap()
  else await tug.click()
}
async function contents(p, lang, count, from, action) {
  const [heading, log, one, many, share, explore, privacy, accept] = words[lang]
  const section = p.getByRole('region', { name: heading })
  const rows = section.getByRole('listitem')
  await expect(section.locator('h4')).toHaveText([log, ...(count ? [`${count} ${count === 1 ? one : many} ${from}`] : []), share, explore, privacy], { timeout: 20000 })
  await expect(rows.locator('.gift-what-mark span')).toHaveText(Array.from({ length: count ? 5 : 4 }, (_, i) => `#${i + 1}`))
  const end = p.locator('.present .last')
  const button = action === 'session' ? end.getByRole('button', { name: accept, exact: true })
    : action === 'own' ? end.getByRole('button', { name: 'Cerrar', exact: true }) : end.locator('button.google')
  await button.scrollIntoViewIfNeeded()
  await expect(button).toBeInViewport({ ratio: 1 })
  expect(await section.evaluate(e => {
    const page = e.parentElement
    const bounds = e.getBoundingClientRect()
    const last = e.nextElementSibling.getBoundingClientRect()
    const rows = [...e.querySelectorAll('li')]
    return page.scrollWidth <= page.clientWidth + 1 && bounds.bottom <= last.top &&
      rows.every(row => {
        const [mark, copy] = row.children
        return mark.getBoundingClientRect().right <= copy.getBoundingClientRect().left && copy.scrollWidth <= copy.clientWidth + 1
      })
  })).toBe(true)
  return section
}

try {
  const giver = await account('Coral'), guest = await account('Mar')
  const dives = Array.from({ length: 10 }, (_, i) => ({
    id: `giftwhat-${i}`, date: '2026-07-14T09:00', name: 'Cala de prova', lat: 42, lon: 3.2 + i * .01,
    species: ['Mola mola'], edited: new Date().toISOString(),
  }))
  await rpc(giver, 'sync', { changes: { dives }, since: 0 })
  const make = async (count, from = 'Coral', opensAt = null) => (await rpc(giver, 'gift_make', {
    to_name: 'Mar', from_name: from, letter: 'Ens veiem sota l’aigua!', dives: dives.slice(0, count).map(d => d.id), opens_at: opensAt,
  })).code
  const long = 'Atlantis'.repeat(7)
  const regular = await make(2), one = await make(1), many = await make(10, long), empty = await make(0)
  const future = await make(0, 'Coral', new Date(Date.now() + 864e5).toISOString())
  for (const lang of Object.keys(words)) {
    await check(`${lang}: carta, mapa, cromos, cinco puntos y botón`, () => visit(regular, lang, async p => {
      await reveal(p)
      const section = await contents(p, lang, 2, 'Coral', 'google')
      await expect(p.locator('.present .sheet ~ .gmap ~ .gcards ~ .gift-what + .last')).toHaveCount(1, { timeout: 30000 })
      await section.scrollIntoViewIfNeeded()
      await expect.poll(() => section.locator('li').evaluateAll(rows => rows.map(e => getComputedStyle(e).animationDelay))).toEqual(['0s', '0.09s', '0.18s', '0.27s', '0.36s'])
      await section.screenshot({ path: join(dir, `${pre}-${lang}.png`), animations: 'disabled' })
    }))
    await check(`${lang}: singular con sesión y movimiento reducido`, () => visit(one, lang, async p => {
      await reveal(p)
      const section = await contents(p, lang, 1, 'Coral', 'session')
      await section.scrollIntoViewIfNeeded()
      await expect(section).toHaveClass(/seen/)
      expect(await section.locator('li').evaluateAll(rows => rows.every(e => getComputedStyle(e).animationName === 'none'))).toBe(true)
    }, { session: guest, reduce: true }))
  }
  await check('10 inmersiones y nombre largo; vista previa propia', () => visit(many, 'es', async p => {
    await reveal(p)
    await contents(p, 'es', 10, long, 'own')
  }, { session: giver }))
  await check('sin inmersiones se omite solo el punto correspondiente', () => visit(empty, 'es', async p => {
    await reveal(p)
    await contents(p, 'es', 0, 'Coral', 'google')
  }))
  await check('regalo futuro: el tirador no descubre la carta', () => visit(future, 'es', async p => {
    await expect(p.locator('.present .hint .btn')).toBeVisible({ timeout: 20000 })
    await reveal(p)
    await expect(p.locator('.present .float')).toHaveClass(/nope/)
    await expect(p.locator('.present')).toHaveClass(/tied/)
    await expect(p.locator('.present .gift-what')).toHaveCount(0)
  }))
  await rpc(guest, 'gift_claim', { code: regular })
  await check('regalo ya aceptado: sin carta ni explicación', () => visit(regular, 'es', async p => {
    await expect(p.locator('.present .plain .google')).toBeVisible({ timeout: 20000 })
    await expect(p.locator('.present .gift-what')).toHaveCount(0)
  }))
} catch (error) {
  bad++
  console.log('MAL', pre, error.message)
} finally {
  await b.close()
}
console.log(bad ? `${bad} fallos` : 'TODO BIEN')
process.exitCode = Number(bad > 0)
