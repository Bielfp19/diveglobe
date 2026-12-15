import { expect, it } from 'vitest'
import { fit } from '../src/lib/remote'

// lo que da GoPro de un vídeo de una HERO13: la de 720p en HEVC, la de 1080p en H.264 y el original 4K en HEVC
const hero13 = [
  { url: 'a', w: 0, h: 0, label: 'audio_proxy', codec: '' },
  { url: '720', w: 1280, h: 720, label: 'edit_proxy', codec: 'hevc' },
  { url: '1080', w: 1920, h: 1080, label: 'high_res_proxy_mp4', codec: 'h264' },
  { url: '4k', w: 3840, h: 2160, label: 'source', codec: 'hevc' },
]
it('si el navegador no lee HEVC, la versión en H.264 aunque pese más', () => {
  expect(fit(hero13, 720, true)?.url).toBe('720'); expect(fit(hero13, 720, false)?.url).toBe('1080')
  expect(fit(hero13, 360, false)?.url).toBe('1080'); expect(fit(hero13, 2160, false)?.url).toBe('1080')
})
it('sin datos de formato (fotos, o la función de antes), como siempre', () => {
  const old = hero13.map(({ codec, ...x }) => x) as typeof hero13
  expect(fit(old, 720, false)?.url).toBe('720')
  // todo en HEVC: mejor intentarlo que no dar nada
  expect(fit(hero13.filter(x => x.codec === 'hevc'), 720, false)?.url).toBe('720')
})
