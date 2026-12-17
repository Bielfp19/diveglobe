import type { Lang } from '../i18n'

const WORD = { ca: 'imm.', es: 'inm.', en: 'dives' } as const

/** Nombre de inmersiones en las bolitas del globo. */
export const diveLabel = (n: number, lang: Lang) => `${n} ${lang === 'en' && n === 1 ? 'dive' : WORD[lang]}`
