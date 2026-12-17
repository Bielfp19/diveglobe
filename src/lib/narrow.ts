import { useSyncExternalStore } from 'react'

/** Pantalla de móvil: la misma medida que la hoja de estilos (719 px). */
const q = typeof matchMedia === 'function' ? matchMedia('(max-width: 719px)') : null
const on = (cb: () => void) => { q?.addEventListener('change', cb); return () => q?.removeEventListener('change', cb) }
export const useNarrow = () => useSyncExternalStore(on, () => !!q?.matches, () => false)
