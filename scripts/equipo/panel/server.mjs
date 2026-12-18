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
import { ask, changes, loadConf, read as readDoc, write as writeDoc } from './doc.mjs'

const here = dirname(fileURLToPath(import.meta.url)), repo = resolve(here, '../../..'), cache = join(repo, 'data/cache'), docs = join(repo, 'docs/equipo')
const PORT = +(process.env.PANEL_PORT || 4170), TOKEN = randomBytes(18).toString('hex'), DAYS = 7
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
function fresh(path, from, max = 5e7) {
  const fd = openSync(path, 'r')
  try { const size = fstatSync(fd).size; if (size <= from) return { lines: [], to: from }; const b = Buffer.alloc(Math.min(max, size - from)); readSync(fd, b, 0, b.length, from); const end = b.lastIndexOf(10); return end < 0 ? { lines: [], to: from } : { lines: b.subarray(0, end).toString('utf8').split('\n'), to: from + end + 1 } } finally { closeSync(fd) }
}

// ───────────── hilos de Codex ─────────────
const threads = new Map()
const isCode = p => /^(src|tests|scripts|supabase|public)\//.test(p)
function eat(t, d) {
  const p = d.payload ?? {}, at = Date.parse(d.timestamp), push = e => t.events.push({ n: t.events.length, at, ...e })
  if (at) t.last = at
  const turn = t.turns.at(-1); if (turn && t.open) { turn.b = at; turn.tokens = (t.tokens?.total ?? 0) - turn.from; turn.net = (t.tokens ? t.tokens.fresh + t.tokens.out : 0) - turn.net0 }
  if (d.type === 'session_meta') { t.id = p.id; t.start = Date.parse(p.timestamp) || at; t.source = p.source === 'exec' ? 'lanzador' : typeof p.source === 'string' ? p.source : 'subagente'; t.cwd = p.cwd; t.branch = p.git?.branch }
  else if (p.type === 'thread_settings_applied') t.model = p.thread_settings?.model ?? t.model
  else if (p.type === 'configuration_update') t.effort = p.reasoning?.effort ?? t.effort
  else if (p.type === 'task_started') { t.open = true; t.error = null; t.turns.push({ a: at, from: t.tokens?.total ?? 0, net0: t.tokens ? t.tokens.fresh + t.tokens.out : 0 }) }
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
const isPlan = enc => /^- \*\*Tipo:\*\* plan/m.test(text(join(docs, 'encargos', `${enc}.md`)))
function summary(t, procs, names, open, made) {
  const m = t.ask?.match(/encargos\/(\d{3}-[\w-]+)\.md/), step = t.ask?.match(/SOLO el apartado (\S+) del/)?.[1]
  const alive = t.open && (t.source === 'lanzador' ? procs.some(p => p.kind === 'codex' && (p.hilo ? p.hilo === t.id : !m || p.enc === m[1])) || Date.now() - t.last < 6e4 : open.has(t.id))
  const done = t.source === 'lanzador' && t.end && made.filter(c => c.enc === m?.[1] && t.turns.some(u => c.at >= u.b - 5000 && c.at < u.b + 9e4))
  const files = new Set([...t.files, ...(done || []).flatMap(c => c.files)]), code = [...files].filter(isCode).length
  return { id: t.id, about: t.ask?.trim().split('\n')[0].slice(0, 90), enc: m?.[1], step, name: names.get(t.id), source: t.source, model: t.model, effort: t.effort, branch: t.branch, tree: basename(t.cwd ?? ''), start: t.start, last: t.last, end: t.end, turns: t.turns, secs: Math.round(t.turns.reduce((s, x, i) => s + ((alive && i === t.turns.length - 1 ? Date.now() : x.b ?? x.a) - x.a), 0) / 1000), tokens: t.tokens, cmds: t.cmds, fails: t.fails, files: files.size, code, says: alive ? t.says : t.final ?? t.says, error: t.error, n: t.events.length,
    window: open.has(t.id) && !(alive && t.source === 'lanzador'), state: alive ? 'trabajando' : t.error && !t.final ? 'error' : t.open || t.cutoff ? 'cortado' : t.source === 'lanzador' && !code && m && m[1] !== '011-auditoria' && !isPlan(m[1]) ? 'vacio' : 'hecho' }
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
    if (p.name === 'codex.exe') { if (/\sexec\s/.test(c)) { const enc = c.match(/encargos\/(\d{3}-[\w-]+)\.md/)?.[1]; const hilo = c.match(/\sresume\s.*?([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})/)?.[1]; add({ kind: 'codex', title: hilo ? 'Codex · contestando a tu mensaje' : `Codex · ${enc ?? 'fichas'}`, enc, hilo }) } else if (/openai\.chatgpt/.test(c)) add({ kind: 'ventana', title: 'Codex en una ventana de VS Code' }); continue }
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
  const names = (() => { try { return readdirSync(claudeHome, { recursive: true }) } catch { return [] } })(), files = names.filter(f => f.endsWith('.jsonl')).map(f => join(claudeHome, f)).filter(f => Date.now() - mtime(f) < DAYS * 864e5)
  for (const f of files) {
    let s = sessions.get(f); if (!s) sessions.set(f, s = { pos: 0, calls: new Map(), tasks: new Map(), use: new Map(), id: f.slice(claudeHome.length + 1).split(/[\\/.]/)[0], sub: /subagents/.test(f) })
    for (;;) { const { lines, to } = fresh(f, s.pos); if (to === s.pos) break; s.pos = to
    for (const l of lines) {
      if (!s.title && l.includes('"type":"ai-title"')) { try { s.title = JSON.parse(l).aiTitle } catch { /* sin título */ } }
      // cada respuesta sale en varias líneas con el mismo id: cuenta la última
      if (l.includes('"usage"') && l.includes('"type":"assistant"')) { try { const d = JSON.parse(l), u = d.message?.usage, at = Date.parse(d.timestamp); if (u && d.message.model !== '<synthetic>' && Date.now() - at < DAYS * 864e5) s.use.set(d.message.id, { at, model: d.message.model, in: (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0), read: u.cache_read_input_tokens ?? 0, out: u.output_tokens ?? 0 }) } catch { /* línea rara */ } }
      const bg = l.includes('run_in_background') || l.includes('"Monitor"') || l.includes('backgroundTaskId') || l.includes('taskId'), note = l.includes('<task-notification>')
      if (!bg && !note) continue
      let d; try { d = JSON.parse(l) } catch { continue }
      const at = Date.parse(d.timestamp), c = Array.isArray(d.message?.content) ? d.message.content : []
      for (const x of c) if (x.type === 'tool_use' && (x.input?.run_in_background || x.name === 'Monitor')) s.calls.set(x.id, { from: at, title: x.input.description ?? x.input.prompt?.slice(0, 80) ?? '', cmd: x.input.command ?? '', tool: x.name })
      const r = d.toolUseResult, id = r?.backgroundTaskId ?? r?.taskId, call = c.map(x => s.calls.get(x.tool_use_id)).find(Boolean)
      if (id && call) s.tasks.set(id, { id, at, ...call, out: r.backgroundOutputPath, state: 'abierta' })
      if (note) for (const m of l.matchAll(/<task-id>(\w+)<\/task-id>(.*?)<\/task-notification>/g)) { const t = s.tasks.get(m[1]); if (!t) continue; const st = m[2].match(/<status>(\w+)<\/status>/)?.[1]; if (st) { t.state = st === 'completed' ? 'terminada' : 'fallida'; t.end = at } else if (/Monitor expired/.test(m[2])) { t.state = 'terminada'; t.end = at } }
    } }
  }
  const all = [...sessions.values()].flatMap(s => [...s.tasks.values()]).sort((a, b) => b.at - a.at)
  const alive = t => /^(Bash|PowerShell|Monitor)$/.test(t.tool) ? procs.some(p => p.kind === 'consola' && p.at > t.from - 2000 && p.at < t.at + 3000) : Date.now() - t.at < 6 * 36e5
  const now = all.filter(t => t.state === 'abierta' && alive(t))
  return { open: now, done: all.filter(t => t.state !== 'abierta').slice(0, 12), all }
}
const sum = (o, u) => { o.n++; o.in += u.in; o.out += u.out; o.read += u.read; return o }, zero = () => ({ n: 0, in: 0, out: 0, read: 0 }), day = t => new Date(t).toLocaleDateString('sv')
/** Consumo de los últimos siete días en este proyecto. `in` es lo nuevo; lo releído de la caché va aparte porque casi no gasta. */
function accounts() {
  claudeTasks([]); const days = {}, models = {}, ses = {}; for (let i = DAYS - 1; i >= 0; i--) days[day(Date.now() - i * 864e5)] = { claude: zero(), codex: zero() }
  const put = (who, model, u) => { const d = day(u.at); if (!days[d]) return; sum(days[d][who], u); sum((models[`${who}|${model}`] ??= { who, model, today: zero(), ...zero() }), u); if (d === day(Date.now())) sum(models[`${who}|${model}`].today, u) }
  for (const s of sessions.values()) for (const u of s.use.values()) { put('claude', u.model, u); const x = ses[s.id] ??= { id: s.id, first: u.at, last: u.at, main: zero(), sub: zero() }; x.first = Math.min(x.first, u.at); x.last = Math.max(x.last, u.at); sum(s.sub ? x.sub : x.main, u); if (!s.sub && s.title) x.title = s.title }
  for (const t of threads.values()) if (!t.skip) for (const u of t.turns) put('codex', t.model, { at: u.a, in: u.net ?? 0, out: 0, read: (u.tokens ?? 0) - (u.net ?? 0) })
  return { days, models: Object.values(models).sort((a, b) => b.in + b.out - a.in - a.out), sessions: Object.values(ses).sort((a, b) => b.last - a.last) }
}
/** Lo último que se sabe del límite de Claude: lo que midió el panel o lo que guardó Claude Code. */
function claudeLimits() {
  let o; try { const c = JSON.parse(text(join(homedir(), '.claude.json'))).cachedUsageUtilization, w = x => ({ used: x.utilization, reset: Date.parse(x.resets_at) }); o = { at: c.fetchedAtMs, five: w(c.utilization.five_hour), week: w(c.utilization.seven_day) } } catch { /* no lo ha guardado */ }
  return [o, claudeLim].filter(Boolean).sort((a, b) => b.at - a.at)[0] ?? null
}
/** Título que se entiende cuando la tarea no trae descripción. */
const taskTitle = t => t.title || (/vite preview/.test(t.cmd) ? `Servidor web ${t.cmd.match(/--port (\d+)/)?.[1] ?? ''}` : /server\.ts/.test(t.cmd) ? `Servidor de cuentas ${t.cmd.match(/server\.ts (\d+)/)?.[1] ?? ''}` : /cache\/([\w-]+\.sh)/.test(t.cmd) ? `Cola ${t.cmd.match(/cache\/([\w-]+\.sh)/)[1]}` : /while|until/.test(t.cmd) ? 'Vigilancia a la espera' : t.cmd.replace(/^cd "[^"]+"\s*(&&|;)\s*/, '').slice(0, 70))

// ───────────── encargos, git y documentos ─────────────
/** «15 a 18» → 15, 16, 17, 18; «21, 25» → 21, 25. */
const nums = s => [...s.replace(/(\d+) a (\d+)/g, (_, a, b) => Array.from({ length: b - a + 1 }, (_, i) => +a + i).join(' ')).matchAll(/\b\d{1,3}\b/g)].map(m => +m[0])
const board = memo(12000, async () => {
  const [refs, trees, ahead, head, main] = await Promise.all([git('for-each-ref', 'refs/heads/codex', '--format=%(refname:short)|%(objectname:short)|%(committerdate:unix)|%(ahead-behind:nube)|%(contents:subject)'), git('worktree', 'list', '--porcelain'), git('rev-list', '--count', 'origin/main..nube'), git('log', '-1', '--format=%h|%ct|%s', 'nube'), git('for-each-ref', 'refs/heads/codex', '--merged=origin/main', '--format=%(refname:lstrip=3)')]), pub = new Set(main.split('\n').map(x => x.trim()))
  const by = new Map(refs.split('\n').filter(Boolean).map(l => { const [b, h, at, ab, ...s] = l.split('|'); return [b.replace('codex/', ''), { hash: h, at: at * 1000, ahead: +ab.split(' ')[0], subject: s.join('|') }] }))
  const list = ls(join(docs, 'encargos')).filter(f => /^\d{3}-[\w-]+\.md$/.test(f)).map(f => { const id = f.slice(0, -3), md = text(join(docs, 'encargos', f)); const name = (md.match(/^# (.+)$/m)?.[1] ?? id).replace(/^\d+ · /, '').trim(), mod = md.match(/(gpt-[\w.]+-(?:luna|terra|sol|astra))\W+(?:\([^)]*\)\W*)?(?:esfuerzo )?(bajo|medio|alto)/)
    return { id, title: name, rows: nums(name.match(/\(filas? ([^)]*)\)/)?.[1] ?? ''), plan: /^- \*\*Tipo:\*\* plan/m.test(md), model: mod?.[1], effort: { bajo: 'low', medio: 'medium', alto: 'high' }[mod?.[2]], live: pub.has(id), ask: md.match(/\*\*Origen:\*\* (.+)/)?.[1] ?? '', note: md.match(/\*\*Estado:\*\* (.+)/)?.[1] ?? '', steps: [...text(join(docs, 'encargos', `${id}.aclara.md`)).matchAll(/(?:apartado |^- \*\*)([A-Z]|\d{1,2})(?=[).*\s])/gmi)].map(m => m[1].toUpperCase()).filter((x, i, a) => a.indexOf(x) === i), branch: by.get(id) } }).reverse()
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
const TURN = join(cache, 'TURNO'), QUEUE = join(cache, 'panel-cola.json'), PAUSE = join(cache, 'PAUSA')
let queue = []; try { queue = JSON.parse(text(QUEUE) || '[]') } catch { /* cola vacía */ }
const keep = () => writeFileSync(QUEUE, JSON.stringify(queue, null, 1))
const alerts = () => ls(cache).filter(f => f.startsWith('ALERTA-')).map(f => ({ file: f, text: text(join(cache, f)).trim(), at: mtime(join(cache, f)) }))
const locks = () => ls(cache).filter(f => f.startsWith('codex-activo-')).map(f => f.slice(13))
let child = null, current = null
const bash = [process.env.ProgramFiles, process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'Programs')].filter(Boolean).map(p => join(p, 'Git/bin/bash.exe')).find(existsSync) ?? 'bash'
async function dispatch() {
  const due = q => !q.hold && (!q.after || q.after <= Date.now()), word = [...queue, current].some(q => /mensaje|pregunta/.test(q?.kind))
  if (word) writeFileSync(TURN, ''); else if (existsSync(TURN)) rmSync(TURN, { force: true })
  if (child || !queue.length || existsSync(PAUSE) || locks().length || full()) return
  // un mensaje pasa delante, y también con una alerta puesta: a menudo es la respuesta a ella
  const pick = () => { const i = queue.findIndex(q => /mensaje|pregunta/.test(q.kind) && due(q)); return i < 0 && !alerts().length ? queue.findIndex(due) : i }; if (pick() < 0) return
  if ((await processes(true)).some(p => p.kind === 'codex') || child) return
  const i = pick(); if (i < 0) return
  const [q] = queue.splice(i, 1); keep(); current = q
  if (q.kind === 'fichas') return cards(q)
  if (q.kind === 'pregunta') return answer(q)
  // «w» y no «a»: Git Bash no puede escribir en un archivo que Node abre para añadir, y el lanzador moriría antes del commit
  const log = openSync(join(cache, `panel-${q.enc}.log`), 'w'), env = { ...process.env, PANEL: '1' }; if (q.kind === 'mensaje') { const f = join(cache, `panel-mensaje-${q.id}.txt`).replace(/\\/g, '/'); writeFileSync(f, q.text); Object.assign(env, { CODEX_HILO: q.thread, CODEX_MENSAJE: f, CODEX_TREE: q.tree }) } if (q.enc === '011-auditoria') env.CODEX_TREE = join(repo, '../DiveGlobe-codex2')
  rmSync(join(cache, `modelo-${q.enc}`), { force: true }) // manda lo elegido en el panel
  child = spawn(bash, ['scripts/equipo/codex.sh', `docs/equipo/encargos/${q.enc}.md`, q.effort, q.step ?? '', q.model], { cwd: repo, env, detached: true, windowsHide: true, stdio: ['ignore', log, log] })
  const end = why => { if (!child) return; child = current = null; if (q.kind === 'mensaje') rmSync(join(cache, `panel-mensaje-${q.id}.txt`), { force: true }); closeSync(log); processes(true); if (why && !alerts().length) writeFileSync(join(cache, `ALERTA-${q.enc}-panel.txt`), `${q.enc}${q.step ? ` apartado ${q.step}` : ''}: el lanzador acabó mal (${why}); mira data/cache/panel-${q.enc}.log`) }
  child.once('exit', c => end(c === 0 ? '' : `código ${c}`)); child.once('error', e => end(e.message))
}
const newId = () => randomBytes(4).toString('hex')
const limitsNow = () => [...threads.values()].map(t => t.limits).filter(Boolean).sort((a, b) => b.at - a.at)[0]
/** Sin cupo no se lanza nada: una llamada cortada a medias sale más cara que esperar. */
const full = () => { const l = limitsNow(), on = (w, top) => w && w.used_percent >= top && w.resets_at * 1000 > Date.now(); return on(l?.primary, 92) || on(l?.secondary, 97) }
const codexExe = () => { const d = join(homedir(), '.vscode/extensions'); return ls(d).filter(f => f.startsWith('openai.chatgpt-')).sort().map(f => join(d, f, 'bin/windows-x86_64/codex.exe')).filter(existsSync).at(-1) ?? 'codex' }
/** Codex sin permiso para tocar archivos: para escribir fichas y contestar preguntas. */
const readOnly = (q, args, input) => new Promise((ok, no) => {
  const lock = join(cache, `codex-activo-${q.kind}`), log = openSync(join(cache, `panel-${q.kind}.log`), 'w'); writeFileSync(lock, `panel ${process.pid}`)
  child = spawn(codexExe(), ['exec', ...args], { cwd: q.tree && existsSync(q.tree) ? q.tree : repo, windowsHide: true, stdio: ['pipe', log, log] }); child.stdin.end(input)
  const end = e => { if (!child) return; child = current = null; closeSync(log); rmSync(lock, { force: true }); e ? no(e) : ok() }
  child.once('exit', c => end(c === 0 ? null : Error(`Codex acabó con código ${c}; mira data/cache/panel-${q.kind}.log`))); child.once('error', end)
})
for (const k of ['fichas', 'pregunta']) if (text(join(cache, `codex-activo-${k}`)).startsWith('panel')) rmSync(join(cache, `codex-activo-${k}`), { force: true })

// ───────────── «Errores y mejoras» ─────────────
const CONF = join(cache, 'panel-doc.json'), ERR = join(cache, 'panel-errores.json'), LIM = join(cache, 'panel-limites.json')
let errs = loadConf(ERR), claudeLim = loadConf(LIM), job = null
const onLimits = l => { claudeLim = { at: Date.now(), five: { used: l.five_hour?.utilization * 100, reset: l.five_hour?.resetsAt * 1000 }, week: { used: l.seven_day?.utilization * 100, reset: l.seven_day?.resetsAt * 1000 } }; writeFileSync(LIM, JSON.stringify(claudeLim)) }
function work(what, f) { if (job && !job.error) throw Error(`Espera un momento: ${job.what.toLowerCase()}`); job = { what, at: Date.now() }; f().then(() => job = null, e => { console.error(e); job = { what, error: e.message, at: Date.now() } }) }
const ORDER = ['Esperando tu respuesta', 'En curso', 'Encargado', 'Por revisar Claude', 'En tu copia privada', 'Publicado']
/** Estado de un encargo según la cola, los hilos y git, con los nombres del documento. */
function stage(e, l, c) {
  const q = queue.find(x => x.enc === e.id && x.kind === 'encargo')
  if (l.some(t => t.enc === e.id && t.state === 'trabajando')) return 'En curso'
  if (q) return q.hold ? 'Esperando tu respuesta' : 'Encargado'
  if (!e.branch) return 'Encargado'
  if (e.branch.ahead) return e.plan ? 'Esperando tu respuesta' : 'Por revisar Claude'
  return e.live ? 'Publicado' : c.behind ? 'Por revisar Claude' : 'En tu copia privada'
}
const least = s => ORDER[Math.min(...s.map(x => ORDER.indexOf(x)))]
function errors(b, l, c) {
  if (!errs) return null
  const rep = errs.doc.tables.Repartido?.rows ?? []
  const rows = (errs.doc.tables['Por revisar']?.rows ?? []).filter(r => r.cells[1]?.text || r.cells[2]?.text || r.cells[3]?.text).map(r => {
    const n = parseInt(r.cells[0].text), col = rep.filter(x => nums(x.cells[0].text).includes(n)).flatMap(x => x.cells[4].text.match(/\b\d{3}\b/g) ?? []), list = b.list.filter(e => e.rows.includes(n) || (!b.list.some(x => x.rows.includes(n)) && col.includes(e.id.slice(0, 3))))
    const ask = [...queue, current].find(q => q?.kind === 'fichas' && q.rows.some(x => x.n === n))
    return { n, where: r.cells[1].text, what: r.cells[2].text, want: r.cells[3].text, images: r.cells.reduce((s, x) => s + x.images, 0), kind: r.cells[5]?.text, encs: list.map(e => e.id), state: list.length ? least(list.map(e => stage(e, l, c))) : ask ? 'Codex escribe la ficha' : 'Sin repartir', idle: list.filter(e => !e.branch && !queue.some(q => q.enc === e.id)).map(e => e.id) }
  })
  return { at: errs.at, rows }
}
const picture = async () => { scan(); const p = await processes(), made = await commits(), open = new Set(ls(join(codexHome, 'thread-writer-locks')).map(f => f.replace('.lock', ''))); return [...threads.values()].filter(t => t.id && !t.skip).map(t => summary(t, p, new Map(), open, made)) }
async function sync() {
  const conf = loadConf(CONF); if (!conf) throw Error('Falta data/cache/panel-doc.json, con el documento que hay que leer')
  const load = async () => { errs = { at: Date.now(), doc: await readDoc(conf, { cwd: cache, onLimits }) }; writeFileSync(ERR, JSON.stringify(errs)) }
  await load()
  const ops = await pending(conf); if (!ops.length) return
  await writeDoc(conf, ops, { cwd: cache, onLimits }); await load()
  // se vuelve a leer: lo que diga Claude no basta para darlo por escrito
  if ((await pending(conf)).length) throw Error('El documento no ha quedado como debía; vuelve a actualizar')
}
/** Lo que le falta al documento para decir lo que dice git. */
async function pending(conf) {
  const b = await board(true), l = await picture(), c = await copy(), rep = errs.doc.tables.Repartido.rows, want = [], seen = new Set()
  for (const r of rep) {
    const ns = nums(r.cells[0].text), col = r.cells[4].text.match(/\b\d{3}\b/g), list = b.list.filter(e => col ? col.includes(e.id.slice(0, 3)) : e.rows.some(n => ns.includes(n))); for (const n of ns) seen.add(n)
    if (list.length && !list.some(e => e.id === '011-auditoria')) want.push({ row: r.id, enc: list.map(e => e.id.slice(0, 3)).join(', '), state: least(list.map(e => stage(e, l, c))) })
  }
  const known = new Set(errs.doc.tables['Por revisar'].rows.map(r => parseInt(r.cells[0].text)))
  for (const e of [...b.list].reverse()) { const ns = e.rows.filter(n => known.has(n) && !seen.has(n)); if (ns.length) want.push({ n: ns.join(', '), what: e.title.replace(/ \(filas? .*\)$/, ''), model: e.model ? `${e.model}, ${{ low: 'bajo', medium: 'medio', high: 'alto' }[e.effort]}` : '', enc: e.id.slice(0, 3), state: stage(e, l, c) }) }
  return changes(errs.doc, want, conf.estados)
}
const pricey = m => /sol|astra/.test(m ?? '')
const enqueue = e => { if (queue.some(q => q.kind === 'encargo' && q.enc === e.id)) return; const model = e.model ?? 'gpt-6.1-terra'; queue.push({ id: newId(), kind: 'encargo', enc: e.id, step: '', model, effort: e.effort ?? 'medium', hold: pricey(model) || undefined, at: Date.now() }) }
/** Todo lo pendiente a la cola: lo que ya tiene ficha, directo; lo nuevo pasa antes por Codex, que escribe las fichas. */
async function queueAll(n) {
  await sync(); const b = await board(true), rows = errors(b, await picture(), await copy()).rows.filter(r => !n || r.n === n)
  for (const id of new Set(rows.flatMap(r => r.idle))) enqueue(b.list.find(e => e.id === id))
  const fresh = rows.filter(r => r.state === 'Sin repartir' && Number.isInteger(r.n)); if (fresh.length) queue.push({ id: newId(), kind: 'fichas', rows: fresh.map(({ n, where, what, want, kind, images }) => ({ n, where, what, want, kind, images })), model: 'gpt-6.1-terra', effort: 'medium', at: Date.now() })
  keep(); if (!fresh.length) await sync()
}
const S = { type: 'string' }, CARD = { type: 'object', additionalProperties: false, required: ['fichas'], properties: { fichas: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['filas', 'slug', 'titulo', 'conseguir', 'contexto', 'criterios', 'pruebas', 'limites', 'fuera', 'modelo', 'esfuerzo', 'motivo', 'solo_plan'], properties: { filas: { type: 'array', items: { type: 'integer' } }, slug: S, titulo: S, conseguir: S, contexto: S, criterios: { type: 'array', items: S }, pruebas: S, limites: S, fuera: S, modelo: { type: 'string', enum: MODELS }, esfuerzo: { type: 'string', enum: EFFORTS }, motivo: S, solo_plan: { type: 'boolean' } } } } } }
async function cards(q) {
  try {
    const sf = join(cache, 'panel-fichas-esquema.json'), of = join(cache, 'panel-fichas.json'); writeFileSync(sf, JSON.stringify(CARD)); rmSync(of, { force: true })
    await readOnly(q, ['-m', q.model, '-c', `model_reasoning_effort=${q.effort}`, '-s', 'read-only', '--output-schema', sf, '-o', of, '-'], `Fichas de encargo para las filas ${q.rows.map(r => r.n).join(', ')} de «Errores y mejoras».

Eres Codex, del equipo de DiveGlobe. Ahora no programas: conviertes lo que pide la dueña en encargos cerrados que otro Codex pueda hacer sin preguntar. Lee AGENTS.md, docs/equipo/MAPA.md, docs/equipo/DECISIONES.md y docs/equipo/encargos/_plantilla.md, y mira en el código (git grep, por rangos) los archivos que toca cada fila, para que el contexto cite archivos y funciones reales.

Reglas:
- Cada fila acaba en una ficha, y solo en una. Junta filas cuando toquen los mismos archivos y se puedan probar a la vez.
- No pierdas nada de lo que pide la fila: cada exigencia tiene su criterio, comprobable con un paso o un comando. Nada de «queda bien».
- Si la fila pide antes un plan, solo_plan es true: la ficha encarga investigar y escribir el plan en el informe, sin tocar código.
- Modelo: el más barato que baste. gpt-6-luna para cambios acotados; gpt-6.1-terra para pantalla y funciones normales; gpt-6.2-sol solo si la fila lo pide o hay seguridad y base de datos; gpt-6.3-astra casi nunca.
- Pruebas: comandos exactos de AGENTS.md, en los puertos de Codex.
- slug: de dos a cuatro palabras en minúsculas, sin acentos, unidas con guiones. Textos en castellano con sus acentos. Nada de datos personales ni direcciones privadas: el repositorio es público.

Filas (n: número; where: dónde; what: qué pasa; want: qué espera; images: capturas que tiene en el documento y que tú no ves):
${JSON.stringify(q.rows, null, 1)}`)
    const { fichas } = JSON.parse(text(of)), ours = new Set(q.rows.map(r => r.n)); let next = Math.max(...ls(join(docs, 'encargos')).map(f => parseInt(f) || 0)) + 1; const files = [], ids = [], done = new Set()
    for (const f of fichas) {
      const rows = f.filas.filter(n => ours.has(n) && !done.has(n)); if (!rows.length) continue; for (const n of rows) done.add(n)
      const id = `${String(next++).padStart(3, '0')}-${f.slug.normalize('NFD').replace(/[^a-zA-Z0-9-]/g, '').toLowerCase().slice(0, 40) || 'tarea'}`, p = `docs/equipo/encargos/${id}.md`, img = q.rows.filter(r => rows.includes(r.n) && r.images).map(r => r.n)
      writeFileSync(join(repo, p), `# ${id.slice(0, 3)} · ${f.titulo.replace(/[\n()]/g, ' ').trim()} (${rows.length > 1 ? 'filas' : 'fila'} ${rows.join(', ')})

- **Origen:** la dueña, desde «Errores y mejoras» (ficha escrita por Codex desde el panel)
- **Para:** Codex
- **Rama:** \`codex/${id}\`
- **Estado:** pendiente
${f.solo_plan ? '- **Tipo:** plan (no se toca código: se entrega el plan en el informe y la dueña decide)\n' : ''}${img.length ? `- **Capturas:** hay en el documento, en la fila ${img.join(', ')}\n` : ''}
## Qué hay que conseguir
${f.conseguir}

## Lo que pide la dueña, con sus palabras
${q.rows.filter(r => rows.includes(r.n)).map(r => `- **${r.n} · ${r.where}:** ${[r.what, r.want].filter(Boolean).join(' → ')}`).join('\n')}

## Contexto
${f.contexto}

## Criterios de aceptación
${f.criterios.map(c => `- [ ] ${c}`).join('\n')}

## Modelo y esfuerzo
${f.modelo}, ${{ low: 'bajo', medium: 'medio', high: 'alto' }[f.esfuerzo]}: ${f.motivo}

## Pruebas
${f.pruebas}

## Casos límite a cubrir
${f.limites}

## Fuera de alcance
${f.fuera}

---

## Informe de Codex
_Lo rellena quien hace el encargo al acabar._

- **Commits:**
- **Qué se ha hecho:**
- **Pruebas ejecutadas y resultado:**
- **Fallos encontrados (no arreglados):**
- **Mejoras propuestas:**
- **Dudas para Claude o la dueña:**
`); files.push(p); ids.push(id)
    }
    const miss = [...ours].filter(n => !done.has(n)); if (files.length) { await git('add', '--', ...files); await git('commit', '-m', `Encargos desde «Errores y mejoras»: ${ids.map(i => i.slice(0, 3)).join(', ')}`, '--', ...files) }
    const b = await board(true); for (const id of ids) enqueue(b.list.find(e => e.id === id)); keep()
    if (miss.length) throw Error(`Codex no ha escrito ficha para las filas ${miss.join(', ')}`)
    if (!job || job.error) work('Poniendo al día el documento', sync)
  } catch (e) { console.error(e); writeFileSync(join(cache, 'ALERTA-fichas-panel.txt'), `Fichas de «Errores y mejoras»: ${e.message}`) }
}
async function answer(q) {
  const f = join(cache, 'panel-respuesta.txt')
  try { await readOnly(q, ['resume', '-m', q.model, '-c', `model_reasoning_effort=${q.effort}`, '-c', 'sandbox_mode=read-only', '-o', f, q.thread, '-'], q.text) } catch (e) { console.error(e); writeFileSync(join(cache, 'ALERTA-mensaje-panel.txt'), `Tu mensaje a un hilo: ${e.message}`) }
}
setInterval(() => dispatch().catch(console.error), 8000)

const ACTS = {
  pausa: ({ on }) => { if (on) writeFileSync(PAUSE, new Date().toISOString()); else rmSync(PAUSE, { force: true }) },
  alerta: ({ file }) => { const a = alerts().find(x => x.file === file); if (!a) throw Error('Esa alerta ya no está'); const d = join(cache, 'alertas-vistas'); mkdirSync(d, { recursive: true }); renameSync(join(cache, a.file), join(d, `${Date.now()}-${a.file}`)) },
  encolar: async ({ enc, step = '', model, effort, after }) => {
    if (!(await board()).list.some(e => e.id === enc)) throw Error('No existe ese encargo')
    if (!MODELS.includes(model) || !EFFORTS.includes(effort) || !/^\w{0,4}$/.test(step)) throw Error('Modelo, esfuerzo o apartado no válidos')
    if (queue.some(q => q.kind === 'encargo' && q.enc === enc && (q.step ?? '') === step)) throw Error('Ese encargo ya está en la cola')
    let t; if (after) { const m = /^(\d\d):(\d\d)$/.exec(after); if (!m) throw Error('Hora no válida'); const d = new Date(); d.setHours(+m[1], +m[2], 0, 0); if (d < Date.now()) d.setDate(d.getDate() + 1); t = +d }
    queue.push({ id: newId(), kind: 'encargo', enc, step, model, effort, after: t, at: Date.now() }); keep(); await dispatch()
  },
  mensaje: async ({ id, text: said }) => {
    said = String(said ?? '').trim(); if (!said || said.length > 8000) throw Error('Escribe el mensaje (hasta 8000 letras)')
    const t = [...threads.values()].find(x => x.id === id); if (!t) throw Error('No existe ese hilo')
    // el hilo que está trabajando también tiene ese cierre: solo estorba si lo tiene una ventana
    const own = t.ask?.match(/encargos\/(\d{3}-[\w-]+)\.md/)?.[1], busy = t.open && (await processes(true)).some(p => p.kind === 'codex' && (p.hilo === id || (own && p.enc === own)))
    if (!busy && existsSync(join(codexHome, 'thread-writer-locks', `${id}.lock`))) throw Error('Ese hilo está abierto en VS Code: escríbele allí')
    const enc = own; if (!MODELS.includes(t.model)) throw Error('No sé con qué modelo seguir ese hilo')
    queue.push({ id: newId(), kind: enc ? 'mensaje' : 'pregunta', thread: id, enc, tree: t.cwd.replace(/\\/g, '/'), text: said, model: t.model, effort: EFFORTS.includes(t.effort) ? t.effort : 'medium', at: Date.now() }); keep(); void dispatch().catch(console.error)
  },
  aprobar: ({ id }) => { const q = queue.find(x => x.id === id); if (!q) throw Error('Ya no está en la cola'); delete q.hold; keep(); void dispatch().catch(console.error) },
  errores: () => work('Poniendo al día el documento', sync),
  todo: ({ n }) => work('Preparando la cola', () => queueAll(n)),
  medir: () => work('Midiendo el límite de Claude', () => ask('Contesta solo: ok', { cwd: cache, onLimits })),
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
  const limits = limitsNow(), tasks = claudeTasks(procs), show = t => ({ id: t.id, at: t.at, end: t.end, state: t.state, title: taskTitle(t), cmd: t.cmd.slice(0, 1500) })
  const [b, c] = await Promise.all([board(), copy()])
  return { now: Date.now(), threads: l, limits, procs: procs.filter(p => p.kind !== 'consola').map(p => p.kind === 'cola' ? { ...p, script: text(join(cache, p.file)).slice(0, 4000) } : p), tasks: { open: tasks.open.map(show), done: tasks.done.map(show) }, alerts: alerts(), locks: locks(), paused: existsSync(PAUSE), full: full(), queue: queue.map(q => ({ ...q, text: q.text?.slice(0, 160) })), current: current && { kind: current.kind, rows: current.rows?.map(r => r.n) }, job, errors: errors(b, l, c), claude: claudeLimits(), board: b, copy: c, links: links(), docs: Object.keys(DOCS).filter(k => existsSync(DOCS[k])), models: MODELS, efforts: EFFORTS }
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
    if (u.pathname === '/api/cuentas') return send(200, accounts())
    if (u.pathname === '/api/hilo') { scan(); const t = [...threads.values()].find(x => x.id === id); return t ? send(200, { events: t.events.slice(+u.searchParams.get('desde') || 0) }) : send(404, { error: 'No existe ese hilo' }) }
    if (u.pathname === '/api/encargo') { const s = await sheet(id); return s ? send(200, s) : send(404, { error: 'No existe ese encargo' }) }
    if (u.pathname === '/api/papel') return Object.hasOwn(DOCS, id ?? '') ? send(200, { md: text(DOCS[id]) }) : send(404, { error: 'No existe' })
    if (u.pathname === '/api/tarea') { const t = claudeTasks([]).all.find(x => x.id === id); return send(200, { out: t?.out ? text(t.out).slice(-6000) : '' }) }
    send(404, { error: 'No existe' })
  } catch (e) { if (q.method !== 'POST') console.error(e); send(400, { error: e.message }) }
}).on('error', e => { if (e.code === 'EADDRINUSE') { console.log(`El panel ya está abierto en http://127.0.0.1:${PORT}`); process.exit(0) } throw e }).listen(PORT, '127.0.0.1', () => console.log(`Panel de los agentes: http://127.0.0.1:${PORT}`))
