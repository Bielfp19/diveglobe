import { expect, it } from 'vitest'
import { camName, twinOf } from '../src/lib/twins'
import type { Media } from '../src/types'

const m = (id: string, name: string, taken: string, o: Partial<Media> = {}): Media => ({ id, kind: 'video', name, size: 1000, full: true, taken, ...o })
const mine = [m('a', 'GX010008.MP4', '2026-12-15T10:12:36', { size: 81138002 }), m('b', 'GX010009.MP4', '2026-12-15T10:20:00'), m('c', 'IMG_1234.MOV', '2026-12-15T11:00:05')]

it('GoPro: el mismo archivo por nombre y tamaño, aunque la hora venga en otra zona', () => {
  expect(twinOf(mine, { kind: 'video', file: 'GX010008.MP4', bytes: 81138002, taken: '2026-12-15T11:12:36' })?.id).toBe('a')
  expect(camName('GL010008.LRV')).toBe('GX010008')
  // la versión ligera de la cámara con el mismo nombre y la misma hora
  expect(twinOf([m('l', 'GL010009.LRV', '2026-12-15T10:20:00')], { kind: 'video', file: 'GX010009.MP4', bytes: 5, taken: '2026-12-15T11:20:00' })?.id).toBe('l')
})
it('GoPro repite nombres: sin tamaño ni hora que encajen, no se une', () => {
  expect(twinOf(mine, { kind: 'video', file: 'GX010008.MP4', bytes: 5, taken: '2027-03-02T09:00:00' })).toBeUndefined()
})
it('Google Fotos, sin nombre: por la hora al segundo y sin dudas', () => {
  expect(twinOf(mine, { kind: 'video', taken: '2026-12-15T11:00:06' })?.id).toBe('c')
  expect(twinOf(mine, { kind: 'photo', taken: '2026-12-15T11:00:05' })).toBeUndefined() // otro tipo
  expect(twinOf([...mine, m('d', 'IMG_1235.MOV', '2026-12-15T11:00:06')], { kind: 'video', taken: '2026-12-15T11:00:05' })).toBeUndefined() // dos posibles
  expect(twinOf(mine, { kind: 'video', taken: '2026-12-15T11:05:00' })).toBeUndefined()
})
it('lo que ya tiene enlace no se toca', () => {
  expect(twinOf([m('x', 'GX010008.MP4', '2026-12-15T10:12:36', { link: { from: 'gopro', share: 's', item: 'i', pic: 'p' } })], { kind: 'video', file: 'GX010008.MP4', taken: '2026-12-15T10:12:36' })).toBeUndefined()
})
