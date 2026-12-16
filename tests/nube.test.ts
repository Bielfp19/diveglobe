import { describe, expect, it } from 'vitest'
import { allowed, goproItem, handle, list, parseAlbum, pass, shareOf } from '../supabase/functions/nube/core'

// Imitan la forma de las páginas reales (comprobada el 15-12-2026), con datos inventados.
const LH = 'https://lh3.googleusercontent.com/pw/AP1Gcz' + 'x'.repeat(120)
const album = (items: unknown[]) => `<html><head><meta property="og:title" content="Menorca &amp; amics"></head><script>AF_initDataCallback({key: 'ds:0', hash: '1', data:[1], sideChannel: {}});</script><script>AF_initDataCallback({key: 'ds:1', hash: '2', data:${JSON.stringify([null, items, '', ['x']])}, sideChannel: {}});</script>`
const photo = ['AF1QipA', [LH + 'a', 4000, 3000, null], Date.UTC(2026, 5, 3, 9, 12, 0), 'h', 7200000, 1, [], [], 2, { '15': 1 }]
const video = ['AF1QipB', [LH + 'b', 3840, 2160, null], Date.UTC(2026, 5, 3, 9, 40, 5), 'h', 7200000, 1, [], [], 2, { '76647426': [15261, null, 1920, 1080] }]

describe('enlaces compartidos', () => {
  it('reconoce los enlaces buenos y nada más', () => {
    expect(shareOf('https://photos.app.goo.gl/pAbCdEf123')).toEqual({ from: 'gphotos', url: 'https://photos.app.goo.gl/pAbCdEf123' })
    expect(shareOf(' https://gopro.com/v/1a2b3c4d-0000-4000-8000-00000000abcd ')).toMatchObject({ from: 'gopro', id: '1a2b3c4d-0000-4000-8000-00000000abcd' })
    expect(shareOf('https://gopro.com/es/es/v/1a2b3c4d-0000-4000-8000-00000000abcd')?.from).toBe('gopro')
    for (const bad of ['http://photos.app.goo.gl/abcdef', 'https://evil.com/v/1a2b3c4d-0000-4000-8000-00000000abcd', 'https://photos.app.goo.gl.evil.com/abcdef', 'mero', 'https://photos.google.com/u/0/photo/x']) expect(shareOf(bad)).toBeNull()
  })
  it('lee un álbum de Google Fotos: hora local, fotos y vídeos', () => {
    const a = parseAlbum(album([photo, video, ['roto'], ['AF1QipC', ['https://evil.com/x', 1, 1]]]))
    expect(a.title).toBe('Menorca & amics')
    expect(a.items).toEqual([
      { id: 'AF1QipA', kind: 'photo', taken: '2026-06-03T11:12:00', w: 4000, h: 3000, dur: undefined, pic: LH + 'a' },
      { id: 'AF1QipB', kind: 'video', taken: '2026-06-03T11:40:05', w: 3840, h: 2160, dur: 15.261, pic: LH + 'b' },
    ])
    expect(() => parseAlbum('<html>nada</html>')).toThrow('album')
  })
  it('lee un elemento de GoPro con su zona horaria', () => {
    expect(goproItem({ id: 'abc1234', type: 'Video', captured_at: '2026-01-09T11:44:13Z', captured_at_timezone: '+02:00', width: 3840, height: 2160, source_duration: '61000', token: 'eyJ.abc.def-ghijklmnopqrstu' }))
      .toEqual({ id: 'abc1234', kind: 'video', taken: '2026-01-09T13:44:13', w: 3840, h: 2160, dur: 61, pic: 'https://images-01.gopro.com/resize/1280w/eyJ.abc.def-ghijklmnopqrstu' })
    expect(goproItem({ id: 'abc1234', type: 'Video', captured_at: '2026-01-09T11:44:13Z', source_duration: '61000', token: 'eyJ.abc.def-ghijklmnopqrstu', filename: 'GX010008.MP4', file_size: 81138002 })).toMatchObject({ file: 'GX010008.MP4', bytes: 81138002 })
    expect(goproItem({ id: 'abc1234', type: 'Video', captured_at: '2026-01-09T11:44:13Z', source_duration: '61000', token: 'eyJ.abc.def-ghijklmnopqrstu', filename: '../x<y>', file_size: 'n' })).not.toHaveProperty('file')
    expect(goproItem({ id: 'x', token: 'y' })).toBeNull()
    expect(goproItem({ id: 'abc1234', type: 'Video', captured_at: '2026-01-06T08:43:04Z', source_duration: '13480', token: 'eyJ.abc.def-ghijklmnopqrstu' })?.dur).toBe(13.48) // corto: también en milésimas
    expect(goproItem({ id: 'abc1234', type: 'MultiClipEdit', file_extension: 'json', captured_at: '2026-01-06T08:26:20Z', token: 'eyJ.abc.def-ghijklmnopqrstu' })).toBeNull() // un montaje de la app, no un archivo
    expect(goproItem({ id: 'abc1234', type: 'Photo', captured_at: '2026-01-09T11:44:13Z', captured_at_timezone: '-05:30', token: 'eyJ.abc.def-ghijklmnopqrstu' })?.taken).toBe('2026-01-09T06:14:13')
  })
  it('lista una colección de GoPro página a página', async () => {
    const asked: string[] = [], f = (async (u: string) => { asked.push(u); const p = +(/[?&]page=(\d+)/.exec(u)?.[1] ?? 0)
      return Response.json(u.includes('/media?') ? { _embedded: { media: [{ id: `m${p}aaaa`, type: 'Photo', captured_at: '2026-01-09T11:44:13Z', token: 'eyJ.abc.def-ghijklmnopqrstu' }] }, _pages: { total_pages: 2 } } : { title: 'Cova' }) }) as typeof fetch
    const r = await list('https://gopro.com/v/1a2b3c4d-0000-4000-8000-00000000abcd', f)
    expect(r).toMatchObject({ from: 'gopro', title: 'Cova', items: [{ id: 'm1aaaa' }, { id: 'm2aaaa' }] }); expect(asked).toHaveLength(3)
  })
  it('solo deja pasar bytes de Google Fotos y de las miniaturas de GoPro, salto a salto', async () => {
    expect(allowed(LH)).toBe(true); expect(allowed('https://rr3---sn-abc.googlevideo.com/videoplayback')).toBe(true)
    for (const bad of ['http://lh3.googleusercontent.com/x', 'https://lh3.googleusercontent.com.evil.com/x', 'https://evil.com/x', 'nada']) expect(allowed(bad)).toBe(false)
    const hop = (async (u: string) => u.startsWith(LH) ? new Response(null, { status: 302, headers: { location: 'https://evil.com/robado' } }) : new Response('x', { headers: { 'content-type': 'video/mp4' } })) as typeof fetch
    expect((await pass(LH + '=m18', null, hop)).status).toBe(403)
    const ok = (async (u: string, o: RequestInit) => u.startsWith(LH) ? new Response(null, { status: 302, headers: { location: 'https://rr1---sn-x.googlevideo.com/v' } }) : new Response('abc', { status: 206, headers: { 'content-type': 'video/mp4', 'content-range': `${(o.headers as any).range}/9`, 'set-cookie': 'no' } })) as typeof fetch
    const r = await pass(LH + '=m18', 'bytes=0-2', ok); expect(r.status).toBe(206); expect(r.headers.get('content-range')).toBe('bytes=0-2/9'); expect(r.headers.get('set-cookie')).toBeNull(); expect(await r.text()).toBe('abc')
    expect((await pass(LH, null, (async () => new Response('<html>', { headers: { 'content-type': 'text/html' } })) as typeof fetch)).status).toBe(415)
    expect((await pass(LH, null, (async () => new Response('<svg onload="x()"/>', { headers: { 'content-type': 'image/svg+xml' } })) as typeof fetch)).status).toBe(415)
    const jpg = await pass(LH, null, (async () => new Response('x', { headers: { 'content-type': 'image/jpeg' } })) as typeof fetch); expect(jpg.status).toBe(200); expect(jpg.headers.get('x-content-type-options')).toBe('nosniff')
  })
  it('sin sesión no hace nada', async () => {
    let called = false; const f = (async () => { called = true; return new Response('') }) as typeof fetch
    const r = await handle(new Request('http://x/nube?do=list&u=https://photos.app.goo.gl/abcdefg'), async () => false, f)
    expect(r.status).toBe(401); expect(called).toBe(false); expect(r.headers.get('access-control-allow-origin')).toBe('*')
    const g = await handle(new Request('http://x/nube?do=list&u=https://photos.app.goo.gl/abcdefg&t=tok'), async t => t === 'tok', (async () => new Response(album([photo]), { headers: { 'content-type': 'text/html' } })) as typeof fetch)
    expect(await g.json()).toMatchObject({ from: 'gphotos', items: [{ id: 'AF1QipA' }] })
  })
})
