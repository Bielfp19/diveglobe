import { chromium } from '@playwright/test'
/** Edge con la gráfica del equipo. Por software (SOFT=1) las capturas con el mapa detrás tardan hasta agotar el tiempo. */
const start = () => process.env.SOFT ? chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }) : chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
/** Cualquier cosa que la política de contenido bloquee sale por consola como «CSP …»: en lo publicado, eso sería algo roto. */
export const launch = async () => {
  const b = await start(), made = b.newContext.bind(b)
  b.newContext = async (...a) => { const c = await made(...a); c.on('page', p => p.on('console', m => { if (/Content Security Policy|Refused to (load|execute|connect|frame|apply)/i.test(m.text())) console.log('CSP', m.text().slice(0, 300)) })); return c }
  return b
}
