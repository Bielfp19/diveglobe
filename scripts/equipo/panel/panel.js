// La pantalla del panel: pide el estado cada 4 s y solo repinta lo que cambia, para no cerrar lo que estés leyendo.
const TOKEN = document.querySelector('meta[name=panel]').content, $ = id => document.getElementById(id)
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const hm = t => new Date(t).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' }), sameDay = t => new Date(t).toDateString() === new Date().toDateString()
const when = t => sameDay(t) ? hm(t) : new Date(t).toLocaleString('es', { weekday: 'short', hour: '2-digit', minute: '2-digit' })
const span = s => s < 60 ? `${Math.max(0, Math.round(s))} s` : s < 3600 ? `${Math.round(s / 60)} min` : s < 172800 ? `${Math.floor(s / 3600)} h ${Math.round(s % 3600 / 60)} min` : `${Math.round(s / 86400)} días`
const ago = t => `hace ${span((S.now - t) / 1000)}`, big = n => n >= 1e6 ? `${(n / 1e6).toLocaleString('es', { maximumFractionDigits: 1 })} M` : `${Math.round(n / 1000)} mil`
const MODEL = { 'gpt-6-luna': ['Luna', '#f1fbf8'], 'gpt-6.1-terra': ['Terra', '#35c3c9'], 'gpt-6.2-sol': ['Sol', '#ffd426'], 'gpt-6.3-astra': ['Astra', '#ff5126'] }, mod = m => MODEL[m] ?? [m ?? 'modelo desconocido', '#9ab4ba']
const EFF = { low: 'bajo', medium: 'medio', high: 'alto' }, STATE = { trabajando: 'Trabajando', hecho: 'Terminado', vacio: 'Terminó sin tocar código', cortado: 'Cortado a medias', error: 'Paró por un error' }
const PAPER = { tablero: 'Tablero', decisiones: 'Decisiones', mapa: 'Mapa del código', reglas: 'Reglas de los agentes', claude: 'Reglas de Claude', enlaces: 'Enlaces', comentarios: 'Comentarios de usuarios', archivo: 'Archivo del tablero', auditoria: 'Auditoría del código' }
let S, tab = 'ahora', pick, follow = true, paper = 'tablero', hours = 12, seen = 0, busy = false
const shown = {}
/** Pinta solo si el contenido es otro. */
const put = (id, html) => { if (shown[id] === html && $(id)?.childNodes.length) return false; shown[id] = html; $(id).innerHTML = html; return true }
const toast = m => { $('toast').textContent = m; clearTimeout(toast.t); toast.t = setTimeout(() => $('toast').textContent = '', 5000) }
async function api(path, body) {
  const r = await fetch(`/api/${path}`, { method: body ? 'POST' : 'GET', headers: { 'x-panel': TOKEN, ...(body && { 'Content-Type': 'application/json' }) }, body: body && JSON.stringify(body) })
  if (r.status === 401) { location.reload(); throw Error('Recargando') }
  const d = await r.json(); if (!r.ok) throw Error(d.error ?? 'No ha salido bien'); return d
}
const act = async (path, body, ok) => { try { S = await api(path, body); paint(); toast(ok); return true } catch (e) { toast(e.message) } }

// ───────────── textos ─────────────
const inline = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, a, h) => /^https?:/.test(h) ? `<a href="${h}" target="_blank" rel="noopener noreferrer">${a}</a>` : /(\d{3}-[\w-]+)\.md/.test(h) ? `<a href="#" data-enc="${h.match(/(\d{3}-[\w-]+)\.md/)[1]}">${a}</a>` : a).replace(/(^|\s)(https?:\/\/[^\s<]+)/g, '$1<a href="$2" target="_blank" rel="noopener noreferrer">$2</a>')
function md(src) {
  const out = [], l = src.replace(/\r/g, '').split('\n'); let i = 0
  const cells = x => x.trim().replace(/^\||\|$/g, '').split('|').map(c => inline(c.trim()))
  while (i < l.length) {
    const x = l[i]
    if (/^```/.test(x)) { const b = []; while (++i < l.length && !/^```/.test(l[i])) b.push(l[i]); i++; out.push(`<pre>${esc(b.join('\n'))}</pre>`) }
    else if (/^#{1,6} /.test(x)) { const n = Math.min(3, x.match(/^#+/)[0].length); out.push(`<h${n}>${inline(x.replace(/^#+ /, ''))}</h${n}>`); i++ }
    else if (/^\|/.test(x)) { const r = []; while (i < l.length && /^\|/.test(l[i])) r.push(l[i++]); const b = r.filter(y => !/^\|[\s:|-]+$/.test(y)); out.push(`<div class="wide"><table><tr>${cells(b[0]).map(c => `<th>${c}</th>`).join('')}</tr>${b.slice(1).map(y => `<tr>${cells(y).map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`) }
    else if (/^\s*([-*]|\d+\.) /.test(x)) { const o = /^\s*\d/.test(x), b = []; while (i < l.length && /^\s*([-*]|\d+\.) |^\s{2,}\S/.test(l[i])) { const y = l[i++]; /^\s*([-*]|\d+\.) /.test(y) ? b.push(y.replace(/^\s*([-*]|\d+\.) /, '')) : b.push(`${b.pop()} ${y.trim()}`) } out.push(`<${o ? 'ol' : 'ul'}>${b.map(y => `<li>${inline(y.replace(/^\[x\] /i, '☑ ').replace(/^\[ \] /, '☐ '))}</li>`).join('')}</${o ? 'ol' : 'ul'}>`) }
    else if (!x.trim() || /^(-{3,}|_.*_)$/.test(x.trim())) i++
    else { const b = []; while (i < l.length && l[i].trim() && !/^(#|\||```|\s*([-*]|\d+\.) )/.test(l[i])) b.push(l[i++]); out.push(`<p>${inline(b.join(' '))}</p>`) }
  }
  return out.join('')
}
const qname = q => q.kind === 'fichas' ? `Escribir las fichas de las filas ${q.rows.map(r => r.n).join(', ')}` : q.kind === 'pregunta' ? 'Tu pregunta a un hilo' : q.kind === 'mensaje' ? `Tu mensaje al hilo de ${q.enc}` : `${q.enc}${q.step ? ` · ${q.step}` : ''}`
const working = () => S.job && !S.job.error
const title = t => { const e = t.enc && S.board.list.find(x => x.id === t.enc); return e ? `${t.enc.slice(0, 3)} · ${e.title.replace(/ \(filas? [^)]*\)$/, '')}${t.step ? ` · ${t.step}` : ''}` : t.name ?? t.enc ?? t.about ?? 'Conversación sin encargo' }

// ───────────── franja de arriba ─────────────
function dial(w, name) {
  if (!w) return ''
  const full = w.resets_at * 1000 < S.now, left = full ? 100 : Math.max(0, Math.round(100 - w.used_percent)), a = (-120 + left * 2.4) * Math.PI / 180, at = (g, r) => { const z = g * Math.PI / 180; return `${48 + r * Math.sin(z)} ${48 - r * Math.cos(z)}` }, arc = (f, to) => `M${at(f, 36)}A36 36 0 ${to - f > 180 ? 1 : 0} 1 ${at(to, 36)}`
  return `<div class="dial"><svg viewBox="0 0 96 96" aria-hidden="true"><circle cx="48" cy="48" r="45" fill="#f1fbf8" stroke="#0b1a20" stroke-width="5"/><g fill="none" stroke-width="9"><path d="${arc(-120, -72)}" stroke="#d42c24"/><path d="${arc(-70, 0)}" stroke="#ffd426"/><path d="${arc(2, 120)}" stroke="#35c3c9"/></g><path d="M48 48 ${48 + 31 * Math.sin(a)} ${48 - 31 * Math.cos(a)}" stroke="#0b1a20" stroke-width="5" stroke-linecap="round"/><circle cx="48" cy="48" r="6" fill="#0b1a20"/></svg><div><b class="num">${left} %</b><span>${name}</span><span class="num">${full ? 'ya recargado' : `se recarga ${sameDay(w.resets_at * 1000) ? `a las ${hm(w.resets_at * 1000)}` : `el ${when(w.resets_at * 1000)}`}`}</span></div></div>`
}
function band() {
  const on = S.threads.filter(t => t.state === 'trabajando'), runs = S.procs.filter(p => p.kind === 'codex'), bad = S.alerts.length || !S.copy.web || !S.copy.accounts, last = S.threads[0]
  const wait = S.procs.filter(p => p.kind === 'cola'), next = S.queue.find(q => !q.hold), held = S.queue.filter(q => q.hold).length
  const h = on.length ? `Codex trabaja en ${on.map(title).join(' y en ')}` : runs.length ? `Codex arranca ${runs[0].enc ?? ''}` : S.paused ? 'Codex está en pausa' : 'Codex está parado'
  const sub = on.length ? `Lleva ${span(on[0].secs)} con ${mod(on[0].model)[0]}. ${on[0].says ?? ''}` : `${last ? `Lo último fue ${title(last)}, ${ago(last.last)}. ` : ''}${S.paused ? 'No arrancará nada hasta que quites la pausa.' : S.full && next ? 'La cola espera a que se recargue el cupo de Codex.' : next ? `Lo siguiente en la cola del panel: ${qname(next)}${next.after ? `, desde las ${hm(next.after)}` : ''}.` : wait.length ? `${wait.map(p => `A la espera: ${p.title}.`).join(' ')}` : held ? '' : 'No hay nada en la cola.'}${held ? ` ${held} ${held === 1 ? 'encargo espera' : 'encargos esperan'} tu permiso.` : ''}`
  $('band').className = `band ${S.alerts.length ? 'bad' : S.paused ? 'halt' : on.length || runs.length ? 'work' : ''}`
  put('head', esc(h)); $('head').classList.toggle('long', h.length > 44); put('sub', esc(sub.length > 330 ? `${sub.slice(0, 330)}…` : sub))
  put('cmds', `<button class="btn ${S.paused ? 'go' : ''}" data-do="pausa">${S.paused ? 'Quitar la pausa' : 'Pausar las próximas llamadas'}</button><button class="btn" data-do="nuevo">Mandar un encargo</button><button class="btn" data-do="errores" ${working() ? 'disabled' : ''}>${working() ? esc(S.job.what) + '…' : 'Actualizar Errores y mejoras'}</button>`)
  put('air', S.limits ? dial(S.limits.primary, 'Codex, 5 horas') + dial(S.limits.secondary, 'Codex, semana') : '')
  $('air').title = S.limits ? `Medido en la última llamada, a las ${hm(S.limits.at)}` : ''
  put('alerts', S.alerts.map(a => `<div class="alert"><span>${esc(a.text)}. Codex no arranca nada más hasta que la des por vista.</span><button class="btn tiny" data-do="alerta" data-file="${esc(a.file)}">Dar por vista</button></div>`).join('') + (bad && !S.copy.web ? '<div class="alert"><span>Tu copia privada está caída: la web no responde en el puerto 4180. Pide a Claude que la levante.</span></div>' : !S.copy.accounts ? '<div class="alert"><span>Las cuentas de tu copia privada no responden (puerto 54321). Pide a Claude que las levante.</span></div>' : S.copy.url && !S.copy.out ? '<div class="alert"><span>La copia privada funciona en el ordenador, pero no llega por Tailscale: el móvil no la verá.</span></div>' : ''))
  put('tabs', Object.entries({ ahora: 'Ahora', errores: 'Errores y mejoras', encargos: 'Encargos', cuentas: 'Estadísticas', papeles: 'Documentos' }).map(([k, n]) => `<button role="tab" aria-selected="${tab === k}" data-tab="${k}">${n}</button>`).join(''))
  put('links', S.links.filter(l => !/privacidad|panel/i.test(l.name)).map(l => `<a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.name)}</a>`).join(''))
  document.title = `${on.length ? '● ' : ''}${S.alerts.length ? '⚠ ' : ''}Panel de los agentes · DiveGlobe`
}

// ───────────── ahora ─────────────
function sea() {
  const W = Math.max(320, $('main').clientWidth - 56), H = 173, from = S.now - hours * 36e5, x = t => 8 + (t - from) / (S.now - from) * (W - 20), l = S.threads.flatMap(t => t.turns.map((u, i) => ({ t, a: u.a, b: t.state === 'trabajando' && i === t.turns.length - 1 ? S.now : u.b ?? u.a, n: u.tokens ?? 0 }))).filter(u => u.b > from).sort((p, q) => q.n - p.n), top = Math.max(1e6, ...l.map(u => u.n)), y = n => 14 + Math.sqrt(n / top) * (H - 44)
  const step = hours > 12 ? 3 : hours > 6 ? 2 : 1, marks = []; for (const d = new Date(from); +d < S.now; d.setHours(d.getHours() + 1)) { d.setMinutes(0, 0, 0); if (+d > from && d.getHours() % step === 0) marks.push(+d) }
  return `<svg class="sea" viewBox="0 0 ${W} ${H}" role="group" aria-label="Hilos de Codex en las últimas ${hours} horas">${marks.map(m => `<path d="M${x(m)} 0V${H - 20}" stroke="#ffffff1f"/><text x="${x(m)}" y="${H - 6}" text-anchor="middle">${hm(m)}</text>`).join('')}${l.map(({ t, a: from, b: to, n }) => { const a = Math.max(8, x(from)), b = Math.max(a + 6, x(to)), d = y(n), s = Math.min(3, (b - a) / 4); return `<path class="dive ${t.id === pick ? 'on' : ''}" tabindex="0" role="button" data-th="${t.id}" d="M${a} 0L${a + s} ${d}H${b - s}L${b} 0Z" fill="${mod(t.model)[1]}" ${t.state === 'hecho' || t.state === 'trabajando' ? '' : 'fill-opacity=".45"'}><title>${esc(title(t))}\n${hm(from)}, ${span((to - from) / 1000)}, ${mod(t.model)[0]}, ${big(n)} tokens\n${STATE[t.state]}</title></path>` }).join('')}</svg>`
}
const row = t => `<button class="th" data-th="${t.id}" aria-current="${t.id === pick}"><b>${esc(title(t))}</b><small><span class="st ${t.state}">${STATE[t.state]}</span><span class="num">${when(t.start)}, ${span(t.secs)}</span></small><small><span>${mod(t.model)[0]}${t.effort ? ` ${EFF[t.effort] ?? t.effort}` : ''}</span><span>${t.code === 1 ? '1 archivo' : `${t.code} archivos`} de código</span><span>${big(t.tokens?.total ?? 0)} tokens</span>${t.window ? '<span>abierto en VS Code</span>' : ''}</small></button>`
function side() {
  const runs = S.procs.filter(p => ['codex', 'cola', 'prueba'].includes(p.kind)), serv = S.procs.filter(p => p.kind === 'servidor'), win = S.procs.filter(p => p.kind === 'ventana'), idle = !S.locks.length && !S.procs.some(p => p.kind === 'codex')
  const stop = p => `<button class="btn tiny" data-do="parar" data-pid="${p.pid}" data-at="${p.at}" data-name="${esc(p.title)}" data-kind="${p.kind}" data-port="${p.port ?? ''}">Parar</button>`
  const task = t => `<li><details data-task="${t.id}"><summary><b>${esc(t.title)}</b><br>${t.state === 'abierta' ? `desde ${when(t.at)}` : `${t.state}, ${when(t.end)}`}</summary><pre>${esc(t.cmd)}</pre><pre class="out">Leyendo…</pre></details></li>`
  return `<section class="box"><header><h2>Cola del panel</h2></header>${S.queue.length ? `<ul>${S.queue.map(q => `<li class="item"><div><b>${esc(qname(q))}</b><div class="small soft">${mod(q.model)[0]} ${EFF[q.effort]}${q.after ? `, desde ${when(q.after)}` : ''}</div>${q.text ? `<div class="small">${esc(q.text)}</div>` : ''}${q.hold ? `<div class="small warn">${mod(q.model)[0]} gasta mucho: espera tu permiso</div><button class="btn tiny go" data-do="aprobar" data-id="${q.id}">Dar permiso</button>` : ''}</div><button class="btn tiny" data-do="quitar" data-id="${q.id}">Quitar</button></li>`).join('')}</ul>` : '<p class="no">Vacía. Lo que mandes desde aquí se ejecuta de uno en uno.</p>'}</section>
  <section class="box"><header><h2>Trabajos en marcha</h2></header>${runs.length ? `<ul>${runs.map(p => `<li><div class="item"><div><b>${esc(p.title)}</b><div class="small soft">desde ${when(p.at)}</div></div>${stop(p)}</div>${p.script ? `<details data-keep="s${p.pid}"><summary>Qué hace esta cola</summary><pre>${esc(p.script)}</pre></details>` : ''}</li>`).join('')}</ul>` : '<p class="no">Ninguno.</p>'}</section>
  <section class="box"><header><h2>Servidores</h2></header>${serv.length ? `<ul>${serv.map(p => `<li class="item"><div><b>${esc(p.title)}</b><div class="small soft">puerto ${p.port}, desde ${when(p.at)}</div>${p.codex && idle ? '<div class="small warn">Se quedó abierto y ocupa el puerto</div>' : ''}</div>${stop(p)}</li>`).join('')}</ul>` : '<p class="no">Ninguno.</p>'}<p class="small soft">${win.length ? `Además, ${win.length} ${win.length === 1 ? 'ventana' : 'ventanas'} de Codex en VS Code.` : ''}</p></section>
  <section class="box"><header><h2>Tareas de Claude</h2></header>${S.tasks.open.length ? `<ul>${S.tasks.open.map(task).join('')}</ul>` : '<p class="no">Ninguna abierta.</p>'}${S.tasks.done.length ? `<details data-keep="hechas"><summary>Las últimas terminadas (${S.tasks.done.length})</summary><ul>${S.tasks.done.map(task).join('')}</ul></details>` : ''}</section>
  <section class="box"><header><h2>Versiones</h2></header><ul><li><b>Tu copia privada</b><div class="small soft">${S.copy.built ? `Compilada ${when(S.copy.built)}. ${S.copy.behind ? `Le faltan ${S.copy.behind} cambios de la web.` : 'Está al día con nube.'}` : 'Sin compilar.'}</div></li><li><b>Web publicada</b><div class="small soft">${S.board.ahead ? `A nube le quedan ${S.board.ahead} commits por publicar. Publicar se lo pides a Claude.` : 'Tiene todo lo de nube.'}</div></li>${S.board.trees.map(t => `<li><b>${esc(t.dir)}</b><div class="small soft">${esc(t.branch)}</div></li>`).join('')}</ul></section>`
}
const open = new Set()
function ahora() {
  if (!$('now')) { $('main').innerHTML = `<section class="day"><header><h2>El día de Codex</h2><div class="key" id="key"></div></header><div id="sea"></div></section><div class="now" id="now"><section><header style="margin-bottom:10px"><h2>Hilos de Codex</h2></header><div class="list" id="list"></div></section><section class="feed"><header id="fh"></header><div class="flow" id="flow" tabindex="0" aria-label="Lo que va haciendo este hilo"></div><form id="say"><label for="msg">Mensaje para este hilo</label><textarea id="msg" rows="2" maxlength="8000" placeholder="Qué quieres que haga o que te explique"></textarea><div class="item"><span id="sayhint"></span><button class="btn go" id="send">Enviar</button></div></form></section><div class="side" id="side"></div></div>`; for (const k of ['key', 'sea', 'list', 'fh', 'side', 'flow']) delete shown[k]; seen = 0
    $('say').addEventListener('submit', e => { e.preventDefault(); const m = $('msg').value.trim(); if (m) void act('mensaje', { id: pick, text: m }, 'Mensaje en la cola, delante de lo demás').then(ok => { if (ok && $('msg')) $('msg').value = '' }) })
    $('flow').addEventListener('scroll', e => { const f = e.target; follow = f.scrollHeight - f.scrollTop - f.clientHeight < 60 }) }
  const on = S.threads.find(t => t.state === 'trabajando'); pick ??= (on ?? S.threads[0])?.id
  put('key', Object.values(MODEL).map(([n, c]) => `<span><i style="background:${c}"></i>${n}</span>`).join('') + '<span>Más hondo, más tokens. Apagado: sin código o cortado.</span>' + [6, 12, 24].map(h => `<button class="btn tiny" data-hours="${h}" aria-pressed="${h === hours}" ${h === hours ? 'style="background:var(--w1)"' : ''}>${h} h</button>`).join(''))
  put('sea', sea()); const at = $('list').scrollTop; if (put('list', S.threads.map(row).join('') || '<p class="no">No hay hilos en los últimos siete días.</p>')) $('list').scrollTop = at
  if (put('side', side())) for (const d of $('side').querySelectorAll('details')) if (open.has(d.dataset.keep ?? d.dataset.task)) d.open = true
  const t = S.threads.find(x => x.id === pick)
  if (t) put('fh', `<h2>${esc(title(t))}</h2><p>${[STATE[t.state], `${mod(t.model)[0]} ${EFF[t.effort] ?? ''}`, t.branch, `${t.cmds} órdenes${t.fails ? ` (${t.fails} con error)` : ''}`, `${t.files} archivos, ${t.code} de código`, t.tokens && `${big(t.tokens.total)} tokens, ${big(t.tokens.fresh + t.tokens.out)} sin contar la caché`].filter(Boolean).map(esc).join(' · ')}</p>`)
  if (t) { $('send').disabled = $('msg').disabled = t.window; put('sayhint', t.window ? 'Está abierto en VS Code: escríbele allí.' : S.paused ? 'Saldrá cuando quites la pausa.' : `${on ? 'Le llega en cuanto Codex acabe lo que está haciendo.' : 'Le llega en unos segundos.'}${t.enc ? '' : ' Contestará, pero no tocará archivos.'}${/sol|astra/.test(t.model ?? '') ? ` Este hilo va con ${mod(t.model)[0]}, que gasta mucho.` : ''}`) }
  void feed()
}
const diff = s => esc(s).split('\n').map(l => l[0] === '+' ? `<span class="a">${l}</span>` : l[0] === '-' ? `<span class="d">${l}</span>` : l).join('\n')
const ev = e => `<article class="ev ${e.k}"><time>${new Date(e.at).toLocaleTimeString('es')}</time><div>${e.k === 'orden-consola' ? `<details><summary>${e.code ? `<em>error ${e.code}</em> ` : ''}${esc(e.text.split('\n')[0])}${e.secs > 3 ? `, ${span(e.secs)}` : ''}</summary><pre>${esc(e.text)}</pre><pre>${esc(e.out) || 'Sin salida'}</pre></details>` : e.k === 'cambia' ? e.files.map(f => `<details><summary>${{ add: 'Crea', delete: 'Borra' }[f.type] ?? 'Cambia'} ${esc(f.path)}</summary><pre>${diff(f.diff)}</pre></details>`).join('') : e.k === 'orden' ? `<details><summary>Lo que se le pidió</summary><pre>${esc(e.text)}</pre></details>` : e.k === 'fin' ? `<div class="md">${md(e.text || 'Terminado sin mensaje.')}</div>` : `<p>${esc(e.text)}</p>`}</div></article>`
let feeding = false
async function feed() {
  if (feeding || !pick || !$('flow')) return; feeding = true; const id = pick
  try { const { events } = await api(`hilo?id=${id}&desde=${seen}`); if (id === pick && $('flow') && events.length) { const first = !seen; seen += events.length; $('flow').insertAdjacentHTML('beforeend', events.map(ev).join('')); if (follow || first) $('flow').scrollTop = 1e9 } } catch (e) { toast(e.message) } finally { feeding = false; if (id !== pick) void feed() }
}
const choose = id => { pick = id; seen = 0; follow = true; if ($('flow')) $('flow').innerHTML = ''; if ($('msg')) $('msg').value = ''; tab = 'ahora'; paint() }

// ───────────── errores y mejoras ─────────────
const DOT = { 'En curso': 'trabajando', 'Publicado': 'hecho', 'En tu copia privada': 'hecho', 'Por revisar Claude': 'vacio', 'Esperando tu respuesta': 'error' }
function errores() {
  if (!$('errs')) $('main').innerHTML = '<div id="errs"></div>', delete shown.errs
  const e = S.errors, rows = e?.rows ?? [], left = rows.filter(r => r.state === 'Sin repartir' || r.idle.length), fresh = left.filter(r => r.state === 'Sin repartir').length, doc = S.links.find(l => /errores/i.test(l.name)), off = working() ? 'disabled' : ''
  put('errs', `<div class="item top"><div><h2>Errores y mejoras</h2><p class="soft">${e ? `Leído del documento ${when(e.at)}. El estado sale de la cola, los hilos y git, y al actualizar se escribe también en el documento.` : 'Todavía no se ha leído el documento.'}</p>${S.job?.error ? `<p class="warn">${esc(S.job.what)}: ${esc(S.job.error)}</p>` : ''}</div><div class="row"><button class="btn" data-do="errores" ${off}>${off ? `${esc(S.job.what)}…` : 'Actualizar'}</button><button class="btn go" data-do="todo" ${off || (e && !left.length) ? 'disabled' : ''}>${e && !left.length ? 'Todo está repartido' : `Poner todo en cola${left.length ? ` (${left.length})` : ''}`}</button></div></div>${rows.length ? `<div class="wide"><table><tr><th>Nº</th><th>Dónde</th><th>Qué se pide</th><th>Estado</th><th>Encargo</th><th></th></tr>${[...rows].reverse().map(r => `<tr><td class="num">${r.n}</td><td>${esc(r.where)}</td><td class="ask">${esc(r.what || r.want)}${r.what && r.want ? `<details data-keep="e${r.n}"><summary>Qué esperabas</summary>${esc(r.want)}</details>` : ''}${r.images ? `<div class="small soft">${r.images === 1 ? 'Con captura' : `Con ${r.images} capturas`} en el documento</div>` : ''}</td><td><span class="st ${DOT[r.state] ?? ''}">${esc(r.state)}</span></td><td>${r.encs.map(x => `<button class="name" data-enc="${x}">${x.slice(0, 3)}</button>`).join(' ') || '—'}</td><td>${r.state === 'Sin repartir' || r.idle.length ? `<button class="btn tiny" data-do="todo" data-n="${r.n}" ${off}>A la cola</button>` : ''}</td></tr>`).join('')}</table></div>` : ''}${fresh ? `<p class="small soft">A las ${fresh} filas sin repartir Codex les escribe antes la ficha, con Terra.</p>` : ''}${doc ? `<p><a href="${esc(doc.url)}" target="_blank" rel="noopener noreferrer">Abrir el documento</a></p>` : ''}`)
  for (const d of $('errs').querySelectorAll('details')) if (open.has(d.dataset.keep)) d.open = true
}

// ───────────── estadísticas ─────────────
const CM = m => m?.startsWith('claude-') ? m.slice(7).replace(/^(\w)/, c => c.toUpperCase()).replace(/-(\d+)-(\d+).*$/, ' $1.$2').replace(/-(\d+).*$/, ' $1') : mod(m)[0]
let acc, accAt = 0
async function cuentas() {
  if (!$('acc')) $('main').innerHTML = '<div id="acc"><p class="no">Sumando los registros…</p></div>', delete shown.acc
  if (!acc || Date.now() - accAt > 30000) { accAt = Date.now(); try { acc = await api('cuentas') } catch (e) { return toast(e.message) } if (!$('acc')) return }
  const c = S.claude, w = (x, min) => x && { used_percent: x.used, resets_at: x.reset / 1000, window_minutes: min }, D = Object.entries(acc.days), spent = u => u.in + u.out, top = Math.max(1, ...D.flatMap(([, d]) => [spent(d.claude), spent(d.codex)])), n = x => x >= 1e3 ? big(x) : x
  const bar = (who, u) => `<div class="bar2"><span>${who === 'claude' ? 'Claude' : 'Codex'}</span><i class="${who}" style="width:${spent(u) / top * 70}%"></i><b class="num">${n(spent(u))}</b></div>`
  put('acc', `<section class="box"><header><h2>Lo que queda</h2><button class="btn tiny" data-do="medir" ${working() ? 'disabled' : ''}>Medir Claude ahora</button></header><div class="air gauges">${c ? dial(w(c.five), 'Claude, 5 horas') + dial(w(c.week), 'Claude, semana') : '<p class="no">Aún no se ha medido Claude.</p>'}${S.limits ? dial(S.limits.primary, 'Codex, 5 horas') + dial(S.limits.secondary, 'Codex, semana') : ''}</div><p class="small soft">${c ? `Claude, medido ${when(c.at)}; cuenta todo lo que hagas con tu cuenta, no solo DiveGlobe. ` : ''}${S.limits ? `Codex, en su última llamada, ${when(S.limits.at)}.` : ''}</p></section>
  <section class="box"><header><h2>Tokens por día en DiveGlobe</h2></header><p class="small soft">Lo leído de nuevo más lo escrito. Lo que se relee de la caché gasta mucho menos y va aparte, en la tabla.</p><div class="week">${D.map(([d, x]) => `<div><h3>${new Date(`${d}T12:00`).toLocaleDateString('es', { weekday: 'long', day: 'numeric' })}</h3><div>${bar('claude', x.claude)}${bar('codex', x.codex)}</div></div>`).join('')}</div></section>
  <section class="box"><header><h2>Por modelo</h2></header><div class="wide"><table><tr><th>Quién</th><th>Modelo</th><th>Hoy</th><th>7 días</th><th>Releído de caché</th><th>Respuestas</th></tr>${acc.models.map(m => `<tr><td>${m.who === 'claude' ? 'Claude' : 'Codex'}</td><td>${esc(CM(m.model))}</td><td class="num">${n(spent(m.today))}</td><td class="num">${n(spent(m))}</td><td class="num">${n(m.read)}</td><td class="num">${m.n}</td></tr>`).join('')}</table></div></section>
  <section class="box"><header><h2>Conversaciones de Claude</h2></header><div class="wide"><table><tr><th>Conversación</th><th>Última actividad</th><th>Principal</th><th>Subagentes</th><th>Releído de caché</th><th>Respuestas</th></tr>${acc.sessions.map(s => `<tr><td><b>${esc(s.title ?? 'Sin título')}</b></td><td>${when(s.last)}</td><td class="num">${n(spent(s.main))}</td><td class="num">${s.sub.n ? n(spent(s.sub)) : '—'}</td><td class="num">${n(s.main.read + s.sub.read)}</td><td class="num">${s.main.n + s.sub.n}</td></tr>`).join('')}</table></div></section>`)
}

// ───────────── encargos y documentos ─────────────
function encargos() {
  const of = e => { const l = S.threads.filter(t => t.enc === e.id), live = l.find(t => t.state === 'trabajando'); return live ? ['trabajando', 'En marcha'] : S.queue.some(q => q.enc === e.id) ? ['', 'En la cola'] : !e.branch ? ['', 'Sin empezar'] : e.branch.ahead ? ['vacio', `${e.branch.ahead} commits sin unir a nube`] : ['hecho', 'Unido a nube'] }
  if (!$('encs')) $('main').innerHTML = '<div id="encs"></div>', delete shown.encs
  put('encs', `<div class="item" style="margin-bottom:14px"><div><h2>Encargos</h2><p class="soft">El estado sale de git y de los hilos, no de lo que diga la ficha.</p></div><button class="btn go" data-do="nuevo">Mandar un encargo</button></div><div class="wide"><table><tr><th>Nº</th><th>Encargo</th><th>Estado</th><th>Último cambio</th><th>Hilos (7 días)</th><th></th></tr>${S.board.list.map(e => { const [c, n] = of(e), l = S.threads.filter(t => t.enc === e.id); return `<tr><td class="num">${e.id.slice(0, 3)}</td><td><button class="name" data-enc="${e.id}">${esc(e.title)}</button></td><td><span class="st ${c}">${n}</span></td><td class="small">${e.branch ? `${when(e.branch.at)}<br><span class="soft">${esc(e.branch.subject)}</span>` : '—'}</td><td class="small num">${l.length ? `${l.length} ${l.length === 1 ? 'hilo' : 'hilos'}<br>${big(l.reduce((s, t) => s + (t.tokens?.total ?? 0), 0))} tokens` : '—'}</td><td><button class="btn tiny" data-do="nuevo" data-enc="${e.id}">Mandar</button></td></tr>` }).join('')}</table></div>`)
}
async function papeles() {
  if (!$('paper')) $('main').innerHTML = '<div class="papers"><nav id="papers" aria-label="Documentos"></nav><article class="md" id="paper"></article></div>', delete shown.papers, delete shown.paper
  put('papers', S.docs.map(k => `<button data-paper="${k}" aria-current="${k === paper}">${PAPER[k]}</button>`).join(''))
  const id = paper, { md: src } = await api(`papel?id=${id}`); if (id === paper && $('paper')) put('paper', md(src))
}
async function sheet(id) {
  const e = await api(`encargo?id=${id}`), l = S.threads.filter(t => t.enc === id)
  dialog(`${id.slice(0, 3)} · ${e.title}`, `<div class="row"><button class="btn go" data-do="nuevo" data-enc="${id}">Mandar a Codex</button></div>${l.length ? `<section class="box" style="margin-top:18px"><h3>Hilos</h3>${l.map(row).join('')}</section>` : ''}${e.diff ? `<h3 style="margin-top:18px">Código sin unir a nube</h3><pre>${esc(e.diff)}</pre>` : ''}${e.extra ? `<details><summary>Aclaraciones de Claude</summary><div class="md">${md(e.extra)}</div></details>` : ''}<div class="md" style="margin-top:18px">${md(e.md.replace(/^# .+\n/, ''))}</div>`)
}
function dialog(name, html) { $('dlg').innerHTML = `<header><h2>${esc(name)}</h2><button class="btn tiny" data-do="cerrar">Cerrar</button></header>${html}`; if (!$('dlg').open) $('dlg').showModal(); $('dlg').scrollTop = 0 }
function order(enc) {
  const l = S.board.list, e = enc ?? l[0].id, left = S.limits && S.limits.primary.resets_at * 1000 > S.now ? Math.round(100 - S.limits.primary.used_percent) : 100
  dialog('Mandar un encargo a Codex', `<p>Se ejecuta cuando Codex quede libre. Ahora queda un ${left} % de las 5 horas.</p><form class="form" id="order"><label>Encargo<select name="enc">${l.map(x => `<option value="${x.id}" ${x.id === e ? 'selected' : ''}>${x.id.slice(0, 3)} · ${esc(x.title)}</option>`).join('')}</select></label><label>Apartado<input name="step" list="steps" size="6" maxlength="4" pattern="[A-Za-z0-9]*" placeholder="todo"><datalist id="steps"></datalist></label><label>Modelo<select name="model">${S.models.map(m => `<option value="${m}" ${/terra/.test(m) ? 'selected' : ''}>${mod(m)[0]}</option>`).join('')}</select></label><label>Esfuerzo<select name="effort">${S.efforts.map(x => `<option value="${x}" ${x === 'medium' ? 'selected' : ''}>${EFF[x]}</option>`).join('')}</select></label><label>No antes de<input type="time" name="after"></label><button class="btn go">Poner en la cola</button></form><p class="soft" id="hint"></p>`)
  const f = $('order'), tell = () => { const x = l.find(y => y.id === f.enc.value); $('steps').innerHTML = x.steps.map(s => `<option value="${esc(s)}">`).join(''); $('hint').textContent = [x.steps.length ? `Apartados de este encargo: ${x.steps.join(', ')}.` : '', /sol|astra/.test(f.model.value) ? `${mod(f.model.value)[0]} es de los modelos que más gastan.` : ''].filter(Boolean).join(' ') }
  f.oninput = tell; tell(); f.onsubmit = async ev => { ev.preventDefault(); const d = Object.fromEntries(new FormData(f)); $('dlg').close(); await act('encolar', d, 'En la cola') }
}

// ───────────── mandos ─────────────
const DO = {
  cerrar: () => $('dlg').close(), nuevo: b => order(b.dataset.enc),
  pausa: () => act('pausa', { on: !S.paused }, S.paused ? 'Pausa quitada' : 'En pausa: lo que esté en marcha acaba, y no arranca nada más'),
  alerta: b => act('alerta', { file: b.dataset.file }, 'Alerta vista: Codex puede seguir'), quitar: b => act('quitar', { id: b.dataset.id }, 'Quitado de la cola'),
  errores: () => act('errores', {}, 'Claude lee el documento y lo pone al día: tarda menos de un minuto'), medir: () => act('medir', {}, 'Midiendo con una llamada mínima'), aprobar: b => act('aprobar', { id: b.dataset.id }, 'Con permiso: saldrá cuando le toque'),
  todo: b => { const n = +b.dataset.n || undefined; dialog(n ? `Poner la fila ${n} en la cola` : 'Poner todo en la cola', `<ol class="steps"><li>Se vuelve a leer el documento, por si has añadido algo.</li><li>Codex escribe la ficha de cada fila nueva, sin tocar código.</li><li>Cada ficha entra en la cola y se programa de una en una.</li></ol><p>Lo que necesite Sol o Astra se queda esperando tu permiso. Si una fila pide un plan, Codex entrega solo el plan.</p><div class="row" style="margin-top:16px"><button class="btn go" data-do="todo2" data-n="${n ?? ''}">Poner en la cola</button><button class="btn" data-do="cerrar">Ahora no</button></div>`) },
  todo2: b => { $('dlg').close(); return act('todo', { n: +b.dataset.n || undefined }, 'En marcha: lo verás aparecer en la cola') },
  parar: b => { const d = b.dataset, why = { codex: 'Codex se corta a medias: lo que haya escrito se queda en su carpeta, sin commit. También se pone la pausa, para que no arranque lo siguiente.', cola: 'Lo que esta cola tuviera pendiente no se ejecutará. Si Codex está trabajando, esa llamada sigue.', servidor: ['4180', '54321'].includes(d.port) ? 'Es tu copia privada: dejará de abrirse en el móvil hasta que Claude la levante.' : 'Las pruebas que lo estén usando fallarán.', prueba: 'La prueba se corta sin resultado.' }[d.kind]
    dialog(`Parar: ${d.name}`, `<p>${why}</p><div class="row" style="margin-top:16px"><button class="btn go" data-do="parar2" data-pid="${d.pid}" data-at="${d.at}">Parar</button><button class="btn" data-do="cerrar">Dejarlo en marcha</button></div>`) },
  parar2: b => { $('dlg').close(); return act('parar', { pid: +b.dataset.pid, at: +b.dataset.at }, 'Parado') },
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-do],[data-tab],[data-th],[data-enc],[data-paper],[data-hours]'); if (!b || !S) return; const d = b.dataset
  if (b.tagName === 'A') e.preventDefault()
  if (d.do) DO[d.do](b); else if (d.tab) { tab = d.tab; $('main').innerHTML = ''; paint() } else if (d.th) { $('dlg').open && $('dlg').close(); if (tab !== 'ahora') $('main').innerHTML = ''; choose(d.th) } else if (d.enc) sheet(d.enc).catch(x => toast(x.message)); else if (d.paper) { paper = d.paper; paint() } else { hours = +d.hours; paint() }
})
document.addEventListener('keydown', e => { const t = e.target.closest?.('.dive'); if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); choose(t.dataset.th) } })
document.addEventListener('toggle', e => { const d = e.target, k = d.dataset?.keep ?? d.dataset?.task; if (!k) return; d.open ? open.add(k) : open.delete(k); if (d.open && d.dataset.task) api(`tarea?id=${k}`).then(r => { d.querySelector('.out').textContent = r.out.trim() || 'Todavía no ha escrito nada.' }).catch(x => toast(x.message)) }, true)
const paint = () => { band(); ({ ahora, errores, encargos, cuentas, papeles })[tab]() }
async function tick() { if (busy || document.hidden && S) return; busy = true; try { S = await api('estado'); paint() } catch (e) { $('band').className = 'band halt'; shown.head = shown.sub = null; $('head').textContent = 'El panel no responde'; $('sub').textContent = 'Vuelve a abrir scripts/equipo/panel/panel.cmd. Codex y las colas no dependen de él, salvo la cola del panel.'; console.error(e) } finally { busy = false } }
void tick(); setInterval(tick, 4000); document.addEventListener('visibilitychange', tick); addEventListener('resize', () => S && paint())
