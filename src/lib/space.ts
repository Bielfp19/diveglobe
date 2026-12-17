import type { Full } from './sync'

/** Solo hace falta enseñar el espacio cuando queda poco o algo ya no cabe. */
export const showSpace = ({ used, quota, full }: { used: number; quota: number; full: Full }) => full !== null || used >= quota * .8
