import { useStore, type Panel } from '../store'
import type { Site } from '../types'
import type { Zone } from './data'

/* Volver atrás: cada ficha que se abre desde otra deja la anterior en un rastro, y «atrás» (el botón de la ficha,
   el gesto del móvil o el del navegador) vuelve a ella. Con la última, cierra. */
export interface View { panel: Panel; site: Site | null; diveId: string | null; friendId: string | null; zone: Zone | null }
const view = ({ panel, site, diveId, friendId, zone }: View): View => ({ panel, site, diveId, friendId, zone })
const key = (v: View) => `${v.panel}:${v.panel === 'site' ? v.site?.id : v.panel === 'dive' ? v.diveId : v.panel === 'friend' ? v.friendId : v.panel === 'zone' ? v.zone?.q : ''}`

let going = false, armed = false, skip = false

/** Una entrada en el historial del navegador mientras haya una ficha abierta: así el gesto de atrás no saca de la web. */
const arm = () => { if (armed) return; armed = true; history.pushState({ ...history.state, dg: 1 }, '') }
const disarm = () => { if (!armed) return; armed = false; skip = true; history.back() }

export function back() {
  const s = useStore.getState(), last = s.trail.at(-1); if (!last) return s.open(null)
  going = true; useStore.setState({ ...last, trail: s.trail.slice(0, -1) })
  const at = last.panel === 'dive' ? s.dives.find(d => d.id === last.diveId) ?? last.site : last.panel === 'site' ? last.site : null
  if (at?.lat !== undefined && at.lon !== undefined) s.go(at.lat, at.lon, 13.6, 58)
  else if (last.panel === 'zone' && last.zone) s.go(last.zone.lat, last.zone.lon, last.zone.z)
}

export function startNav() {
  useStore.subscribe((s, p) => {
    if (key(s) === key(p)) return
    if (!s.panel) { if (s.trail.length) useStore.setState({ trail: [] }); disarm(); return }
    if (going) { going = false; return }
    if (!p.panel) return arm()
    // volver a la ficha de la que se venía (por ejemplo, la pestaña «Amics» desde un amigo) es ir atrás, no apilar otra
    const t = s.trail, prev = t.at(-1)
    useStore.setState({ trail: prev && key(prev) === key(s) ? t.slice(0, -1) : [...t, view(p)].slice(-20) })
  })
  addEventListener('popstate', () => {
    if (skip) { skip = false; return }
    if (!armed) return; armed = false
    // primero se cierra la ventana que haya encima (un formulario, una foto); la ficha sigue abierta
    const top = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1)
    if (top) { top.close(); return arm() }
    if (useStore.getState().trail.length) { back(); arm() } else useStore.getState().open(null)
  })
}
