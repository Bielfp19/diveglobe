import { createServer } from 'vite'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
const vite = await createServer({ configFile: false, optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true }, plugins: [{ name: 'medir-critters', transform(code, id) { if (id.endsWith('/src/lib/critters.ts')) return code + '\nexport { RULES, GROUP, FAMILY }' } }] })
try {
  const { kindOf, RULES, GROUP, FAMILY } = await vite.ssrLoadModule('/src/lib/critters.ts')
  const catalogo = JSON.parse(await readFile('public/data/species.json', 'utf8'))
  const dibujos = {}, grupos = {}; let total = 0, genericos = 0
  for (const v of Object.values(catalogo)) {
    if (!Array.isArray(v)) continue
    const s = { sci: v[0], group: v[1], en: v[4] || '' }, k = kindOf(s)
    const ok = FAMILY[s.group]?.split(' '), n = `${s.sci} ${s.en}`.toLowerCase()
    const generico = !RULES.some(([r, dibujo]) => (!ok || ok.includes(dibujo)) && r.test(n))
    dibujos[k] = (dibujos[k] || 0) + 1; total++
    if (generico) { grupos[s.group] = (grupos[s.group] || 0) + 1; genericos++ }
  }
  const filas = obj => Object.entries(obj).sort((a,b) => b[1]-a[1] || a[0].localeCompare(b[0])).map(([k,v]) => `| ${k} | ${v} |`).join('\n')
  const tabla = `# Cobertura de dibujos\n\nTotal: ${total}. Por regla específica: ${total-genericos}; alternativa genérica de grupo: ${genericos}.\n\nLa alternativa genérica es la selección por GROUP cuando ninguna regla válida coincide; no implica que el dibujo sea exclusivo de ese grupo.\n\n## Dibujos\n\n| Dibujo | Especies |\n|---|---:|\n${filas(dibujos)}\n\n## Grupos con selección genérica\n\n| Grupo | Especies |\n|---|---:|\n${filas(grupos)}\n`
  await mkdir('data/cache/codex-critters', { recursive: true }); await writeFile('data/cache/codex-critters/cobertura.md', tabla); console.log(tabla)
} finally { await vite.close() }
