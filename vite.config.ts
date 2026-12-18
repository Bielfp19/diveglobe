import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { existsSync, readFileSync } from 'node:fs'
import { execSync } from 'node:child_process'
/** Sin cobertura: si ni la red ni la caché habitual responden, se mira en las zonas guardadas desde el modo barco. */
const offline = { handlerDidError: async ({ request }: { request: Request }) => caches.match(request, { ignoreVary: true }) }
/** El modelo que reconoce animales no está en git: lo genera scripts/ia/build.py. Si falta, la web sale sin esa función. */
const eye = existsSync('public/ia/index.json') ? readFileSync('public/ia/index.json', 'utf8') : 'null'
/** Sello de la compilación (commit y hora), para saber qué versión está viendo quien prueba. */
const built = (() => { let h = 'sin-git'; try { h = execSync('git rev-parse --short HEAD').toString().trim() } catch { /* sin git */ } return `${h} · ${new Date().toISOString().slice(0, 16).replace('T', ' ')}` })()
const webVersion = JSON.parse(readFileSync('package.json', 'utf8')).version
/** Política de contenido, solo en lo publicado (el servidor de desarrollo mete scripts en línea). Ningún script que no sea nuestro,
 *  ni en línea ni de otra web: lo que se colara en un nombre o un enlace no se ejecutaría. Imágenes, vídeos y datos sí vienen de fuera. */
// el servidor de juguete de las pruebas va por http
const toy = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?/.exec(process.env.VITE_SUPABASE_URL ?? '')?.[0] ?? '', more = toy && ` ${toy} ${toy.replace('http', 'ws')}`
const CSP = ["default-src 'self'", "script-src 'self' 'wasm-unsafe-eval'", "worker-src 'self' blob:", "child-src 'self' blob:", `connect-src 'self' https: wss: blob: data:${more}`,
  `img-src 'self' https: data: blob:${more}`, `media-src 'self' https: data: blob:${more}`, "style-src 'self' 'unsafe-inline'", "font-src 'self' data:", "frame-src 'self' https:",
  "object-src 'none'", "base-uri 'self'", "form-action 'self'"].join('; ')
/** El idioma del lector de texto (grabaciones de pantalla del diario de otra app): se publica en ocr/, desde node_modules, sin pasar por git. */
const LANG = 'node_modules/@tesseract.js-data/spa/4.0.0_best_int/spa.traineddata.gz'
const ocr = {
  name: 'ocr', generateBundle(this: { emitFile: (f: object) => void }) { this.emitFile({ type: 'asset', fileName: 'ocr/spa.traineddata.gz', source: readFileSync(LANG) }) },
  configureServer(server: { middlewares: { use: (p: string, f: (q: unknown, r: { setHeader: (k: string, v: string) => void; end: (b: Buffer) => void }) => void) => void } }) { server.middlewares.use('/diveglobe/ocr/spa.traineddata.gz', (_q, r) => { r.setHeader('content-type', 'application/octet-stream'); r.end(readFileSync(LANG)) }) },
}
const csp = { name: 'csp', apply: 'build' as const, transformIndexHtml: (html: string) => html.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${CSP}">`) }
export default defineConfig({
  define: { __EYE__: eye, 'import.meta.env.VITE_WEB_VERSION': JSON.stringify(webVersion), 'import.meta.env.VITE_BUILT': JSON.stringify(built) }, worker: { format: 'es' }, optimizeDeps: { exclude: ['onnxruntime-web'] },
  base: '/diveglobe/',
  // la copia privada se enseña por la tailnet con otro nombre de host
  preview: { allowedHosts: true },
  plugins: [react(), csp, ocr, VitePWA({
    registerType: 'autoUpdate', includeAssets: ['icon.svg', 'icon-192.png'],
    manifest: { name: 'DiveGlobe', short_name: 'DiveGlobe', lang: 'ca', description: 'Els punts de busseig del món en una bola 3D', theme_color: '#05375f', background_color: '#04121d', display: 'standalone', icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] },
    workbox: {
      globPatterns: ['**/*.{js,mjs,css,html,svg,woff2}', 'data/sites.json', 'data/extra.json', 'data/diveboard.json', 'data/land.json', 'data/species.json', 'data/zones.json'], maximumFileSizeToCacheInBytes: 8e6,
      // el lector de texto (unos 6 MB) se baja solo si alguien lo usa
      globIgnores: ['**/tesseract-core*', '**/worker.min*', '**/*tesseract*'],
      runtimeCaching: [
        { urlPattern: /\/data\/.*\.json$/, handler: 'StaleWhileRevalidate', options: { cacheName: 'fauna', plugins: [offline], expiration: { maxEntries: 400 } } },
        { urlPattern: /^https:\/\/(gibs\.earthdata\.nasa\.gov|tiles\.maps\.eox\.at|tiles\.openfreemap\.org|s3\.amazonaws\.com\/elevation-tiles-prod)\//, handler: 'StaleWhileRevalidate', options: { cacheName: 'tiles', plugins: [offline], expiration: { maxEntries: 1500, maxAgeSeconds: 2592000 }, cacheableResponse: { statuses: [200] } } },
        { urlPattern: /^https:\/\/inaturalist-open-data\.s3\.amazonaws\.com\//, handler: 'CacheFirst', options: { cacheName: 'photos', expiration: { maxEntries: 800, maxAgeSeconds: 7776000 }, cacheableResponse: { statuses: [0, 200] } } },
      ],
    },
  })],
  build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
})
