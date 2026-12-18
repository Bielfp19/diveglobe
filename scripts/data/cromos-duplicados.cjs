const fs = require('fs')
const data = Object.entries(JSON.parse(fs.readFileSync('public/data/species.json', 'utf8')))
const norm = s => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const groups = []
for (const [label, col] of [['catalán',2],['castellano',3],['inglés',4],['científico',0]]) {
  const m = new Map()
  for (const [id, s] of data) if (s[col]) { const k = norm(s[col]); if (!m.has(k)) m.set(k, []); m.get(k).push([id,s]) }
  for (const [k,v] of m) if (v.length > 1) groups.push(`${label}: ${k} — ${v.map(([id,s]) => `${s[0]} (id ${id}, r${s[7]})`).join('; ')}`)
}
const scientific = new Map()
for (const [id,s] of data) { const parts = norm(s[0]).split(/\s+/); if (parts.length < 2) continue; const k = parts.slice(0,2).join(' '); if (!scientific.has(k)) scientific.set(k, []); scientific.get(k).push([id,s]) }
const tax = [...scientific].filter(([,v]) => v.length > 1).map(([k,v]) => `base ${k} — ${v.map(([id,s]) => `${s[0]} (id ${id}, r${s[7]})`).join('; ')}`)
const fallbacks = []
for (const [label, order] of [['catalán',[2,3,4]],['castellano',[3,4,2]],['inglés',[4,3,2]]]) {
 const m = new Map()
 for (const [id,s] of data) { const n = order.map(i => s[i]).find(Boolean); if (!n) continue; const k = norm(n); if (!m.has(k)) m.set(k, []); m.get(k).push([id,s]) }
 for (const [k,v] of m) if (v.length > 1) fallbacks.push(`${label}: ${k} — ${v.map(([id,s]) => `${s[0]} (id ${id}, r${s[7]})`).join('; ')}`)
}
const uncertain = data.filter(([,s]) => /\b(?:sp|cf|aff)\./i.test(s[0])).map(([id,s]) => `${s[0]} (id ${id}, r${s[7]})`)
fs.writeFileSync('data/cache/cromos-duplicados.md', `# Candidatos automáticos; no son sinonimias verificadas\n\nCausa: claves científicas distintas y rarezas independientes. Regla propuesta: unificar solo cuando una fuente taxonómica confirme identidad; conservar especies distintas con nombre común compartido. Subespecies: revisar aceptación y agrupar bajo la especie aceptada si se confirma. sp./cf./aff.: no fusionar sin identificación suficiente. La búsqueda por prefijo no detecta sinónimos entre géneros; contrastar catálogo taxonómico antes de aplicar cambios.\n\n${data.length} registros; ${groups.length} coincidencias de nombre; ${fallbacks.length} con traducción de respaldo; ${tax.length} bases científicas compartidas; ${uncertain.length} nombres inciertos.\n\n## Coincidencias por campo\n${groups.map(x => '- '+x).join('\n')}\n\n## Nombres mostrados con respaldo\n${fallbacks.map(x => '- '+x).join('\n')}\n\n## Bases científicas\n${tax.map(x => '- '+x).join('\n')}\n\n## sp., cf. y aff.\n${uncertain.map(x => '- '+x).join('\n')}\n`)
console.log(data.length, groups.length, fallbacks.length, tax.length, uncertain.length)

