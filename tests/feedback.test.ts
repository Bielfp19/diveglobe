import { afterEach, describe, expect, it, vi } from 'vitest'
import { feedbackContext, feedbackShot, SHOT_BYTES } from '../src/lib/feedback'

afterEach(() => vi.unstubAllGlobals())

function bitmap(sizes: number[]) {
  const close = vi.fn(), drawImage = vi.fn()
  const canvas = {
    width: 0, height: 0,
    getContext: () => ({ drawImage }),
    toBlob: vi.fn((done: (b: Blob) => void, type: string) => {
      const size = sizes.shift()
      if (size === undefined) throw new Error('Codificación adicional inesperada')
      done(new Blob([new Uint8Array(size)], { type }))
    }),
  }
  const decode = vi.fn(async () => ({ width: 4800, height: 2400, close }))
  vi.stubGlobal('createImageBitmap', decode)
  vi.stubGlobal('document', { createElement: () => canvas })
  return { close, canvas, drawImage, decode }
}

describe('capturas de comentarios', () => {
  const png = new Blob(['imagen'], { type: 'image/png' })
  it('reduce a 1280 px conservando proporciones y codifica en JPEG', async () => {
    const { close, canvas, drawImage } = bitmap([SHOT_BYTES])
    const b = await feedbackShot(png)
    expect([b.type, b.size, canvas.width, canvas.height]).toEqual(['image/jpeg', SHOT_BYTES, 1280, 640])
    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 1280, 640)
    expect(close).toHaveBeenCalledOnce()
  })
  it('reduce más si supera el límite y rechaza el resultado si sigue sin caber', async () => {
    const { canvas } = bitmap([SHOT_BYTES + 1, SHOT_BYTES])
    expect((await feedbackShot(png)).size).toBe(SHOT_BYTES)
    expect([canvas.width, canvas.height]).toEqual([1024, 512])
    const tooBig = bitmap(Array(4).fill(SHOT_BYTES + 1))
    await expect(feedbackShot(png)).rejects.toThrow('image')
    expect(tooBig.close).toHaveBeenCalledTimes(4)
  })
  it('rechaza archivos enormes, texto e imágenes que no se pueden decodificar', async () => {
    const { decode } = bitmap([])
    await expect(feedbackShot(new Blob(['texto'], { type: 'text/plain' }))).rejects.toThrow('image')
    await expect(feedbackShot(new Blob([new Uint8Array(40000001)], { type: 'image/png' }))).rejects.toThrow('image')
    expect(decode).not.toHaveBeenCalled()
    decode.mockRejectedValueOnce(new Error('decode'))
    await expect(feedbackShot(png)).rejects.toThrow('decode')
  })
})

it('el contexto descarta texto libre, versión y dimensiones inválidas y el agente de usuario original', () => {
  expect(feedbackContext('dive', 'ca', '0.1.0', 390, 844, 'Android Mobile Chrome/120 PrivateDevice')).toEqual({
    screen: 'dive', lang: 'ca', version: '0.1.0', width: 390, height: 844, device: 'mobile', browser: 'chrome',
  })
  expect(JSON.stringify(feedbackContext('mi diario', 'ubicación', '0.1.0-private', -1, 200000, 'Private Name')))
    .toBe('{"device":"unknown","browser":"other"}')
})
