import { expect, it } from 'vitest'
import { showSpace } from '../src/lib/space'

const quota = 150_000_000

it('oculta el espacio mientras queda más del veinte por ciento', () => {
  expect(showSpace({ used: 0, quota, full: null })).toBe(false)
  expect(showSpace({ used: quota * .79, quota, full: null })).toBe(false)
})

it('enseña el espacio al llegar al ochenta por ciento', () => {
  expect(showSpace({ used: quota * .8, quota, full: null })).toBe(true)
  expect(showSpace({ used: quota, quota, full: null })).toBe(true)
})

it('enseña el espacio si las fotos o los vídeos ya no caben', () => {
  expect(showSpace({ used: 1, quota, full: 'clips' })).toBe(true)
  expect(showSpace({ used: 1, quota, full: 'all' })).toBe(true)
})
