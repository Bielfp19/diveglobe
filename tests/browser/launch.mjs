import { chromium } from '@playwright/test'
/** Edge con la gráfica del equipo. Por software (SOFT=1) las capturas con el mapa detrás tardan hasta agotar el tiempo. */
export const launch = () => process.env.SOFT ? chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }) : chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
