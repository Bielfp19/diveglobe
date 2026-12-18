// Panel de los agentes: qué hace Codex, qué hay en segundo plano y los mandos para gobernarlo. Solo en este ordenador (127.0.0.1).
// Arrancar: scripts/equipo/panel/panel.cmd (o `node scripts/equipo/panel/server.mjs`) y abrir http://127.0.0.1:4170
// Lee los registros de Codex (~/.codex/sessions), los de Claude Code (~/.claude/projects), data/cache, git y los procesos. No guarda nada fuera de data/cache.
import { createServer } from 'node:http'
import { execFile, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { closeSync, existsSync, fstatSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url)), repo = resolve(here, '../../..'), cache = join(repo, 'data/cache'), docs = join(repo, 'docs/equipo')
const PORT = +(process.env.PANEL_PORT || 4170), TOKEN = randomBytes(18).toString('hex'), DAYS = 3
const codexHome = join(homedir(), '.codex'), claudeHome = join(homedir(), '.claude/projects', repo.replace(/[^a-zA-Z0-9]/g, '-').replace(/^[A-Z]/, c => c.toLowerCase()))
const MODELS = ['gpt-6-luna', 'gpt-6.1-terra', 'gpt-6.2-sol', 'gpt-6.3-astra'], EFFORTS = ['low', 'medium', 'high']
mkdirSync(cache, { recursive: true })

const run = (cmd, args, opt = {}) => new Promise(ok => execFile(cmd, args, { cwd: repo, maxBuffer: 3e7, windowsHide: true, timeout: 20000, ...opt }, (e, out) => ok(e && !out ? '' : String(out))))
const git = (...a) => run('git', a)
const text = p => { try { return readFileSync(p, 'utf8').replace(/^\uFEFF/, '') } catch { return '' } }
const ls = p => { try { return readdirSync(p) } catch { return [] } }
const mtime = p => { try { return statSync(p).mtimeMs } catch { return 0 } }
const cut = (s, n) => s.length > n ? `${s.slice(0, n / 2)}\n… (${s.length - n} caracteres más) …\n${s.slice(-n / 2)}` : s
/** Guarda un resultado unos segundos: varias pestañas no multiplican el trabajo. */
const memo = (ms, f) => { let at = 0, p; return (force) => { if (force || Date.now() - at > ms) { at = Date.now(); p = f() } return p } }
/** Lee solo las líneas nuevas de un registro que crece. */
function fresh(path, from) {
  const fd = openSync(path, 'r')
  try { const size = fstatSync(fd).size; if (size <= from) return { lines: [], to: from }; const b = Buffer.alloc(size - from); readSync(fd, b, 0, b.length, from); const end = b.lastIndexOf(10); return end < 0 ? { lines: [], to: from } : { lines: b.subarray(0, end).toString('utf8').split('\n'), to: from + end + 1 } } finally { closeSync(fd) }
}

// ───────────── hilos de Codex ─────────────
const threads = new Map()
const isCode = p => /^(src|tests|scripts|supabase|public)\//.test(p)
function eat(t, d) {
  const p = d.payload ?? {}, at = Date.parse(d.timestamp), push = e => t.events.push({ n: t.events.length, at, ...e })
  if (at) t.last = at
  const turn = t.turns.at(-1); if (turn && t.open) { turn.b = at; turn.tokens = (t.tokens?.total ?? 0) - turn.from }
  if (d.type === 'session_meta') { t.id = p.id; t.start = Date.parse(p.timestamp) || at; t.source = p.source === 'exec' ? 'lanzador' : typeof p.source === 'string' ? p.source : 'subagente'; t.cwd = p.cwd; t.branch = p.git?.branch }
  else if (p.type === 'thread_settings_applied') t.model = p.thread_settings?.model ?? t.model
  else if (p.type === 'configuration_update') t.effort = p.reasoning?.effort ?? t.effort
  else if (p.type === 'task_started') { t.open = true; t.error = null; t.turns.push({ a: at, from: t.tokens?.total ?? 0 }) }
  else if (p.type === 'task_complete') { t.open = false; t.end = at; if (p.last_agent_message) t.final = p.last_agent_message; push({ k: 'fin', text: p.last_agent_message ?? '' }) }
  else if (p.type === 'turn_aborted') { t.open = false; t.end = at; t.cutoff = true; push({ k: 'error', text: `Interrumpido: ${p.reason ?? ''}` }) }
  else if (p.type === 'error' || p.type === 'stream_error') { t.error = p.message ?? 'Error'; push({ k: 'error', text: t.error }) }
  else if (p.type === 'token_count') { const u = p.info?.total_token_usage; if (u) t.tokens = { total: u.total_tokens, cached: u.cached_input_tokens, out: u.output_tokens, fresh: u.input_tokens - u.cached_input_tokens }; if (p.rate_limits?.primary) t.limits = { at, ...p.rate_limits } }
  else if (p.type === 'item_completed') {
    const i = p.item, said = (i.content ?? []).map?.(c => c.text ?? '').join('\n') ?? ''
    if (i.type === 'UserMessage') { t.ask ??= said; push({ k: 'orden', text: cut(said, 4000) }) }
    else if (i.type === 'AgentMessage') { t.says = said; if (i.phase === 'commentary' || !i.phase) push({ k: 'dice', text: said }) }
    else if (i.type === 'CommandExecution') { t.cmds++; const c = Array.isArray(i.command) ? i.command.at(-1) : String(i.command), s = i.duration ? i.duration.secs + i.duration.nanos / 1e9 : 0; if (i.exit_code) t.fails++; push({ k: 'orden-consola', text: cut(c, 3000), out: cut(i.aggregated_output ?? '', 5000), code: i.exit_code, secs: Math.round(s * 10) / 10 }) }
    else if (i.type === 'FileChange') { const root = t.cwd.replace(/\\/g, '/') + '/', files = Object.entries(i.changes ?? {}).map(([f, c]) => { const path = f.replace(/\\/g, '/').replace(root, ''), diff = c.unified_diff ?? c.content ?? ''; t.files.add(path); return { path, type: c.type, diff: cut(diff, 7000) } }); push({ k: 'cambia', files }) }
    else if (i.type !== 'Reasoning') push({ k: 'otro', text: i.type })
  }
}
function scan() {
  const mine = basename(repo).toLowerCase()
  for (let k = 0; k < DAYS; k++) {
    const d = new Date(Date.now() - k * 864e5), dir = join(codexHome, 'sessions', String(d.getFullYear()), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0'))
    for (const f of ls(dir)) {
      if (!f.endsWith('.jsonl')) continue
      const path = join(dir, f); let t = threads.get(path)
      if (!t) threads.set(path, t = { path, pos: 0, events: [], files: new Set(), turns: [], cmds: 0, fails: 0, skip: false })
      if (t.skip) continue
      try { const { lines, to } = fresh(path, t.pos); t.pos = to; for (const l of lines) if (l.trim()) { try { eat(t, JSON.parse(l)) } catch { /* línea rara */ } if (t.cwd && !t.cwd.toLowerCase().includes(mine)) { t.skip = true; t.events = []; break } } } catch { /* aún lo escriben */ }
    }
  }
}
/** Los commits del lanzador: dicen de verdad qué tocó cada llamada (Codex edita a menudo por consola y su registro no lo cuenta). */
const commits = memo(15000, async () => (await git('log', '--branches=codex/*', `--since=${DAYS + 1}.days`, '--grep=^Codex, encargo', '--name-only', '--format=%x01%ct|%s')).split('\x01').filter(Boolean).map(x => { const [h, ...f] = x.trim().split('\n'), [at, s] = h.split('|'); return { at: at * 1000, enc: s.match(/encargo ([\w-]+)/)?.[1], files: f.filter(Boolean) } }))
function summary(t, procs, names, open, made) {
  const m = t.ask?.match(/encargos\/([\w-]+)\.md/), step = t.ask?.match(/SOLO el apartado (\S+) del/)?.[1]
  const alive = t.open && (t.source === 'lanzador' ? procs.some(p => p.kind === 'codex' && (!m || p.enc === m[1])) || Date.now() - t.last < 6e4 : open.has(t.id))
  const done = t.source === 'lanzador' && t.end && made.find(c => c.enc === m?.[1] && c.at >= t.end - 5000 && c.at < t.end + 9e4)
  const files = new Set([...t.files, ...(done ? done.files : [])]), code = [...files].filter(isCode).length
  return { id: t.id, enc: m?.[1], step, name: names.get(t.id), source: t.source, model: t.model, effort: t.effort, branch: t.branch, tree: basename(t.cwd ?? ''), start: t.start, last: t.last, end: t.end, turns: t.turns, secs: Math.round(t.turns.reduce((s, x, i) => s + ((alive && i === t.turns.length - 1 ? Date.now() : x.b ?? x.a) - x.a), 0) / 1000), tokens: t.tokens, cmds: t.cmds, fails: t.fails, files: files.size, code, says: alive ? t.says : t.final ?? t.says, error: t.error, n: t.events.length,
    window: open.has(t.id), state: alive ? 'trabajando' : t.error && !t.final ? 'error' : t.open || t.cutoff ? 'cortado' : t.source === 'lanzador' && !code && m?.[1] !== '011-auditoria' ? 'vacio' : 'hecho' }
}

// ───────────── procesos ─────────────
const PORTS = { 4180: 'Tu copia privada', 54321: 'Cuentas de tu copia privada', 4191: 'Copia sin nube (Claude)', 4183: 'Copia con nube (Claude)', 54329: 'Cuentas de prueba (Claude)' }
const portName = n => PORTS[n] ?? (/^42|^544/.test(n) ? 'Servidor de pruebas de Codex' : 'Servidor')
const PS = `[Console]::OutputEncoding=[Text.Encoding]::UTF8; ConvertTo-Json -Compress @(Get-CimInstance Win32_Process -Filter "Name='bash.exe' or Name='node.exe' or Name='codex.exe'" | % { [pscustomobject]@{ pid=$_.ProcessId; up=$_.ParentProcessId; name=$_.Name; at=[DateTimeOffset]::new($_.CreationDate).ToUnixTimeMilliseconds(); cmd=$_.CommandLine } })`
const processes = memo(7000, async () => {
  let l; try { l = JSON.parse(await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', PS])) } catch { return [] }
  const out = []
  for (const p of l) {
    const c = p.cmd ?? '', add = x => out.push({ pid: p.pid, at: p.at, ...x })
    if (p.pid === process.pid || /npx-cli|[\\/]npx"/.test(c)) continue
    if (p.name === 'codex.exe') { if (/\sexec\s/.test(c)) { const enc = c.match(/encargos\/([\w-]+)\.md/)?.[1]; add({ kind: 'codex', title: `Codex · ${enc ?? 'sin ficha'}`, enc }) } else if (/openai\.chatgpt/.test(c)) add({ kind: 'ventana', title: 'Codex en una ventana de VS Code' }); continue }
    if (p.name === 'bash.exe') { const q = c.match(/data[\\/]cache[\\/]([\w-]+\.sh)"?\s*$/); if (q) add({ kind: 'cola', title: text(join(cache, q[1].replace('.sh', '.txt'))).trim() || `Cola ${q[1]}`, file: q[1] }); else if (/claude/i.test(c)) add({ kind: 'consola' }); continue }
    const port = c.match(/--port[ =](\d+)/)?.[1] ?? c.match(/server\.ts"?\s+(\d+)/)?.[1]
    if (port && /vite|server\.ts/.test(c)) add({ kind: 'servidor', title: portName(port), port: +port, codex: /^42|^544/.test(port), dir: c.match(/--outDir\s+(\S+)/)?.[1] })
    else if (/tests[\\/]browser[\\/]/.test(c)) add({ kind: 'prueba', title: `Prueba ${c.match(/browser[\\/]([\w-]+)/)?.[1]}` })
    else if (/vitest/.test(c) && !/forks|worker/.test(c)) add({ kind: 'prueba', title: 'Pruebas unitarias' })
  }
  return out.sort((a, b) => b.at - a.at)
})

// ───────────── tareas de Claude ─────────────
const sessions = new Map()
/** Abierta de verdad: es de la última sesión y la consola que se abrió con ella sigue viva. */
function claudeTasks(procs) {
  const files = ls(claudeHome).filter(f => f.endsWith('.jsonl')).map(f => join(claudeHome, f)).filter(f => Date.now() - mtime(f) < 2 * 864e5)
  for (const f of files) {
    let s = sessions.get(f); if (!s) sessions.set(f, s = { pos: 0, calls: new Map(), tasks: new Map() })
    const { lines, to } = fresh(f, s.pos); s.pos = to
    for (const l of lines) {
      const bg = l.includes('run_in_background') || l.includes('"Monitor"') || l.includes('backgroundTaskId') || l.includes('taskId'), note = l.includes('<task-notification>')
      if (!bg && !note) continue
      let d; try { d = JSON.parse(l) } catch { continue }
      const at = Date.parse(d.timestamp), c = Array.isArray(d.message?.content) ? d.message.content : []
      for (const x of c) if (x.type === 'tool_use' && (x.input?.run_in_background || x.name === 'Monitor')) s.calls.set(x.id, { from: at, title: x.input.description ?? x.input.prompt?.slice(0, 80) ?? '', cmd: x.input.command ?? '', tool: x.name })
      const r = d.toolUseResult, id = r?.backgroundTaskId ?? r?.taskId, call = c.map(x => s.calls.get(x.tool_use_id)).find(Boolean)
      if (id && call) s.tasks.set(id, { id, at, ...call, out: r.backgroundOutputPath, state: 'abierta' })
      if (note) for (const m of l.matchAll(/<task-id>(\w+)<\/task-id>(.*?)<\/task-notification>/g)) { const t = s.tasks.get(m[1]); if (!t) continue; const st = m[2].match(/<status>(\w+)<\/status>/)?.[1]; if (st) { t.state = st === 'completed' ? 'terminada' : 'fallida'; t.end = at } else if (/Monitor expired/.test(m[2])) { t.state = 'terminada'; t.end = at } }
    }
  }
  const all = [...sessions.values()].flatMap(s => [...s.tasks.values()]).sort((a, b) => b.at - a.at)
  const alive = t => /^(Bash|PowerShell|Monitor)$/.test(t.tool) ? procs.some(p => p.kind === 'consola' && p.at > t.from - 2000 && p.at < t.at + 3000) : Date.now() - t.at < 6 * 36e5
  const now = all.filter(t => t.state === 'abierta' && alive(t))
  return { open: now, done: all.filter(t => t.state !== 'abierta').slice(0, 12), all }
}
/** Título que se entiende cuando la tarea no trae descripción. */
const taskTitle = t => t.title || (/vite preview/.test(t.cmd) ? `Servidor web ${t.cmd.match(/--port (\d+)/)?.[1] ?? ''}` : /server\.ts/.test(t.cmd) ? `Servidor de cuentas ${t.cmd.match(/server\.ts (\d+)/)?.[1] ?? ''}` : /cache\/([\w-]+\.sh)/.test(t.cmd) ? `Cola ${t.cmd.match(/cache\/([\w-]+\.sh)/)[1]}` : /while|until/.test(t.cmd) ? 'Vigilancia a la espera' : t.cmd.replace(/^cd "[^"]+"\s*(&&|;)\s*/, '').slice(0, 70))

// ───────────── encargos, git y documentos ─────────────
const board = memo(12000, async () => {
  const [refs, trees, ahead, head] = await Promise.all([git('for-each-ref', 'refs/heads/codex', '--format=%(refname:short)|%(objectname:short)|%(committerdate:unix)|%(ahead-behind:nube)|%(contents:subject)'), git('worktree', 'list', '--porcelain'), git('rev-list', '--count', 'origin/main..nube'), git('log', '-1', '--format=%h|%ct|%s', 'nube')])
  const by = new Map(refs.split('\n').filter(Boolean).map(l => { const [b, h, at, ab, ...s] = l.split('|'); return [b.replace('codex/', ''), { hash: h, at: at * 1000, ahead: +ab.split(' ')[0], subject: s.join('|') }] }))
  const list = ls(join(docs, 'encargos')).filter(f => /^\d{3}-[\w-]+\.md$/.test(f)).map(f => { const id = f.slice(0, -3), md = text(join(docs, 'encargos', f)); return { id, title: (md.match(/^# (.+)$/m)?.[1] ?? id).replace(/^\d+ · /, ''), ask: md.match(/\*\*Origen:\*\* (.+)/)?.[1] ?? '', note: md.match(/\*\*Estado:\*\* (.+)/)?.[1] ?? '', steps: [...text(join(docs, 'encargos', `${id}.aclara.md`)).matchAll(/(?:apartado |^- \*\*)([A-Z]|\d{1,2})(?=[).*\s])/gmi)].map(m => m[1].toUpperCase()).filter((x, i, a) => a.indexOf(x) === i), branch: by.get(id) } }).reverse()
  const [hash, at, subject] = head.trim().split('|')
  return { list, ahead: +ahead || 0, nube: { hash, at: at * 1000, subject }, trees: trees.split('\n\n').filter(Boolean).map(x => ({ dir: basename(x.match(/worktree (.+)/)?.[1] ?? ''), branch: x.match(/branch refs\/heads\/(.+)/)?.[1] ?? '—' })) }
})
const ENL = join(cache, 'ENLACES.md')
const links = () => [...text(ENL).matchAll(/\*\*([^*]+?):\*\* (https?:\/\/\S+)/g)].map(m => ({ name: m[1].replace(/\s*\(.+\)/, ''), url: m[2] }))
const ping = async url => { try { const r = await fetch(url, { signal: AbortSignal.timeout(5000) }); return r.status } catch { return 0 } }
const copy = memo(25000, async () => {
  const url = links().find(l => /privada/i.test(l.name))?.url, built = mtime(join(cache, 'mostra2/index.html'))
  const [web, acc, out, behind] = await Promise.all([ping('http://127.0.0.1:4180/diveglobe/'), ping('http://127.0.0.1:54321/'), url ? ping(url) : 0, built ? git('rev-list', '--count', `--since=${Math.floor(built / 1000)}`, 'nube', '--', 'src', 'public') : '0'])
  return { url, built, behind: +behind || 0, web: web === 200, accounts: acc > 0, out: out === 200 }
})
const DOCS = { tablero: join(docs, 'TABLERO.md'), decisiones: join(docs, 'DECISIONES.md'), mapa: join(docs, 'MAPA.md'), reglas: join(repo, 'AGENTS.md'), claude: join(repo, 'CLAUDE.md'), enlaces: ENL, comentarios: join(docs, 'COMENTARIOS.md'), archivo: join(docs, 'archivo/resultados-2026-12.md'), auditoria: join(repo, '../DiveGlobe-codex2/data/cache/auditoria-2026-12.md') }

// ───────────── cola y mandos ─────────────
const QUEUE = join(cache, 'panel-cola.json'), PAUSE = join(cache, 'PAUSA')
let queue = []; try { queue = JSON.parse(text(QUEUE) || '[]') } catch { /* cola vacía */ }
const keep = () => writeFileSync(QUEUE, JSON.stringify(queue, null, 1))
const alerts = () => ls(cache).filter(f => f.startsWith('ALERTA-')).map(f => ({ file: f, text: text(join(cache, f)).trim(), at: mtime(join(cache, f)) }))
const locks = () => ls(cache).filter(f => f.startsWith('codex-activo-')).map(f => f.slice(13))
let child = null
const bash = [process.env.ProgramFiles, process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'Programs')].filter(Boolean).map(p => join(p, 'Git/bin/bash.exe')).find(existsSync) ?? 'bash'
async function dispatch() {
  if (child || !queue.length || existsSync(PAUSE) || alerts().length || locks().length) return
  const i = queue.findIndex(q => !q.after || q.after <= Date.now()); if (i < 0) return
  if ((await processes(true)).some(p => p.kind === 'codex') || child) return
  const [q] = queue.splice(i, 1); keep()
  // «w» y no «a»: Git Bash no puede escribir en un archivo que Node abre para añadir, y el lanzador moriría antes del commit
  const log = openSync(join(cache, `panel-${q.enc}.log`), 'w'), env = { ...process.env }; if (q.enc === '011-auditoria') env.CODEX_TREE = join(repo, '../DiveGlobe-codex2')
  rmSync(join(cache, `modelo-${q.enc}`), { force: true }) // manda lo elegido en el panel
  child = spawn(bash, ['scripts/equipo/codex.sh', `docs/equipo/encargos/${q.enc}.md`, q.effort, q.step, q.model], { cwd: repo, env, detached: true, windowsHide: true, stdio: ['ignore', log, log] })
  const end = why => { if (!child) return; child = null; closeSync(log); processes(true); if (why && !alerts().length) writeFileSync(join(cache, `ALERTA-${q.enc}-panel.txt`), `${q.enc}${q.step ? ` apartado ${q.step}` : ''}: el lanzador acabó mal (${why}); mira data/cache/panel-${q.enc}.log`) }
  child.once('exit', c => end(c === 0 ? '' : `código ${c}`)); child.once('error', e => end(e.message))
}
setInterval(() => dispatch().catch(console.error), 8000)

const ACTS = {
  pausa: ({ on }) => { if (on) writeFileSync(PAUSE, new Date().toISOString()); else rmSync(PAUSE, { force: true }) },
  alerta: ({ file }) => { const a = alerts().find(x => x.file === file); if (!a) throw Error('Esa alerta ya no está'); const d = join(cache, 'alertas-vistas'); mkdirSync(d, { recursive: true }); renameSync(join(cache, a.file), join(d, `${Date.now()}-${a.file}`)) },
  encolar: async ({ enc, step = '', model, effort, after }) => {
    if (!(await board()).list.some(e => e.id === enc)) throw Error('No existe ese encargo')
    if (!MODELS.includes(model) || !EFFORTS.includes(effort) || !/^\w{0,4}$/.test(step)) throw Error('Modelo, esfuerzo o apartado no válidos')
    let t; if (after) { const m = /^(\d\d):(\d\d)$/.exec(after); if (!m) throw Error('Hora no válida'); const d = new Date(); d.setHours(+m[1], +m[2], 0, 0); if (d < Date.now()) d.setDate(d.getDate() + 1); t = +d }
    queue.push({ id: randomBytes(4).toString('hex'), enc, step, model, effort, after: t, at: Date.now() }); keep(); await dispatch()
  },
  quitar: ({ id }) => { queue = queue.filter(q => q.id !== id); keep() },
  // solo se para lo que el panel reconoce como del proyecto, y mirándolo otra vez en ese momento
  parar: async ({ pid, at }) => {
    const p = (await processes(true)).find(x => x.pid === pid && x.at === at); if (!p || ['ventana', 'consola'].includes(p.kind)) throw Error('Ese proceso ya no está o no se puede parar desde aquí')
    if (p.kind === 'codex') writeFileSync(PAUSE, new Date().toISOString())
    await run('taskkill', ['/PID', String(p.pid), '/T', '/F']); await processes(true)
  },
}

async function state() {
  scan(); const procs = await processes(), names = new Map(text(join(codexHome, 'session_index.jsonl')).split('\n').filter(Boolean).map(l => { try { const d = JSON.parse(l); return [d.id, d.thread_name] } catch { return [] } }))
  const open = new Set(ls(join(codexHome, 'thread-writer-locks')).map(f => f.replace('.lock', '')))
  const made = await commits(), l = [...threads.values()].filter(t => t.id && !t.skip).map(t => summary(t, procs, names, open, made)).sort((a, b) => b.start - a.start)
  const limits = [...threads.values()].map(t => t.limits).filter(Boolean).sort((a, b) => b.at - a.at)[0], tasks = claudeTasks(procs), show = t => ({ id: t.id, at: t.at, end: t.end, state: t.state, title: taskTitle(t), cmd: t.cmd.slice(0, 1500) })
  const [b, c] = await Promise.all([board(), copy()])
  return { now: Date.now(), threads: l, limits, procs: procs.filter(p => p.kind !== 'consola').map(p => p.kind === 'cola' ? { ...p, script: text(join(cache, p.file)).slice(0, 4000) } : p), tasks: { open: tasks.open.map(show), done: tasks.done.map(show) }, alerts: alerts(), locks: locks(), paused: existsSync(PAUSE), queue, board: b, copy: c, links: links(), docs: Object.keys(DOCS).filter(k => existsSync(DOCS[k])), models: MODELS, efforts: EFFORTS }
}
async function sheet(id) {
  const e = (await board()).list.find(x => x.id === id); if (!e) return null
  const f = `docs/equipo/encargos/${id}.md`, own = e.branch ? await git('show', `codex/${id}:${f}`) : '', main = text(join(repo, f))
  const diff = e.branch?.ahead ? await git('diff', '--stat=110', `nube...codex/${id}`, '--', 'src', 'tests', 'scripts', 'supabase', 'public') : ''
  return { ...e, md: (own.length > main.length ? own : main).replace(/\uFEFF|\r/g, ''), extra: text(join(docs, 'encargos', `${id}.aclara.md`)), diff, commits: e.branch ? (await git('log', '-12', '--format=%h|%ct|%s', `codex/${id}`, '--grep', id)).split('\n').filter(Boolean).map(l => { const [h, at, ...s] = l.split('|'); return { h, at: at * 1000, s: s.join('|') } }) : [] }
}

const FONTS = { 'anybody.woff2': '@fontsource-variable/anybody/files/anybody-latin-standard-normal.woff2', 'archivo.woff2': '@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2' }
const HOSTS = new Set([`127.0.0.1:${PORT}`, `localhost:${PORT}`])
createServer(async (q, r) => {
  const u = new URL(q.url, 'http://x'), send = (code, body, type = 'application/json') => { r.writeHead(code, { 'Content-Type': `${type}; charset=utf-8`, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer' }); r.end(type === 'application/json' ? JSON.stringify(body) : body) }
  try {
    // otra web abierta en el navegador no puede leer ni mandar nada aquí
    if (!HOSTS.has(q.headers.host)) return send(403, { error: 'Host no permitido' })
    if (u.pathname === '/') return send(200, text(join(here, 'panel.html')).replace('__TOKEN__', TOKEN), 'text/html')
    if (u.pathname === '/panel.js' || u.pathname === '/panel.css') return send(200, text(join(here, u.pathname.slice(1))), u.pathname.endsWith('js') ? 'text/javascript' : 'text/css')
    const font = FONTS[u.pathname.slice(1)]; if (font) { r.writeHead(200, { 'Content-Type': 'font/woff2', 'Cache-Control': 'max-age=86400' }); return r.end(readFileSync(join(repo, 'node_modules', font))) }
    if (!u.pathname.startsWith('/api/')) return send(404, { error: 'No existe' })
    if (q.headers['x-panel'] !== TOKEN) return send(401, { error: 'El panel se ha reiniciado: recarga la página' })
    const id = u.searchParams.get('id')
    if (q.method === 'POST') { let b = ''; for await (const c of q) { b += c; if (b.length > 1e5) return send(413, {}) } const f = Object.hasOwn(ACTS, u.pathname.slice(5)) && ACTS[u.pathname.slice(5)]; if (!f) return send(404, { error: 'No existe' }); await f(JSON.parse(b || '{}')); return send(200, await state()) }
    if (u.pathname === '/api/estado') return send(200, await state())
    if (u.pathname === '/api/hilo') { scan(); const t = [...threads.values()].find(x => x.id === id); return t ? send(200, { events: t.events.slice(+u.searchParams.get('desde') || 0) }) : send(404, { error: 'No existe ese hilo' }) }
    if (u.pathname === '/api/encargo') { const s = await sheet(id); return s ? send(200, s) : send(404, { error: 'No existe ese encargo' }) }
    if (u.pathname === '/api/papel') return Object.hasOwn(DOCS, id ?? '') ? send(200, { md: text(DOCS[id]) }) : send(404, { error: 'No existe' })
    if (u.pathname === '/api/tarea') { const t = claudeTasks([]).all.find(x => x.id === id); return send(200, { out: t?.out ? text(t.out).slice(-6000) : '' }) }
    send(404, { error: 'No existe' })
  } catch (e) { if (q.method !== 'POST') console.error(e); send(400, { error: e.message }) }
}).on('error', e => { if (e.code === 'EADDRINUSE') { console.log(`El panel ya está abierto en http://127.0.0.1:${PORT}`); process.exit(0) } throw e }).listen(PORT, '127.0.0.1', () => console.log(`Panel de los agentes: http://127.0.0.1:${PORT}`))
