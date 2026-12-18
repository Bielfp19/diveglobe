// Supabase de juguete para trabajar sin cuenta: node tests/backend/server.ts [puerto] [carpeta donde guardar]
// Misma API que usa la web (auth con PKCE, rpc y storage) sobre Postgres de verdad. La pantalla de Google es de mentira y lo dice.
import { createHash, createHmac, randomBytes } from 'node:crypto'
import { createServer, type IncomingMessage } from 'node:http'
import { readFileSync } from 'node:fs'
import { database } from './db.ts'
import { handle } from '../../supabase/functions/nube/core.ts'

const port = Number(process.argv[2] ?? 54321), d = await database(process.argv[3]), KEY = 'solo-para-pruebas'
// país y región de cada punto, como en la nube (los escribe scripts/data/build_site_meta.py); sin ellos no hay zonas ni países en los puntos
try { if (!(await d.db.query('select 1 from public.site_meta limit 1')).rows.length) { await d.db.exec(readFileSync('data/cache/site_meta.sql', 'utf8')); console.log('site_meta cargado') } } catch (e) { console.log('sin site_meta:', (e as Error).message.slice(0, 120)) }
const codes = new Map<string, { uid: string; challenge: string }>(), fresh = new Map<string, string>(), files = new Map<string, Buffer>(), signed = new Map<string, string>()
const b64 = (x: string | Buffer) => Buffer.from(x).toString('base64url')
const sign = (o: object) => { const h = `${b64('{"alg":"HS256","typ":"JWT"}')}.${b64(JSON.stringify(o))}`; return `${h}.${createHmac('sha256', KEY).update(h).digest('base64url')}` }
const who = (r: IncomingMessage) => { const [h, p, s] = (r.headers.authorization ?? '').replace('Bearer ', '').split('.'); if (!s || createHmac('sha256', KEY).update(`${h}.${p}`).digest('base64url') !== s) return null; const j = JSON.parse(Buffer.from(p, 'base64url').toString()); return j.exp > Date.now() / 1e3 ? j.sub as string : null }
const person = async (id: string) => { const u = (await d.db.query<any>('select * from auth.users where id = $1', [id])).rows[0]; return u && { id, aud: 'authenticated', role: 'authenticated', email: u.email, app_metadata: { provider: 'google', providers: ['google'] }, user_metadata: u.raw_user_meta_data, created_at: '2026-01-01T00:00:00Z' } }
const session = async (uid: string) => { const exp = Math.floor(Date.now() / 1e3) + 3600, r = randomBytes(12).toString('hex'); fresh.set(r, uid); return { access_token: sign({ sub: uid, role: 'authenticated', aud: 'authenticated', exp }), token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: r, user: await person(uid) } }

createServer(async (req, res) => {
  const url = new URL(req.url!, `http://localhost:${port}`), path = url.pathname, chunks: Buffer[] = []; for await (const c of req) chunks.push(c as Buffer); const body = Buffer.concat(chunks)
  const json = () => body.length ? JSON.parse(body.toString()) : {}, send = (code: number, x?: unknown) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(x === undefined ? undefined : JSON.stringify(x)) }
  res.setHeader('access-control-allow-origin', req.headers.origin ?? '*'); res.setHeader('access-control-allow-headers', req.headers['access-control-request-headers'] ?? '*'); res.setHeader('access-control-allow-methods', '*, GET, POST, PUT, DELETE'); res.setHeader('access-control-allow-private-network', 'true')
  if (req.method === 'OPTIONS') return send(204)
  try {
    if (path === '/auth/v1/authorize') {
      const q = url.searchParams, pick = q.get('as'); if (pick) { const uid = await d.user(pick), code = randomBytes(12).toString('hex'); codes.set(code, { uid, challenge: q.get('code_challenge') ?? '' }); const to = new URL(q.get('redirect_to')!); to.searchParams.set('code', code); res.writeHead(302, { location: to.href }); return res.end() }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return res.end(`<!doctype html><meta name=viewport content="width=device-width"><title>Entrada de prueba</title><body style="font:18px system-ui;display:grid;place-content:center;gap:12px;min-height:90vh;text-align:center"><p>Entrada de prueba.<br>Aquí irá la pantalla de Google.</p>${['Biel', 'Ona', 'Pau'].map(n => { const u = new URL(url); u.searchParams.set('as', n); return `<a href="${u.search.replace(/&/g, '&amp;')}" style="padding:14px 30px;border:2px solid;border-radius:12px;color:inherit">${n}</a>` }).join('')}`)
    }
    if (path === '/auth/v1/token') {
      const j = json(); if (url.searchParams.get('grant_type') === 'refresh_token') { const uid = fresh.get(j.refresh_token); return uid && await person(uid) ? send(200, await session(uid)) : send(400, { code: 400, error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token' }) }
      const c = codes.get(j.auth_code); codes.delete(j.auth_code); return c && createHash('sha256').update(j.code_verifier ?? '').digest('base64url') === c.challenge ? send(200, await session(c.uid)) : send(400, { code: 400, error_code: 'bad_code_verifier', msg: 'bad code' })
    }
    const uid = who(req)
    if (path === '/auth/v1/user') { const p = uid && await person(uid); return p ? send(200, p) : send(403, { code: 403, error_code: 'user_not_found', msg: 'no' }) }
    if (path === '/auth/v1/logout') return send(204)
    if (path === '/functions/v1/nube') { // la misma función que en Supabase, con la sesión de aquí
      const r = await handle(new Request(url, { method: req.method, headers: req.headers as Record<string, string> }), async tk => !!who({ headers: { authorization: `Bearer ${tk}` } } as IncomingMessage))
      const h: Record<string, string> = {}; r.headers.forEach((v, k) => { h[k] = v }); res.writeHead(r.status, h); if (r.body) for await (const c of r.body as any) res.write(c); return res.end()
    }
    const fn = /^\/rest\/v1\/rpc\/(\w+)$/.exec(path); if (fn) { const r = await d.rpc(uid, fn[1], json()); return r === null && /told|cancel|open|remove|set|delete/.test(fn[1]) ? send(204) : send(200, r) }
    if (path === '/rest/v1/feedback' || path === '/rest/v1/feedback_shots') {
      const key = process.env.TOY_FEEDBACK_SERVICE_KEY
      const service = !!key && req.headers.authorization === `Bearer ${key}`
      const q = url.searchParams
      if (req.method === 'GET') {
        const shots = path.endsWith('_shots'), id = q.get(shots ? 'feedback_id' : 'id')
        const params: unknown[] = []
        const filters: string[] = []
        if (id?.startsWith('eq.') || (!shots && id?.startsWith('gt.'))) {
          params.push(id.slice(3))
          filters.push(`${shots ? 'feedback_id' : 'id'} ${id.startsWith('gt.') ? '>' : '='} $${params.length}::uuid`)
        }
        if (!shots && q.get('status') === 'eq.new') filters.push("status = 'new'")
        const where = filters.length ? ` where ${filters.join(' and ')}` : ''
        const sql = shots
          ? `select feedback_id, slot, chr(92) || 'x' || encode(jpeg, 'hex') jpeg from feedback_shots${where} order by feedback_id, slot`
          : `select id, kind, message, ctx, status, triage, created_at from feedback${where} order by id limit 100`
        const rows = service ? (await d.db.query(sql, params)).rows : await d.as(uid, run => run(sql, params))
        return send(200, rows)
      }
      if (service && path.endsWith('/feedback') && req.method === 'PATCH') {
        const id = q.get('id')?.match(/^eq\.([0-9a-f-]{36})$/i)?.[1], j = json()
        if (!id || j.status !== 'triaged' || !j.triage || typeof j.triage !== 'object' || Array.isArray(j.triage)) return send(400, { message: 'invalid triage' })
        const { rows } = await d.db.query("update feedback set status = 'triaged', triage = $2::jsonb where id = $1 and status = 'new' returning id", [id, JSON.stringify(j.triage)])
        return send(200, rows)
      }
      return send(403, { message: 'permission denied' })
    }
    // dos almacenes: «media» (copias ligeras de fotos, JPEG ≤ 800 kB) y «clips» (vídeos pequeños, MP4 ≤ 45 MB). Las reglas las pone Postgres.
    const one = /^\/storage\/v1\/object\/(?:authenticated\/)?(media|clips)\/(.+)$/.exec(path), root = /^\/storage\/v1\/object\/(media|clips)$/.exec(path)
    if (one || root) {
      const b = (one ?? root)![1], k = one ? decodeURIComponent(one[2]) : '', mime = b === 'media' ? 'image/jpeg' : 'video/mp4', max = b === 'media' ? 800000 : 45000000
      if (req.method === 'DELETE') { const l: string[] = json().prefixes ?? [k]; const gone = await d.as(uid, q => q(`delete from storage.objects where bucket_id = $2 and name = any ($1) returning name`, [l, b])); gone.forEach(x => files.delete(x.name)); return send(200, gone) }
      if (req.method === 'GET') { const ok = uid && (await d.as(uid, q => q(`select 1 from storage.objects where bucket_id = $2 and name = $1`, [k, b]))).length; if (!ok || !files.has(k)) return send(400, { statusCode: '404', error: 'not_found', message: 'Object not found' }); res.writeHead(200, { 'content-type': mime }); return res.end(files.get(k)) }
      if (body.length > max || !(body.subarray(0, 600).toString('latin1') + req.headers['content-type']).includes(mime)) return send(413, { statusCode: '413', error: 'Payload too large', message: 'no' })
      const file = /multipart/.test(req.headers['content-type'] ?? '') ? inner(body) : body
      // como Storage: la fila del archivo lleva su tamaño real en metadata
      try { await d.as(uid, q => q(`insert into storage.objects (bucket_id, name, metadata) values ($2, $1, jsonb_build_object('size', $3::bigint)) on conflict (bucket_id, name) do update set name = excluded.name, metadata = excluded.metadata`, [k, b, file.length])) } catch (e) { return send(403, { statusCode: '403', error: 'Unauthorized', message: (e as Error).message }) }
      files.set(k, file); return send(200, { Key: `${b}/${k}`, Id: 'x' })
    }
    // direcciones firmadas: quien puede leer el archivo recibe una dirección que sirve sin sesión (para <video>)
    const sg = /^\/storage\/v1\/object\/sign\/(media|clips)\/(.+)$/.exec(path)
    if (sg && req.method === 'POST') { const k = decodeURIComponent(sg[2]), ok = uid && (await d.as(uid, q => q(`select 1 from storage.objects where bucket_id = $2 and name = $1`, [k, sg[1]]))).length; if (!ok) return send(400, { statusCode: '404', error: 'not_found', message: 'Object not found' }); const tk = randomBytes(12).toString('hex'); signed.set(tk, k); return send(200, { signedURL: `/object/sign/${sg[1]}/${sg[2]}?token=${tk}` }) }
    if (sg && req.method === 'GET') { const k = signed.get(url.searchParams.get('token') ?? ''), f = k === decodeURIComponent(sg[2]) && files.get(k); if (!f) return send(400, { statusCode: '404', error: 'not_found', message: 'Object not found' }); res.writeHead(200, { 'content-type': sg[1] === 'media' ? 'image/jpeg' : 'video/mp4', 'content-length': f.length, 'access-control-allow-origin': '*' }); return res.end(f) }
    const ls = /^\/storage\/v1\/object\/list\/(media|clips)$/.exec(path)
    if (ls) { const j = json(), p = j.prefix.replace(/\/?$/, '/'), l = uid ? await d.as(uid, q => q(`select name, id from storage.objects where bucket_id = $4 and starts_with(name, $1) order by name limit $2 offset $3`, [p, j.limit ?? 100, j.offset ?? 0, ls[1]])) : []; return send(200, l.map(x => ({ name: x.name.slice(p.length), id: x.id }))) }
    send(404, { message: 'no existe' })
  } catch (e: any) { send(e.code === '28000' ? 401 : e.code === '42501' ? 403 : 400, { code: e.code, message: e.message, details: null, hint: null }) }
}).listen(port, () => console.log(`Supabase de juguete en http://localhost:${port}`))

/** El archivo dentro de un multipart: la parte que trae `filename` o tipo de archivo, sin cabeceras ni el separador final. */
function inner(b: Buffer) {
  const sep = b.subarray(0, b.indexOf('\r\n')); if (!sep.length) return b
  for (let at = 0; (at = b.indexOf(sep, at)) >= 0;) {
    const head = b.indexOf('\r\n\r\n', at), next = b.indexOf(sep, head); if (head < 0 || next < 0) break
    if (/filename=|content-type: (image|video)\//i.test(b.subarray(at, head).toString('latin1'))) return b.subarray(head + 4, next - 2)
    at = next
  }
  return b
}
