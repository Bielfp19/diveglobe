import { shrink } from './media'

export const SHOT_LIMIT = 3
export const SHOT_BYTES = 400000
export const kinds = ['bug', 'idea', 'other'] as const
export const screens = ['globe', 'site', 'log', 'filters', 'about', 'dive', 'album', 'friends', 'friend', 'account', 'gift', 'duels', 'stats', 'explore', 'zone'] as const

export function feedbackContext(screen: unknown, lang: unknown, version: string, width: number, height: number, ua: string) {
  const dimension = (n: number) => Number.isInteger(n) && n > 0 && n <= 99999 ? n : undefined
  const browser = /Edg(?:A|iOS)?\//.test(ua) ? 'edge' : /(?:Chrome|CriOS)\//.test(ua) ? 'chrome'
    : /(?:Firefox|FxiOS)\//.test(ua) ? 'firefox' : /Safari\//.test(ua) ? 'safari' : 'other'
  const device = /iPad|Android(?!.*Mobile)|Macintosh.*Mobile/.test(ua) ? 'tablet' : /Mobile|iPhone|Android/.test(ua) ? 'mobile'
    : /Windows|Macintosh|Linux|CrOS/.test(ua) ? 'desktop' : 'unknown'
  return {
    screen: screens.find(s => s === screen), lang: ['ca', 'es', 'en'].find(l => l === lang),
    version: /^\d{1,6}(\.\d{1,6}){2}$/.test(version) ? version : undefined,
    width: dimension(width), height: dimension(height), device, browser,
  }
}

export async function feedbackShot(file: Blob) {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml' || file.size > 40000000) throw new Error('image')
  for (const [max, quality] of [[1280, .8], [1024, .75], [768, .7], [512, .65]]) {
    const jpeg = await shrink(file, max, quality)
    if (jpeg.type === 'image/jpeg' && jpeg.size > 0 && jpeg.size <= SHOT_BYTES) return jpeg
  }
  throw new Error('image')
}

export const jpegData = (file: Blob) => new Promise<string>((resolve, reject) => {
  const read = new FileReader()
  read.onload = () => resolve(String(read.result))
  read.onerror = () => reject(read.error)
  read.readAsDataURL(file)
})
