import { diveRow } from '../src/lib/sync'
import { beforeAll, describe, expect, it } from 'vitest'
import { database } from './backend/db'

type DB = Awaited<ReturnType<typeof database>>
let d: DB, ona: string, biel: string, pau: string
const T = (n: number) => new Date(Date.UTC(2026, 0, 1, 0, 0, n)).toISOString()
const dive = (id: string, o: object = {}) => ({ id, date: '2026-08-02T10:05', name: 'Dolfi Nord', siteId: 'x1', lat: 42.05, lon: 3.22, maxDepth: 24.5, duration: 48, temp: 17, buddy: 'Secret', notes: 'Privat', source: 'fit', profile: [[0, 0], [60, 10.5]], species: ['Mola mola', 'Muraena helena'], edited: T(1), ...o })
const push = (u: string, c: object, since = 0) => d.rpc(u, 'sync', { changes: c, since })
const fails = (p: Promise<unknown>, m: RegExp) => expect(p).rejects.toThrow(m)

beforeAll(async () => {
  d = await database(); [ona, biel, pau] = await Promise.all(['Ona', 'Biel', 'Pau'].map(n => d.user(n)))
  await fails(push(ona, {}), /no-profile/)
  for (const [u, name] of [[ona, 'Ona'], [biel, 'Biel'], [pau, 'Pau']]) expect(await d.rpc(u, 'profile_save', { name })).toMatchObject({ name, color: expect.stringMatching(/^#[0-9a-f]{6}$/), guided: false })
}, 60000)

describe('sincronizar', () => {
  it('lo que sube vuelve igual en otro dispositivo', async () => {
    await push(biel, { dives: [dive('a', { extra: { weight: 6.5 } })], sites: [{ id: 'u1', name: 'La meva cala', lat: 41.9, lon: 3.2, edited: T(1) }], media: [{ id: 'm1', kind: 'photo', name: 'x.jpg', size: 10, diveId: 'a', taken: '2026-08-02T10:31:00', edited: T(1) }] })
    const r = await push(biel, {}); expect(r.dives).toHaveLength(1)
    const { edited, ...got } = r.dives[0], { edited: _, ...sent } = dive('a', { extra: { weight: 6.5 } }); expect(got).toEqual(sent); expect(Date.parse(edited)).toBe(Date.parse(T(1)))
    expect(r.sites[0]).toMatchObject({ id: 'u1', name: 'La meva cala' }); expect(r.media[0]).toMatchObject({ taken: '2026-08-02T10:31:00', diveId: 'a', small: false })
  })
  it('guarda el enlace de la nube y los segundos de cada animal; un enlace ajeno no entra', async () => {
    const link = { from: 'gopro', share: 'https://gopro.com/v/1a2b3c4d-0000-4000-8000-00000000abcd', item: 'f00dcafe0001', pic: 'https://images-01.gopro.com/resize/1280w/x', dur: 61 }
    const lia = await d.user('Lia'); await d.rpc(lia, 'profile_save', { name: 'Lia' })
    await push(lia, { media: [{ id: 'l1', kind: 'video', name: 'GoPro', size: 0, taken: '2026-01-09T13:44:13', link, marks: [[12.5, 'Mola mola'], [40, 'Octopus vulgaris']], seen: ['Mola mola', 'Octopus vulgaris'], edited: T(1) }] })
    expect((await push(lia, {})).media[0]).toMatchObject({ link, marks: [[12.5, 'Mola mola'], [40, 'Octopus vulgaris']] })
    await fails(push(lia, { media: [{ id: 'l2', kind: 'photo', link: { ...link, share: 'https://evil.com/v/x' }, edited: T(2) }] }), /check/)
  })
  it('solo manda lo nuevo', async () => {
    const { rev } = await push(biel, {}); expect((await push(biel, {}, rev)).dives).toHaveLength(0)
    await push(biel, { dives: [dive('b', { date: '2026-08-03', species: [] })] }); const r = await push(biel, {}, rev); expect(r.dives.map((x: any) => x.id)).toEqual(['b']); expect(r.dives[0].date).toBe('2026-08-03')
  })
  it('gana la edición más reciente, llegue cuando llegue', async () => {
    await push(biel, { dives: [dive('a', { notes: 'nueva', species: ['Octopus vulgaris'], edited: T(9) })] }); await push(biel, { dives: [dive('a', { notes: 'vieja', edited: T(5) })] })
    const a = (await push(biel, {})).dives.find((x: any) => x.id === 'a'); expect(a.notes).toBe('nueva'); expect(a.species).toEqual(['Octopus vulgaris'])
  })
  it('sincroniza el borrado del lastre y no lo recupera', async () => {
    expect(diveRow(dive('row', { extra: {} }) as never)?.extra).toEqual({})
    await push(biel, { dives: [dive('clear-ballast', { extra: { weight: 6.5 } })] })
    const cleared = await push(biel, { dives: [dive('clear-ballast', { extra: {}, edited: T(11) })] })
    expect(cleared.dives.find((x: any) => x.id === 'clear-ballast')?.extra).toBeUndefined()
    expect((await push(biel, {})).dives.find((x: any) => x.id === 'clear-ballast')?.extra).toBeUndefined()
    await push(biel, { dives: [{ id: 'clear-ballast', gone: true, edited: T(12) }] })
  })
  it('conserva el lastre si una app antigua guarda la misma inmersión sin extra', async () => {
    await push(biel, { dives: [dive('a', { extra: { weight: 6.5 }, edited: T(10) })] })
    await push(biel, { dives: [dive('a', { notes: 'edición antigua', edited: T(11) })] })
    expect((await push(biel, {})).dives.find((x: any) => x.id === 'a')).toMatchObject({ extra: { weight: 6.5 }, notes: 'edición antigua' })
    await fails(push(biel, { dives: [dive('large-extra', { extra: { note: 'x'.repeat(3000) } })] }), /dives_extra_check/)
  })
  it('lo borrado no deja rastro, solo el aviso', async () => {
    await push(biel, { dives: [dive('c')] }); await push(biel, { dives: [{ id: 'c', gone: true, edited: T(20) }] })
    expect((await push(biel, {})).dives.find((x: any) => x.id === 'c')).toEqual({ id: 'c', gone: true, edited: expect.any(String) })
    const [row] = (await d.db.query<any>(`select name, notes, day, profile, (select count(*)::int from dive_species where dive_id = 'c') n from dives where id = 'c'`)).rows; expect(row).toEqual({ name: '', notes: null, day: null, profile: null, n: 0 })
  })
  it('la copia ligera no se pierde si otro dispositivo edita la ficha', async () => {
    await push(biel, { media: [{ id: 'm1', small: true, edited: T(2) }] }); await push(biel, { media: [{ id: 'm1', small: false, siteId: 'x1', edited: T(3) }] }); expect((await push(biel, {})).media[0]).toMatchObject({ small: true, siteId: 'x1' })
    await push(biel, { media: [{ id: 'm1', seen: ['Mola mola'], edited: T(4) }] }); await push(biel, { media: [{ id: 'm1', small: false, edited: T(5) }] }); expect((await push(biel, {})).media[0].seen).toEqual(['Mola mola']); await push(biel, { media: [{ id: 'm1', seen: [], edited: T(6) }] }); expect((await push(biel, {})).media[0].seen).toEqual([])
  })
  it('rechaza datos imposibles y fechas del futuro no ganan para siempre', async () => {
    await fails(push(biel, { dives: [dive('z', { maxDepth: 9000 })] }), /max_depth/); await fails(push(biel, { dives: [dive('z', { date: 'hoy' })] }), /date/)
    await push(biel, { sites: [{ id: 'u9', name: 'x', lat: 1, lon: 1, edited: '2099-01-01T00:00:00Z' }] }); expect(Date.parse((await push(biel, {})).sites.find((x: any) => x.id === 'u9').edited)).toBeLessThan(Date.now() + 6e5)
  })
})

describe('cada uno lo suyo', () => {
  it('sin cuenta no se entra', async () => { await fails(d.rpc(null, 'sync', { changes: {}, since: 0 }), /permission denied/); await fails(d.as(null, q => q('select * from dives')), /permission denied/) })
  it('nadie lee ni toca filas ajenas, ni preguntando directamente a las tablas', async () => {
    for (const t of ['dives', 'dive_species', 'media', 'sites']) expect(await d.as(pau, q => q(`select * from ${t}`))).toHaveLength(0)
    expect(await d.as(pau, q => q('select name from profiles'))).toEqual([{ name: 'Pau' }])
    await fails(d.as(pau, q => q(`insert into dives (owner, id, day, edited_at) values ($1, 'hack', '2026-01-01', now())`, [biel])), /row-level security/)
    expect(await d.as(pau, q => q(`update dives set name = 'hack' returning id`))).toHaveLength(0)
    await fails(d.as(pau, q => q(`insert into friends (owner, friend) values ($1, $2)`, [pau, biel])), /permission denied/); await fails(d.as(pau, q => q(`select public.befriend($1, $2)`, [pau, biel])), /permission denied/)
    await fails(d.as(pau, q => q(`select public.dive_shared(d) from dives d`)), /permission denied/)
  })
  it('las fotos, solo en la carpeta propia', async () => {
    expect(await d.rpc(biel, 'space_take', { bucket: 'media', name: `${biel}/m1.jpg`, bytes: 200000 })).toBe(true)
    await d.as(biel, q => q(`insert into storage.objects (bucket_id, name) values ('media', $1)`, [`${biel}/m1.jpg`]))
    await fails(d.as(pau, q => q(`insert into storage.objects (bucket_id, name) values ('media', $1)`, [`${biel}/x.jpg`])), /row-level security/); expect(await d.as(pau, q => q('select * from storage.objects'))).toHaveLength(0)
  })
})

describe('comentarios', () => {
  const message = '<b>El mapa no carga</b>'
  // Marcadores de JPEG para comprobar los límites de la RPC. El navegador envía JPEG completos.
  const jpeg = Buffer.from('ffd8ffe0ffd9', 'hex').toString('base64')
  const args = { kind: 'bug', message, ctx: { screen: 'site', lang: 'es', width: 390, browser: 'chrome', notes: 'diario', height: '844', version: 'texto' }, shots: [jpeg, jpeg] }

  it('guarda dos capturas y el texto literal, protege la lectura y borra todo con la cuenta', async () => {
    const user = await d.user('Prueba comentarios'), id = await d.rpc(user, 'feedback_send', args)
    const read = (uid: string | null, table: string) => d.as(uid, q => q(`select * from ${table}`))
    expect(await read(user, 'feedback')).toMatchObject([{ id, user_id: user, message, status: 'new', triage: null, ctx: { screen: 'site', lang: 'es', browser: 'chrome', width: 390 } }])
    expect((await read(user, 'feedback'))[0].ctx).toEqual({ screen: 'site', lang: 'es', browser: 'chrome', width: 390 })
    expect(await read(user, 'feedback_shots')).toMatchObject([{ feedback_id: id, slot: 1 }, { feedback_id: id, slot: 2 }])
    expect(await read(ona, 'feedback')).toEqual([])
    expect(await read(ona, 'feedback_shots')).toEqual([])
    await fails(read(null, 'feedback'), /permission denied/)
    await fails(d.rpc(null, 'feedback_send', args), /permission denied/)
    await fails(d.as(user, q => q("update feedback set status = 'triaged'")), /permission denied/)
    await fails(d.as(user, q => q("insert into feedback (user_id, kind, message) values ($1, 'bug', $2)", [user, message])), /permission denied/)
    await d.rpc(user, 'account_delete')
    expect((await d.db.query('select 1 from feedback where id = $1', [id])).rows).toEqual([])
    expect((await d.db.query('select 1 from feedback_shots where feedback_id = $1', [id])).rows).toEqual([])
  })

  it('valida tamaños sin dejar filas parciales y solo acepta cinco envíos por hora', async () => {
    const user = await d.user('Prueba tasa comentarios'), send = (o = {}) => d.rpc(user, 'feedback_send', { ...args, ctx: null, shots: [], ...o })
    await fails(send({ message: '       corto       ' }), /feedback-invalid/)
    await fails(send({ message: 'x'.repeat(2001) }), /feedback-invalid/)
    await fails(send({ ctx: { junk: 'x'.repeat(2048) } }), /feedback-invalid/)
    await fails(send({ shots: [jpeg, jpeg, jpeg, jpeg] }), /feedback-shots/)
    await fails(send({ shots: [jpeg, 'eA=='] }), /feedback-shots/)
    await fails(send({ shots: [Buffer.alloc(400001).toString('base64')] }), /feedback-shots/)
    expect(await d.as(user, q => q('select id from feedback'))).toEqual([])
    const results = await Promise.allSettled(Array.from({ length: 6 }, () => send()))
    expect(results.filter(x => x.status === 'fulfilled')).toHaveLength(5)
    expect(results.find(x => x.status === 'rejected')).toMatchObject({ reason: { code: 'P0429', message: 'feedback-rate' } })
    expect(await d.as(user, q => q('select ctx from feedback'))).toEqual(Array(5).fill({ ctx: null }))
    await d.db.query("update feedback set created_at = now() - interval '61 minutes' where user_id = $1", [user])
    expect(await send()).toEqual(expect.any(String))
    await d.rpc(user, 'account_delete')
  })
})

describe('espacio en la nube', () => {
  const put = (u: string, b: 'media' | 'clips', name: string) => d.as(u, q => q(`insert into storage.objects (bucket_id, name) values ($1, $2)`, [b, name]))
  it('sin apartar sitio no se sube nada', async () => {
    const u = await d.user('Nil'); await fails(put(u, 'media', `${u}/a.jpg`), /row-level security/); await fails(put(u, 'clips', `${u}/a.mp4`), /row-level security/)
    await fails(d.rpc(u, 'space_take', { bucket: 'clips', name: `${u}/a.jpg`, bytes: 10 }), /bad-name/); await fails(d.rpc(u, 'space_take', { bucket: 'media', name: `${biel}/a.jpg`, bytes: 10 }), /bad-name/)
    await fails(d.rpc(u, 'space_take', { bucket: 'media', name: `${u}/a.jpg`, bytes: 900000 }), /bad-size/); await fails(d.rpc(null, 'space_take', { bucket: 'media', name: 'x/a.jpg', bytes: 10 }), /permission denied/)
  })
  it('150 MB por persona; los vídeos dejan 25 MB para las fotos', async () => {
    const u = await d.user('Rita'), take = (b: 'media' | 'clips', n: string, bytes: number) => d.rpc(u, 'space_take', { bucket: b, name: `${u}/${n}`, bytes })
    for (let i = 0; i < 2; i++) { expect(await take('clips', `v${i}.mp4`, 45000000)).toBe(true); await put(u, 'clips', `${u}/v${i}.mp4`) }
    expect(await take('clips', 'v2.mp4', 35000000)).toBe(true); await put(u, 'clips', `${u}/v2.mp4`)
    expect(await d.rpc(u, 'space', {})).toEqual({ used: 125000000, quota: 150000000, clips: 125000000 })
    // un vídeo más ya no cabe, pero las fotos sí, hasta el tope
    expect(await take('clips', 'v3.mp4', 1000000)).toBe(false); await fails(put(u, 'clips', `${u}/v3.mp4`), /row-level security/)
    for (let i = 0; i < 31; i++) { expect(await take('media', `p${i}.jpg`, 800000)).toBe(true); await put(u, 'media', `${u}/p${i}.jpg`) }
    expect(await take('media', 'p99.jpg', 800000)).toBe(false)
    // volver a subir la misma foto solo cuenta la diferencia
    expect(await take('media', 'p0.jpg', 700000)).toBe(true)
    // lo borrado deja de contar
    await d.db.query(`update public.stored set at = now() - interval '1 hour' where name = $1`, [`${u}/v0.mp4`]) // subido hace rato
    await d.as(u, q => q(`delete from storage.objects where bucket_id = 'clips' and name = $1`, [`${u}/v0.mp4`])); expect(await take('media', 'p99.jpg', 800000)).toBe(true)
    // lo apartado y aún no subido cuenta: varias subidas a la vez no se pasan del tope
    expect(await take('clips', 'w0.mp4', 15000000)).toBe(true); expect(await take('clips', 'w1.mp4', 15000000)).toBe(false)
    expect(((await d.rpc(u, 'space', {})) as { used: number }).used).toBeLessThan(150000000)
  })
  it('nadie ve lo apartado por otros', async () => { await fails(d.as(pau, q => q('select * from public.stored')), /permission denied/) })
})

describe('amigos', () => {
  it('un enlace une a los dos y solo enseña lo acordado', async () => {
    const code = await d.rpc(biel, 'invite_mine'); expect(await d.rpc(biel, 'invite_mine')).toBe(code)
    expect(await d.rpc(null, 'invite_peek', { code })).toMatchObject({ name: 'Biel', dives: 2, self: false, friend: false }); expect(await d.rpc(biel, 'invite_peek', { code })).toMatchObject({ self: true })
    expect(await d.rpc(ona, 'invite_accept', { code })).toBe(biel); await d.rpc(ona, 'invite_accept', { code })
    const [f] = await d.rpc(ona, 'friends_pull', { known: {} }); expect(f).toMatchObject({ id: biel, name: 'Biel', shown: true }); expect(f.dives).toHaveLength(2)
    expect(Object.keys(f.dives[0]).sort()).toEqual(['date', 'duration', 'id', 'lat', 'lon', 'maxDepth', 'name', 'siteId', 'source', 'species']); expect(f.dives[0].date).toBe('2026-08-02'); expect(JSON.stringify(f)).not.toMatch(/Secret|nueva|Privat|extra|weight/)
    expect((await d.rpc(biel, 'friends_pull', { known: {} })).map((x: any) => x.name)).toEqual(['Ona'])
  })
  it('no vuelve a mandar un diario que no ha cambiado', async () => {
    const [f] = await d.rpc(ona, 'friends_pull', { known: {} }); expect((await d.rpc(ona, 'friends_pull', { known: { [biel]: f.rev } }))[0].dives).toBeUndefined()
    await push(biel, { dives: [dive('n', { siteId: 'u1', name: '', lat: undefined, lon: undefined })] }); const g = (await d.rpc(ona, 'friends_pull', { known: { [biel]: f.rev } }))[0]; expect(g.dives).toHaveLength(3)
    const own = g.dives.find((x: any) => x.id.endsWith(':n')); expect(own).toMatchObject({ name: 'La meva cala', lat: 41.9 }); expect(own.siteId).toBeUndefined()
  })
  it('esconderlo del globo es cosa de cada uno y quitar, de los dos', async () => {
    await d.rpc(ona, 'friend_set', { friend: biel, shown: false }); expect((await d.rpc(ona, 'friends_pull'))[0]).toMatchObject({ shown: false }); expect((await d.rpc(biel, 'friends_pull'))[0].shown).toBe(true)
    await d.rpc(ona, 'friend_remove', { friend: biel }); expect(await d.rpc(biel, 'friends_pull')).toEqual([]); expect(await d.rpc(ona, 'friends_pull')).toEqual([])
  })
  it('un enlace renovado deja el viejo sin valor', async () => {
    const old = await d.rpc(biel, 'invite_mine'), now = await d.rpc(biel, 'invite_mine', { renew: true }); expect(now).not.toBe(old); await fails(d.rpc(pau, 'invite_accept', { code: old }), /gone/); expect(await d.rpc(null, 'invite_peek', { code: old })).toBeNull()
  })
})

describe('regalos', () => {
  const make = (o: object = {}) => d.rpc(biel, 'gift_make', { to_name: 'Ona', from_name: 'En Biel', letter: 'Per moltes immersions', dives: ['a', 'n'], ...o })
  it('antes de la fecha no se ve la carta ni se puede abrir', async () => {
    const { code } = await make({ opens_at: new Date(Date.now() + 864e5).toISOString() }), p = await d.rpc(null, 'gift_peek', { code }); expect(p).toMatchObject({ to: 'Ona', from: 'En Biel', locked: true }); expect(p.letter).toBeUndefined(); expect(p.dives).toBeUndefined()
    await fails(d.rpc(ona, 'gift_claim', { code }), /locked/); await d.rpc(null, 'gift_open', { code }); expect((await d.rpc(biel, 'gifts_mine'))[0].openedAt).toBeUndefined()
  })
  it('se abre, se queda y los deja conectados', async () => {
    const { code, id } = await make(); expect(await d.rpc(null, 'gift_peek', { code })).toMatchObject({ locked: false, letter: 'Per moltes immersions', taken: false, dives: [{ name: 'Dolfi Nord' }, { name: 'La meva cala' }] })
    await d.rpc(biel, 'gift_open', { code }); expect((await d.rpc(biel, 'gifts_mine')).find((g: any) => g.id === id).openedAt).toBeUndefined()
    await d.rpc(null, 'gift_open', { code }); await fails(d.rpc(biel, 'gift_claim', { code }), /own/)
    const r = await d.rpc(ona, 'gift_claim', { code }); expect(r).toMatchObject({ giver: biel, from: 'En Biel' }); expect(r.dives).toHaveLength(2)
    const mine = (await push(ona, {})).dives; expect(mine).toHaveLength(2); expect(mine[0]).toMatchObject({ name: 'Dolfi Nord', date: '2026-08-02T10:05', buddy: 'En Biel', species: [] }); expect(mine[0].notes).toBeUndefined()
    expect((await d.rpc(ona, 'friends_pull')).map((x: any) => x.name)).toEqual(['Biel']); expect((await d.rpc(ona, 'gift_claim', { code })).dives).toHaveLength(2); expect((await push(ona, {})).dives).toHaveLength(2)
    await fails(d.rpc(pau, 'gift_claim', { code }), /taken/); const g = (await d.rpc(biel, 'gifts_mine')).find((x: any) => x.id === id); expect(g).toMatchObject({ claimedBy: ona, told: false }); await d.rpc(pau, 'gift_told', { id }); await d.rpc(biel, 'gift_told', { id })
    expect((await d.rpc(biel, 'gifts_mine')).find((x: any) => x.id === id).told).toBe(true); await d.rpc(biel, 'gift_cancel', { id }); expect((await d.rpc(biel, 'gifts_mine')).some((x: any) => x.id === id)).toBe(true)
  })
  it('los animales regalados que quien regala tiene en una foto llegan verificados, y nada más', async () => {
    const to = await d.user('Rita'); await d.rpc(to, 'profile_save', { name: 'Rita' })
    await push(biel, { dives: [dive('gv', { species: ['Mola mola', 'Muraena helena'], edited: T(60) })], media: [{ id: 'bv', kind: 'photo', name: 'x.jpg', size: 1, seen: ['Mola mola', 'Octopus vulgaris'], edited: T(60) }] })
    const { code, id } = await make({ dives: ['gv'] }), mark = 'g' + id.replace(/-/g, '') + '-'; expect(await d.rpc(to, 'gifted_proof')).toEqual({})
    await d.rpc(to, 'gift_claim', { code }); expect(await d.rpc(to, 'gifted_proof')).toEqual({ [mark]: ['Mola mola'] })
    expect(await d.rpc(pau, 'gifted_proof')).toEqual({}); await fails(d.rpc(null, 'gifted_proof'), /permission denied|signed-out/)
  })
  it('un regalo sin abrir se puede anular, y solo quien lo hizo', async () => {
    const { code, id } = await make(); await d.rpc(pau, 'gift_cancel', { id }); expect(await d.rpc(null, 'gift_peek', { code })).not.toBeNull(); await d.rpc(biel, 'gift_cancel', { id }); expect(await d.rpc(null, 'gift_peek', { code })).toBeNull(); await fails(d.rpc(pau, 'gift_claim', { code }), /gone/)
  })
  it('no se regalan inmersiones de otro', async () => { const { code } = await d.rpc(pau, 'gift_make', { to_name: 'X', from_name: 'Pau', dives: ['a'] }); expect((await d.rpc(null, 'gift_peek', { code })).dives).toEqual([]) })
})

describe('combate', () => {
  let mar: string, joan: string, id: string; const site = { id: 'on1', name: 'Dolfi Nord', lat: 42.05, lon: 3.22, cc: 'ES' }, fauna = [['Mola mola', 2], ['Chromis chromis', 900]], A = [{ sci: 'Mola mola', photo: true }], B = [{ sci: 'Chromis chromis' }]
  beforeAll(async () => { [mar, joan] = await Promise.all(['Mar', 'Joan'].map(n => d.user(n))); for (const [u, name] of [[mar, 'Mar'], [joan, 'Joan']]) await d.rpc(u, 'profile_save', { name }) })
  it('solo se reta a un amigo', async () => {
    await fails(d.rpc(mar, 'duel_make', { rival: joan, site, fauna, team: A }), /not-friend/)
    await d.rpc(joan, 'invite_accept', { code: await d.rpc(mar, 'invite_mine') })
  })
  it('nadie ve el equipo del otro hasta que los dos han elegido', async () => {
    const x = await d.rpc(mar, 'duel_make', { rival: joan, site, fauna, team: A }); id = x.id; expect(x).toMatchObject({ mine: true, a: A, b: null, rival: { name: 'Joan' }, done: null })
    const [y] = await d.rpc(joan, 'duels_mine'); expect(y).toMatchObject({ id, mine: false, a: null, b: null, site, fauna }); expect(JSON.stringify(y)).not.toMatch(/Mola mola", "photo|photo/)
    await fails(d.rpc(mar, 'duel_pick', { id, team: B }), /gone/)
    const z = await d.rpc(joan, 'duel_pick', { id, team: B }); expect(z).toMatchObject({ a: A, b: B, done: expect.any(String) }); expect((await d.rpc(mar, 'duels_mine'))[0]).toMatchObject({ a: A, b: B })
    await fails(d.rpc(joan, 'duel_pick', { id, team: A }), /gone/); await d.rpc(joan, 'duel_drop', { id }); expect(await d.rpc(mar, 'duels_mine')).toHaveLength(1)
  })
  it('un reto sin jugar se puede rechazar; equipos imposibles no entran', async () => {
    const x = await d.rpc(mar, 'duel_make', { rival: joan, site, fauna, team: A }); await d.rpc(joan, 'duel_drop', { id: x.id }); expect(await d.rpc(mar, 'duels_mine')).toHaveLength(1)
    await fails(d.rpc(mar, 'duel_make', { rival: joan, site, fauna, team: Array(6).fill(A[0]) }), /check/); await fails(d.rpc(mar, 'duel_make', { rival: joan, site, fauna: [], team: A }), /check/)
    await fails(d.as(joan, q => q('select * from public.duels')), /permission denied/)
  })
})

it('borrar la cuenta lo borra todo y a los demás no les falta nada suyo', async () => {
  await d.rpc(biel, 'account_delete'); for (const t of ['dives', 'sites', 'media', 'dive_species', 'invites', 'friends']) expect((await d.db.query<any>(`select count(*)::int n from ${t} where owner = $1`, [biel])).rows[0].n).toBe(0)
  expect((await push(ona, {})).dives).toHaveLength(2); expect(await d.rpc(ona, 'friends_pull')).toEqual([]); await fails(push(biel, {}), /no-profile/)
})

describe('solicitudes de amistad', () => {
  let mar: string, mart: string, jor: string, ali: string
  const find = (u: string, q: string) => d.rpc(u, 'people_find', { q }) as Promise<any[]>
  beforeAll(async () => {
    [mar, mart, jor, ali] = await Promise.all(['Marina', 'Martí', 'Jordi', 'Alícia'].map(n => d.user(n)))
    for (const [u, name] of [[mar, 'Marina Puig'], [mart, 'Martí'], [jor, 'Jordi'], [ali, 'Alícia']]) await d.rpc(u, 'profile_save', { name })
  })
  it('se busca por el nombre, sin acentos ni mayúsculas, y nunca sale uno mismo', async () => {
    await fails(d.rpc(null, 'people_find', { q: 'mar' }), /permission denied/)
    expect(await find(jor, 'ma')).toEqual([])
    expect((await find(jor, 'MARTI')).map(x => x.name)).toEqual(['Martí'])
    const m = (await find(mar, 'mar')).map(x => x.name); expect(m).toContain('Martí'); expect(m).not.toContain('Marina Puig')
    const [x] = await find(jor, 'alicia'); expect(x).toMatchObject({ id: ali, name: 'Alícia', color: expect.stringMatching(/^#/), dives: 0, common: 0, state: null }); expect(JSON.stringify(x)).not.toMatch(/example\.com/)
    expect(await find(jor, '%')).toEqual([]); expect(await find(jor, '___')).toEqual([])
  })
  it('quien no quiere salir solo se encuentra con su correo exacto', async () => {
    expect(await d.rpc(ali, 'profile_findable', { findable: false })).toMatchObject({ findable: false })
    expect(await find(jor, 'alicia')).toEqual([]); expect((await find(jor, 'Alícia@example.com')).map(x => x.id)).toEqual([ali])
    await d.rpc(ali, 'profile_findable', { findable: true }); expect((await d.rpc(ali, 'profile_mine')).findable).toBe(true)
  })
  it('no se pueden probar correos sin fin: 120 búsquedas por hora y basta', async () => {
    const used = (await d.db.query<any>('select count(*)::int n from finds where who = $1', [mart])).rows[0].n
    for (let i = used; i < 120; i++) await find(mart, `nadie${i}@example.com`)
    await fails(find(mart, 'jordi'), /too-many/)
    expect(await find(mart, 'jo')).toEqual([]) // lo que no es búsqueda no gasta ni se corta
    await d.db.query(`update finds set at = at - interval '61 minutes' where who = $1`, [mart])
    expect((await find(mart, 'jordi')).map(x => x.name)).toEqual(['Jordi'])
  })
  it('pedir no hace amigos: hasta que el otro acepta no se ve nada', async () => {
    expect(await d.rpc(jor, 'friend_ask', { who: mar })).toBe('sent'); expect(await d.rpc(jor, 'friend_ask', { who: mar })).toBe('sent')
    expect(await d.rpc(jor, 'friends_pull')).toEqual([]); expect(await d.rpc(mar, 'friends_pull')).toEqual([])
    await fails(d.rpc(jor, 'duel_make', { rival: mar, site: { id: 'x' }, fauna: [['Mola mola', 1]], team: [] }), /./)
    expect((await find(jor, 'marina'))[0].state).toBe('sent'); expect((await find(mar, 'jordi'))[0].state).toBe('got')
    const a = await d.rpc(mar, 'asks_mine'); expect(a.got.map((x: any) => x.name)).toEqual(['Jordi']); expect(a.sent).toEqual([])
    expect((await d.rpc(jor, 'asks_mine')).sent.map((x: any) => x.id)).toEqual([mar])
  })
  it('al aceptar son amigos los dos y la solicitud desaparece', async () => {
    await d.rpc(mar, 'friend_answer', { who: jor, yes: true })
    expect((await d.rpc(jor, 'friends_pull')).map((x: any) => x.name)).toEqual(['Marina Puig']); expect((await d.rpc(mar, 'friends_pull')).map((x: any) => x.name)).toEqual(['Jordi'])
    expect(await d.rpc(mar, 'asks_mine')).toEqual({ got: [], sent: [] }); expect((await find(jor, 'marina'))[0].state).toBe('friend')
    expect(await d.rpc(jor, 'friend_ask', { who: mar })).toBe('friend'); await fails(d.rpc(mar, 'friend_answer', { who: jor, yes: true }), /gone/)
    expect((await find(mart, 'jordi'))[0].common).toBe(0); await d.rpc(mart, 'friend_ask', { who: mar }); await d.rpc(mar, 'friend_answer', { who: mart, yes: true }); expect((await find(mart, 'jordi'))[0].common).toBe(1)
  })
  it('«ahora no» es silencioso; anular la borra; si los dos piden, son amigos', async () => {
    await d.rpc(ali, 'friend_ask', { who: jor }); await d.rpc(jor, 'friend_answer', { who: ali, yes: false })
    expect((await d.rpc(jor, 'asks_mine')).got).toEqual([]); expect((await d.rpc(ali, 'asks_mine')).sent.map((x: any) => x.id)).toEqual([jor]); expect((await find(jor, 'alicia'))[0].state).toBe('got')
    await d.rpc(ali, 'friend_unask', { who: jor }); expect((await d.rpc(ali, 'asks_mine')).sent).toEqual([]); expect((await find(jor, 'alicia'))[0].state).toBeNull()
    await d.rpc(ali, 'friend_ask', { who: mart }); expect(await d.rpc(mart, 'friend_ask', { who: ali })).toBe('friend'); expect((await d.rpc(ali, 'friends_pull')).map((x: any) => x.name)).toEqual(['Martí'])
  })
  it('nadie toca solicitudes ajenas ni se pide a sí mismo; hay un tope diario', async () => {
    await d.rpc(jor, 'friend_ask', { who: ali }); await d.rpc(mart, 'friend_unask', { who: ali }); await fails(d.rpc(mart, 'friend_answer', { who: jor, yes: true }), /gone/)
    expect((await d.rpc(ali, 'asks_mine')).got.map((x: any) => x.id)).toEqual([jor]); await fails(d.as(jor, q => q('select * from public.asks')), /permission denied/)
    await fails(d.rpc(jor, 'friend_ask', { who: jor }), /gone/); await fails(d.rpc(jor, 'friend_ask', { who: '00000000-0000-4000-8000-000000000000' }), /gone/)
    const many = await Promise.all(Array.from({ length: 30 }, (_, i) => d.user(`Spam${i}`))); for (const [i, u] of many.entries()) await d.rpc(u, 'profile_save', { name: `Spam ${i}` })
    let n = 0; for (const u of many) { try { await d.rpc(jor, 'friend_ask', { who: u }); n++ } catch (e) { expect(String(e)).toMatch(/too-many/) } } expect(n).toBeLessThan(30)
  })
})

describe('puntos y clasificaciones', () => {
  let mar: string, joan: string, rita: string
  const meta = (id: string, cc: string, region: string) => d.db.query('insert into public.site_meta values ($1, $2, $3) on conflict do nothing', [id, cc, region])
  const hand = { source: 'manual', profile: undefined }, empty = { ...hand, maxDepth: undefined, duration: undefined }
  beforeAll(async () => {
    [mar, joan, rita] = await Promise.all(['Mar', 'Joan', 'Rita'].map(n => d.user(n)))
    for (const [u, name] of [[mar, 'Mar'], [joan, 'Joan'], [rita, 'Rita']]) await d.rpc(u, 'profile_save', { name })
    await meta('pm1', 'ES', 'Catalonia'); await meta('pm2', 'EG', 'Red Sea'); await meta('pm3', 'MV', 'Kaafu Atoll'); await meta('pm4', 'ES', 'Canary Islands')
    // cuatro a mano el mismo día en las Medes (con profundidad y tiempo), una del ordenador en Egipto, una vacía en Maldivas y una del año pasado
    await push(mar, { dives: [
      ...[1, 2, 3, 4].map(i => dive(`m${i}`, { ...hand, siteId: 'pm1', species: i === 1 ? ['Muraena helena', 'Coris julis'] : [] })),
      dive('e1', { siteId: 'pm2', date: '2026-09-10T09:00', lat: 27.9, lon: 34.3 }), dive('v1', { ...empty, siteId: 'pm3', date: '2026-10-01' }),
      dive('old', { siteId: 'pm4', date: '2025-05-01T10:00' })] })
    await d.db.query('select public.befriend($1, $2)', [joan, mar])
  }, 60000)

  it('cuenta inmersiones (3 al día), regiones, países y misiones; en la mundial, solo lo verificado', async () => {
    await d.rpc(mar, 'missions_sync', { list: [{ key: 'pm1@2026-08-02', siteId: 'pm1', day: '2026-08-02', species: ['Muraena helena', 'coris julis '] }, { key: 'e1', siteId: 'pm2', day: '2026-09-10', species: ['Mola mola', 'Manta birostris'] }] })
    const s = await d.rpc(mar, 'score_mine', { season: 2026 })
    // 3 (tope del día) + 1 + 1 inmersiones, 3 regiones, 3 países y la misión de las Medes: 5 + 9 + 30 + 10
    expect(s.all).toMatchObject({ points: 54, dives: 6, scored: 5, zones: 3, countries: 3, missions: 1, unverified: 5, home: 'ES' })
    // verificada, solo la del ordenador: 1 + 3 + 10, y la misión de las Medes no cuenta (inmersión apuntada a mano)
    expect(s.verified).toMatchObject({ points: 14, dives: 1, zones: 1, countries: 1, missions: 0, home: 'EG' }); expect(s.ranking).toBe(false)
    expect((await d.rpc(mar, 'score_mine', {})).all).toMatchObject({ dives: 7, countries: 3, zones: 4 }) // de siempre: también la del año pasado
  })

  it('una foto de ese día verifica la inmersión; una a 10 km, no', async () => {
    await push(mar, { media: [{ id: 'far', kind: 'photo', name: 'a.jpg', size: 1, diveId: 'm1', taken: '2026-08-02T10:30:00', lat: 42.14, lon: 3.22, edited: T(2) }] })
    expect((await d.rpc(mar, 'score_mine', { season: 2026 })).verified).toMatchObject({ dives: 1, missions: 0 })
    await push(mar, { media: [{ id: 'near', kind: 'photo', name: 'b.jpg', size: 1, diveId: 'm1', taken: '2026-08-02T10:31:00', lat: 42.051, lon: 3.221, edited: T(3) }] })
    expect((await d.rpc(mar, 'score_mine', { season: 2026 })).verified).toMatchObject({ points: 2 + 6 + 20 + 10, dives: 2, zones: 2, countries: 2, missions: 1 })
  })

  it('las misiones se guardan una vez y no cambian', async () => {
    const l = await d.rpc(mar, 'missions_sync', { list: [{ key: 'e1', siteId: 'pm2', day: '2026-09-10', species: ['Otra cosa'] }] })
    expect(l.map((x: any) => x.key)).toEqual(['pm1@2026-08-02', 'e1']); expect(l[1].species).toEqual(['Mola mola', 'Manta birostris'])
    await fails(d.rpc(mar, 'missions_sync', { list: { key: 'x' } }), /too-much/)
    await fails(d.as(mar, q => q('select * from public.missions')), /permission denied/); await fails(d.as(mar, q => q('select * from public.site_meta')), /permission denied/)
  })

  it('amigos: tú y los tuyos con todo; la mundial solo con quien quiere salir', async () => {
    const f = await d.rpc(joan, 'score_friends', { season: 2026 })
    expect(f.map((x: any) => [x.name, x.points, x.me])).toEqual([['Mar', 54, false], ['Joan', 0, true]])
    expect((await d.rpc(rita, 'score_friends', { season: 2026 })).map((x: any) => x.name)).toEqual(['Rita'])
    expect(await d.rpc(joan, 'score_world', { season: 2026 })).toMatchObject({ total: 0, top: [], shown: false })
    expect(await d.rpc(mar, 'profile_ranking', { shown: true })).toMatchObject({ ranking: true })
    const w = await d.rpc(joan, 'score_world', { season: 2026 })
    expect(w).toMatchObject({ total: 1, top: [{ rank: 1, name: 'Mar', points: 38, missions: 1, me: false }] }); expect(w.rank).toBeUndefined()
    const m = await d.rpc(mar, 'score_world', { season: 2026 }); expect(m).toMatchObject({ rank: 1, would: 1, home: 'EG', homeRank: 1, homeTotal: 1, shown: true })
    expect(JSON.stringify(m)).not.toMatch(/"id"|@example/) // ni identificadores ni correos
    await fails(d.rpc(joan, 'score_of', { u: mar, season: 2026, strict: false }), /permission denied/)
    await d.rpc(mar, 'profile_ranking', { shown: false }); expect((await d.rpc(joan, 'score_world', { season: 2026 })).total).toBe(0)
  })
})

describe('foto de perfil', () => {
  it('solo la cuenta la cambia y la comparten las respuestas de perfiles visibles', async () => {
    const a = await d.user('Foto Mar'), b = await d.user('Foto Joan'), photo = 'data:image/jpeg;base64,' + 'A'.repeat(100)
    await d.rpc(a, 'profile_save', { name: 'Foto Mar' }); await d.rpc(b, 'profile_save', { name: 'Foto Joan' })
    expect(await d.rpc(a, 'profile_photo', { photo })).toMatchObject({ photo })
    expect((await d.rpc(b, 'people_find', { q: 'Foto Mar' }))[0]).toMatchObject({ name: 'Foto Mar', photo })
    await d.rpc(a, 'friend_ask', { who: b }); await d.rpc(b, 'friend_answer', { who: a, yes: true })
    expect((await d.rpc(b, 'friends_pull'))[0]).toMatchObject({ name: 'Foto Mar', photo })
    expect((await d.rpc(b, 'score_friends', {})).find((p: any) => p.id === a)).toMatchObject({ photo })
    await d.rpc(b, 'duel_make', { rival: a, site: { id: 'public-reef', name: 'Public reef', lat: 1, lon: 2, cc: 'XX' }, fauna: [['Mola mola', 1]], team: [{ sci: 'Mola mola' }] })
    expect((await d.rpc(b, 'duels_mine'))[0].rival).toMatchObject({ name: 'Foto Mar', photo })
    await push(a, { dives: [dive('avatar-review', { siteId: 'public-reef' })] })
    await d.rpc(a, 'review_save', { site_id: 'public-reef', stars: 5, body: '' })
    expect((await d.rpc(b, 'reviews_of', { site_id: 'public-reef' })).list[0]).toMatchObject({ name: 'Foto Mar', photo })
    await fails(d.rpc(null, 'profile_photo', { photo }), /permission denied/)
    await fails(d.rpc(a, 'profile_photo', { photo: 'data:text/html;base64,abc' }), /check/)
    expect((await d.rpc(a, 'profile_photo', { photo: '' })).photo).toBeUndefined()
    await d.rpc(a, 'profile_photo', { photo }); await d.rpc(a, 'account_delete')
    expect((await d.db.query<any>('select count(*)::int n from public.profiles where id = $1', [a])).rows[0].n).toBe(0)
  })
})

describe('peticiones de punto', () => {
  let nil: string, lluc: string
  const KEY = 'k'.repeat(40), ask = (sid: string, name = 'Mashraba', lat = 28.5, lon = 34.5) => ({ site_id: sid, name, cc: 'EG', lat, lon, how: 'trip' })
  beforeAll(async () => { [nil, lluc] = await Promise.all(['Nil', 'Lluc'].map(n => d.user(n))); for (const [u, name] of [[nil, 'Nil'], [lluc, 'Lluc']]) await d.rpc(u, 'profile_save', { name }); await d.db.query(`insert into public.job_keys values ('requests', encode(sha256(convert_to($1, 'utf8')), 'hex')) on conflict (name) do update set hash = excluded.hash`, [KEY]) })
  it('cada cual ve solo las suyas; sin cuenta no se pide', async () => {
    await d.rpc(nil, 'site_request', ask('u-m1')); await d.rpc(lluc, 'site_request', ask('u-p1', 'Mashrabba', 28.51, 34.5))
    expect(await d.rpc(nil, 'site_requests_mine')).toEqual([expect.objectContaining({ siteId: 'u-m1', name: 'Mashraba', status: 'pending' })])
    expect((await d.rpc(lluc, 'site_requests_mine')).map((x: any) => x.siteId)).toEqual(['u-p1'])
    await fails(d.rpc(null, 'site_request', ask('u-x')), /permission denied|signed-out/); await fails(d.rpc(nil, 'site_request', { ...ask('u-x'), how: 'gps' }), /check/)
  })
  it('el trabajo diario necesita su llave, y no ve de quién es cada petición', async () => {
    await fails(d.rpc(null, 'site_requests_open', { key: 'x'.repeat(40) }), /bad-key/); await fails(d.rpc(null, 'site_requests_open', { key: 'corta' }), /bad-key/)
    const l = await d.rpc(null, 'site_requests_open', { key: KEY }); expect(l).toHaveLength(2)
    expect(JSON.stringify(l)).not.toContain(nil); expect(new Set(l.map((x: any) => x.who)).size).toBe(2)
  })
  it('la respuesta llega a quien lo pidió y el punto nuevo es público, también sin cuenta', async () => {
    const l = await d.rpc(null, 'site_requests_open', { key: KEY }), site = { id: 'pabc', name: 'Mashraba', lat: 28.505, lon: 34.5, cc: 'EG', src: 'people', ref: null }
    const n = await d.rpc(null, 'site_requests_settle', { key: KEY, answers: l.map((x: any) => ({ who: x.who, siteId: x.siteId, status: 'public', result: site })), fresh: [site] }); expect(n).toBe(2)
    expect((await d.rpc(nil, 'site_requests_mine'))[0]).toMatchObject({ status: 'public', result: { id: 'pabc' } })
    expect(await d.rpc(null, 'sites_found')).toEqual([['pabc', 'Mashraba', 28.505, 34.5, 'EG', 'people', null]])
    expect(await d.rpc(null, 'site_requests_open', { key: KEY })).toEqual([])
    // con una marca falsa no se toca nada
    expect(await d.rpc(null, 'site_requests_settle', { key: KEY, answers: [{ who: 'x', siteId: 'u-m1', status: 'alone' }], fresh: [] })).toBe(0)
  })
  it('pedir otra vez el mismo punto lo vuelve a dejar pendiente', async () => {
    await d.rpc(nil, 'site_request', { ...ask('u-m1'), how: 'pin', lat: 28.49 }); expect((await d.rpc(nil, 'site_requests_mine'))[0]).toMatchObject({ status: 'pending', result: null })
  })
  it('al borrar la cuenta se van sus peticiones', async () => {
    const x = await d.user('Xe'); await d.rpc(x, 'profile_save', { name: 'Xe' }); await d.rpc(x, 'site_request', ask('u-x1', 'Ras Nusrani'))
    await d.rpc(x, 'account_delete'); expect((await d.db.query<any>('select count(*)::int n from site_requests where owner = $1', [x])).rows[0].n).toBe(0)
  })
})

describe('puerta del regalo y opiniones', () => {
  let rosa: string, quim: string, tina: string
  beforeAll(async () => { [rosa, quim, tina] = await Promise.all(['Rosa', 'Quim', 'Tina'].map(n => d.user(n))); await d.rpc(rosa, 'profile_save', { name: 'Rosa' }) })
  it('con la puerta cerrada solo entra quien trae un regalo; quien ya tenía cuenta, sigue', async () => {
    await d.db.query('update public.doors set open = false')
    try {
      expect(await d.rpc(null, 'doors_open')).toBe(false)
      await fails(d.rpc(quim, 'profile_save', { name: 'Quim' }), /closed/)
      await fails(d.rpc(quim, 'profile_save', { name: 'Quim', gift: 'no-existe' }), /closed/)
      await d.rpc(quim, 'waitlist_join', { name: 'Quim', lang: 'es' })
      expect((await d.db.query('select name, lang from public.waitlist')).rows).toEqual([{ name: 'Quim', lang: 'es' }])
      const g = await d.rpc(rosa, 'gift_make', { to_name: 'Tina', from_name: 'Rosa', letter: 'Hola' })
      await d.rpc(tina, 'profile_save', { name: 'Tina', gift: g.code })
      expect(await d.rpc(rosa, 'profile_save', { name: 'Rosa' })).toEqual(expect.objectContaining({ name: 'Rosa' }))
      await d.rpc(tina, 'gift_claim', { code: g.code })
      await fails(d.rpc(quim, 'profile_save', { name: 'Quim', gift: g.code }), /closed/)
      await d.db.query('update public.doors set open = true')
      await d.rpc(quim, 'profile_save', { name: 'Quim' })
      expect((await d.db.query('select 1 from public.waitlist')).rows).toHaveLength(0)
    } finally { await d.db.query('update public.doors set open = true') }
  })
  it('la foto del regalo y los cromos verificados salen al abrir el enlace', async () => {
    const g = await d.rpc(rosa, 'gift_make', { to_name: 'Quim', from_name: 'Rosa' }), photo = 'data:image/jpeg;base64,' + 'A'.repeat(100)
    await d.rpc(quim, 'gift_photo', { id: g.id, photo }); expect((await d.rpc(null, 'gift_peek', { code: g.code })).photo).toBeUndefined()
    await d.rpc(rosa, 'gift_photo', { id: g.id, photo }); expect(await d.rpc(null, 'gift_peek', { code: g.code })).toEqual(expect.objectContaining({ photo, proof: [] }))
    await fails(d.rpc(rosa, 'gift_photo', { id: g.id, photo: 'data:text/html,hola' }), /check/)
  })
  it('opiniones: una por persona y punto, se cambian y se borran; sin cuenta no se ven', async () => {
    await push(rosa, { dives: [dive('rv-rosa', { siteId: 'on123' })] }); await push(quim, { dives: [dive('rv-quim', { siteId: 'on123' })] })
    await d.rpc(rosa, 'review_save', { site_id: 'on123', stars: 5, body: ' Meros y morenas ' }); await d.rpc(quim, 'review_save', { site_id: 'on123', stars: 3 })
    await d.rpc(quim, 'review_save', { site_id: 'on123', stars: 4, body: 'Corriente fuerte' })
    const r = await d.rpc(quim, 'reviews_of', { site_id: 'on123' })
    expect(r).toEqual(expect.objectContaining({ n: 2, avg: 4.5 })); expect(r.list[0]).toEqual(expect.objectContaining({ name: 'Quim', stars: 4, body: 'Corriente fuerte', mine: true }))
    expect(r.list[1]).toEqual(expect.objectContaining({ name: 'Rosa', body: 'Meros y morenas', mine: false }))
    await push(rosa, { dives: [dive('rv-own', { siteId: 'u-propio' })] })
    await fails(d.rpc(rosa, 'review_save', { site_id: 'on123', stars: 6 }), /check/); await fails(d.rpc(rosa, 'review_save', { site_id: 'u-propio', stars: 4 }), /check/)
    await fails(d.rpc(null, 'reviews_of', { site_id: 'on123' }), /permission denied|signed-out/)
    await d.rpc(quim, 'review_drop', { site_id: 'on123' }); expect(await d.rpc(rosa, 'reviews_of', { site_id: 'on123' })).toEqual(expect.objectContaining({ n: 1, avg: 5 }))
    expect(await d.rpc(rosa, 'reviews_of', { site_id: 'nada' })).toEqual({ n: 0, avg: null, list: [] })
  })
  it('solo deja opinar con una inmersión sincronizada en ese punto', async () => {
    await fails(d.rpc(tina, 'review_save', { site_id: 'on123', stars: 5 }), /dive-required/)
    await push(tina, { dives: [dive('rv-tina', { siteId: 'otro-punto' })] })
    await fails(d.rpc(tina, 'review_save', { site_id: 'on123', stars: 5 }), /dive-required/)
    await d.rpc(tina, 'review_save', { site_id: 'otro-punto', stars: 5 })
    await push(tina, { dives: [{ id: 'rv-tina', gone: true, edited: T(20) }] })
    await fails(d.rpc(tina, 'review_save', { site_id: 'otro-punto', stars: 4 }), /dive-required/)
  })
})
