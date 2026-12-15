import { createRoot } from 'react-dom/client'
import '@fontsource-variable/anybody/wdth.css'
import '@fontsource-variable/archivo/wdth.css'
import './styles.css'
import './features.css'
import { App } from './App'
import { startNav } from './lib/nav'
// Sin cobertura, una foto que no se guardó enseña el pez de la casa y no el icono de imagen rota.
addEventListener('error', e => { if (e.target instanceof HTMLImageElement) e.target.classList.add('gone') }, true)
addEventListener('load', e => { if (e.target instanceof HTMLImageElement) e.target.classList.remove('gone') }, true)
startNav()
createRoot(document.getElementById('root')!).render(<App />)
