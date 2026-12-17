/** Recorta al centro y comprime la foto de perfil antes de enviarla. */
export async function shrinkAvatar(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('image')
  const image = await createImageBitmap(file), side = Math.min(image.width, image.height), sx = (image.width - side) / 2, sy = (image.height - side) / 2
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256
  canvas.getContext('2d')!.drawImage(image, sx, sy, side, side, 0, 0, 256, 256); image.close()
  for (const quality of [.84, .72, .6, .48, .36]) { const url = canvas.toDataURL('image/jpeg', quality), encoded = url.slice(url.indexOf(',') + 1); if (Math.floor(encoded.length * 3 / 4) < 60_000) return url }
  throw new Error('large')
}
