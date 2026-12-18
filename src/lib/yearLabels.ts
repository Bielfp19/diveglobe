/** Índices con etiqueta: separa los años para que sigan legibles en una fila larga. */
export function yearLabelIndices(length: number, max = 3): Set<number> {
  if (length <= 0) return new Set()
  if (length <= max) return new Set(Array.from({ length }, (_, i) => i))
  return new Set(Array.from({ length: max }, (_, i) => Math.round(i * (length - 1) / (max - 1))))
}
