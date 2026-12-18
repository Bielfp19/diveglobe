// Lámina con todos los animales dibujados y, debajo, especies reales coloreadas a partir de su foto.
// Con Vite en marcha: URL=http://localhost:4291/diveglobe/ node tests/browser/critters.mjs
import { launch } from './launch.mjs'
const b = await launch(), p = await (await b.newContext({ viewport: { width: 1500, height: 1130 }, serviceWorkers: 'block' })).newPage()
p.on('pageerror', e => console.log('PAGEERR', e.message)); await p.goto((process.env.URL || 'http://localhost:4291/diveglobe/') + 'data/zones.json')
const r = await p.evaluate(async () => {
  document.body.innerHTML = '<canvas id=c width=1500 height=1130 style="position:fixed;inset:0;background:#0b6f93"></canvas>'
  const L = await import('/diveglobe/src/lib/critters.ts'), D = await import('/diveglobe/src/lib/data.ts'), c = document.getElementById('c').getContext('2d'); c.font = '14px sans-serif'; c.textAlign = 'center'
  const put = (k, pal, i, name, y0) => { const x = 70 + (i % 12) * 123, y = y0 + Math.floor(i / 12) * 112, f = L.kind(k).floor; c.save(); c.translate(x, y + (f ? 32 : 0)); c.scale(.72, .72); L.paint(c, k, pal, 1.3 + i); c.restore(); c.fillStyle = '#fff'; c.fillText(name.slice(0, 17), x, y + 54) }
  L.KINDS.forEach((k, i) => put(k, L.kind(k).pal[0], i, k, 50))
  const sp = [...(await D.loadSpecies()).values()], want = ['Muraena helena', 'Coris julis', 'Thalassoma pavo', 'Serranus scriba', 'Diplodus vulgaris', 'Anthias anthias', 'Cratena peregrina', 'Flabellina affinis', 'Peltodoris atromaculata', 'Felimare picta', 'Octopus vulgaris', 'Paramuricea clavata', 'Corallium rubrum', 'Echinaster sepositus', 'Pomacanthus imperator', 'Zanclus cornutus', 'Chaetodon auriga', 'Pterois miles', 'Amphiprion bicinctus', 'Ostracion cubicum', 'Scarus iseri', 'Pseudanthias squamipinnis', 'Synchiropus splendidus', 'Chromodoris annae', 'Nembrotha kubaryana', 'Gramma loreto', 'Palinurus elephas', 'Stenopus hispidus', 'Tridacna maxima', 'Cypraea tigris', 'Pelagia noctiluca', 'Cotylorhiza tuberculata', 'Spirobranchus giganteus', 'Sabella spallanzanii', 'Antennarius pictus', 'Cerianthus membranaceus'], out = []
  for (const [i, n] of want.entries()) { const s = sp.find(x => x.sci === n); if (!s) { out.push(n + ' no está'); continue } const k = L.kindOf(s); out.push(`${n}:${k}`); put(k, await L.tint(s), i, n, 730) }
  return out.join(', ')
}); console.log(r); await p.screenshot({ path: process.argv[2] || 'data/cache/codex-critters/hoja.png' }); await b.close()
