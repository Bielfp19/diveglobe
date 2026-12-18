// «Errores y mejoras»: el panel lo lee y lo pone al día a través de Claude (Haiku), que es quien tiene la llave del documento.
// Claude solo hace de mensajero: lo que se lee sale del resultado de la herramienta, nunca de lo que él diga, y lo que se escribe va ya redactado.
import { spawn } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const TOOL = 'mcp__claude_ai_Claude_Docs__'
const npm = join(process.env.APPDATA ?? '', 'npm/node_modules/@anthropic-ai/claude-code/bin/claude.exe'), ext = join(homedir(), '.vscode/extensions')
const exe = () => existsSync(npm) ? npm : (() => { try { return readdirSync(ext).filter(f => f.startsWith('anthropic.claude-code-')).sort().map(f => join(ext, f, 'resources/native-binary/claude.exe')).filter(existsSync).at(-1) } catch { return undefined } })()

/** Una llamada suelta a Claude, sin ventana y sin dejar sesión. Devuelve los sucesos y, de paso, los límites de uso que trae cada respuesta. */
export function ask(prompt, { tools = [], cwd, onLimits }) {
  return new Promise((ok, no) => {
    const bin = exe(); if (!bin) return no(Error('No encuentro Claude Code en este ordenador'))
    const c = spawn(bin, ['-p', '--model', 'haiku', '--effort', 'low', '--setting-sources', 'project', '--no-session-persistence', '--output-format', 'stream-json', '--verbose', '--tools', tools.length ? 'ToolSearch,Read' : '', ...(tools.length ? ['--allowedTools', tools.map(t => TOOL + t).join(',')] : ['--strict-mcp-config'])], { cwd, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] })
    let out = '', err = ''; const t = setTimeout(() => c.kill(), 240000)
    c.stdout.setEncoding('utf8').on('data', d => out += d); c.stderr.setEncoding('utf8').on('data', d => err += d); c.on('error', no)
    c.on('close', () => {
      clearTimeout(t); const ev = out.split('\n').filter(Boolean).flatMap(l => { try { return [JSON.parse(l)] } catch { return [] } })
      const lim = ev.filter(e => e.type === 'rate_limit_event').at(-1)?.rate_limit_info?.unifiedWindows; if (lim) onLimits?.(lim)
      const end = ev.find(e => e.type === 'result'); if (!end || end.is_error) return no(Error(`Claude no ha contestado bien: ${String(end?.result ?? err ?? '').slice(0, 200) || 'sin detalle'}`)); ok(ev)
    })
    c.stdin.end(prompt)
  })
}
/** El conector tarda a veces en engancharse y Claude contesta sin haber llamado a la herramienta. Solo entonces se repite: si llegó a llamarla, no, para no escribir dos veces. */
async function call(tool, prompt, opt) {
  const p = `${prompt}\n\nSi la herramienta no aparece, búscala con ToolSearch (select:${TOOL}${tool}); el conector puede tardar unos segundos, así que repite la búsqueda hasta seis veces antes de rendirte.`
  for (let i = 0; i < 4; i++) { const ev = await ask(p, { ...opt, tools: [tool] }); if (ev.some(e => e.type === 'assistant' && e.message?.content?.some?.(c => c.type === 'tool_use' && c.name === TOOL + tool))) return ev; await new Promise(ok => setTimeout(ok, 3000)) }
  throw Error('Claude no consigue conectar con Claude Docs; prueba dentro de un rato')
}
/** Todos los textos que hay dentro de un suceso. */
const texts = x => typeof x === 'string' ? [x] : x && typeof x === 'object' ? Object.values(x).flatMap(texts) : []
const results = ev => ev.filter(e => e.type === 'user').flatMap(texts)

const plain = x => x.replace(/<date [^>]*value='([^']*)'[^>]*\/>/g, '$1').replace(/<\/paragraph>/g, ' ').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
/** Del XML del documento a filas. Los identificadores cortos («.12») toman el prefijo del último completo. */
export function parse(xml) {
  let pre = ''; xml = xml.replace(/(<\w+ )id='([^']*)'/g, (_, a, id) => { if (id.startsWith('.')) return `${a}id='${pre}${id}'`; pre = id.slice(0, id.lastIndexOf('.')); return `${a}id='${id}'` })
  const rev = +xml.match(/<doc [^>]*rev='(\d+)'/)[1], out = { rev, tables: {} }; let name = ''
  for (const m of xml.matchAll(/<paragraph [^>]*heading='\d'[^>]*>(.*?)<\/paragraph>|<table id='([^']+)'[^>]*>(.*?)<\/table>/gs)) {
    if (m[1] !== undefined) { name = plain(m[1]); continue }
    out.tables[name] = { id: m[2], rows: [...m[3].matchAll(/<row id='([^']+)'[^>]*>(.*?)<\/row>/gs)].filter(r => !r[2].includes("header='true'")).map(r => ({ id: r[1], cells: [...r[2].matchAll(/<cell [^>]*>(.*?)<\/cell>/gs)].map(c => { const p = c[1].match(/<paragraph id='([^']+)'[^>]*? h='([^']+)'/), d = c[1].match(/<dropdown [^>]*enum='([^']+)'/); return { text: plain(c[1]), p: p?.[1], h: p?.[2], enum: d?.[1], images: (c[1].match(/<media /g) ?? []).length } }) })) }
  }
  return out
}
export async function read(conf, opt) {
  const ev = await call('read', `Usa la herramienta ${TOOL}read una sola vez, con ref {"object":"node","id":"${conf.node}"} y container {"kind":"project","id":"${conf.project}"}. No copies ni resumas el resultado: contesta solo «listo».`, opt)
  for (const s of results(ev)) for (const c of [s, ...(() => { try { return texts(JSON.parse(s)) } catch { return [] } })()]) { const i = c.indexOf('<doc '), j = c.lastIndexOf('</doc>'); if (i >= 0 && j > i && !c.slice(0, i).includes('"xml"')) return parse(c.slice(i, j + 6)) }
  // el resultado largo llega como JSON seguido de otro texto: se extrae solo el campo xml
  for (const s of results(ev)) { const m = s.match(/"xml":("(?:[^"\\]|\\.)*")/s); if (m) { const x = JSON.parse(m[1]); if (x.includes('</doc>')) return parse(x) } }
  throw Error('Claude no ha podido leer el documento; vuelve a intentarlo')
}

const chip = (e, i) => ({ type: 'dropdown', enum: e, index: i }), cell = c => ({ type: 'cell', content: [{ type: 'paragraph', content: typeof c === 'string' ? (c ? [{ type: 'text', text: c }] : []) : [c] }] })
/** Los cambios que hacen falta en «Repartido» para que diga lo que dice git. `want`: [{ n, what, model, enc, state }]. */
export function changes(doc, want, states) {
  const t = doc.tables.Repartido, ops = [], e = t.rows.map(r => r.cells[5]?.enum).find(Boolean)
  for (const w of want) {
    const r = w.row && t.rows.find(x => x.id === w.row), i = states.indexOf(w.state); if (i < 0) continue
    if (!r) { if (!w.row) ops.push({ op: 'insert', target: { kind: 'blocks', ids: [t.id] }, side: 'end', source: { as: 'blocks', from: { kind: 'inline', content: [{ type: 'row', content: [w.n, w.what, 'Codex (Claude revisa)', w.model, w.enc, chip(e, i)].map(cell) }] } } }); continue }
    const c = r.cells[5], k = r.cells[4]
    if (c?.p && c.text !== w.state) ops.push({ op: 'replace', target: { kind: 'blocks', ids: [c.p] }, ifHash: c.h, ifRev: doc.rev, with: { as: 'markdown', blocks: { s: chip(e, i) }, from: { kind: 'inline', content: '<?claude block s?>' } } })
    if (k?.p && w.enc && k.text !== w.enc) ops.push({ op: 'replace', target: { kind: 'blocks', ids: [k.p] }, ifHash: k.h, ifRev: doc.rev, with: { as: 'text', from: { kind: 'inline', content: w.enc } } })
  }
  return ops
}
export async function write(conf, ops, opt) {
  for (let i = 0; i < ops.length; i += 12) {
    const ev = await call('update', `Llama una sola vez a ${TOOL}update con exactamente estos argumentos, sin cambiar nada, y contesta solo «listo»:\n${JSON.stringify({ ref: { object: 'node', id: conf.node }, engine: 'prose', container: { kind: 'project', id: conf.project }, payload: { ops: ops.slice(i, i + 12) } })}`, opt)
    const r = results(ev).join('\n'); writeFileSync(join(opt.cwd, 'panel-doc-ultimo.txt'), r)
    if (!/"rev":\s*\d+/.test(r) || /"verdict":\s*"(?!allow)/.test(r)) throw Error(`El documento no ha aceptado los cambios: ${r.match(/"(?:message|reason|code)":\s*"([^"]+)"/)?.[1] ?? 'sin detalle'}`)
  }
}
export const loadConf = p => { try { return JSON.parse(readFileSync(p, 'utf8')) } catch { return null } }
