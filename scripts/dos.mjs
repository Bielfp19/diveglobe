// Dos personas en un ordenador: servidor de cuentas de juguete, la web compilada contra él y dos ventanas de Edge con perfiles separados.
//   npm run dos            (compila y abre)
//   npm run dos -- --ya    (sin volver a compilar)
// Ctrl+C lo apaga todo. Las cuentas son de mentira y viven en data/cache/dos/: se pueden borrar sin miedo.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

// rutas relativas para las órdenes: la carpeta del proyecto puede tener espacios
const root = join(import.meta.dirname, '..'), cache = join(root, 'data', 'cache', 'dos'), rel = 'data/cache/dos', api = 54340, web = 4280, url = `http://127.0.0.1:${web}/diveglobe/`
// en Windows hay que cerrar el árbol entero: matar la consola deja vivos a sus hijos
const kids = [], bye = () => { for (const k of kids) try { if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(k.pid), '/T', '/F'], { stdio: 'ignore' }); else k.kill() } catch { /* ya parado */ } process.exit() }
process.on('SIGINT', bye); process.on('SIGTERM', bye); process.on('uncaughtException', e => { console.error(e.message); bye() }); process.on('unhandledRejection', e => { console.error(String(e)); bye() })
const run = (cmd, args, env = {}) => { const k = spawn(cmd, args, { cwd: root, env: { ...process.env, ...env }, stdio: ['ignore', 'ignore', 'inherit'], shell: process.platform === 'win32' }); kids.push(k); return k }
const up = async (u, tries = 120) => { let last; for (let i = 0; i < tries; i++) { try { await fetch(u, { signal: AbortSignal.timeout(3000) }); return } catch (e) { last = e; await new Promise(r => setTimeout(r, 500)) } } throw new Error(`no responde ${u}: ${last?.cause?.code ?? last?.message}`) }

const taken = async port => { try { await fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(1500) }); return true } catch (e) { return e?.cause?.code !== 'ECONNREFUSED' } }
for (const port of [api, web]) if (await taken(port)) { console.error(`El puerto ${port} ya está ocupado: ¿quedó abierto otro «npm run dos»? Ciérralo y vuelve a probar.`); process.exit(1) }
mkdirSync(cache, { recursive: true })
console.log('1/4 servidor de cuentas de juguete…'); run('node', ['tests/backend/server.ts', String(api), `${rel}/db`]); await up(`http://127.0.0.1:${api}/auth/v1/user`)
if (!process.argv.includes('--ya') || !existsSync(join(cache, 'web', 'index.html'))) {
  console.log('2/4 compilando la web…'); const b = spawnSync('npx', ['vite', 'build', '--outDir', `${rel}/web`, '--emptyOutDir'], { cwd: root, env: { ...process.env, VITE_SUPABASE_URL: `http://localhost:${api}`, VITE_SUPABASE_KEY: 'x' }, stdio: 'inherit', shell: process.platform === 'win32' })
  if (b.status) { console.error('No se ha podido compilar.'); bye() }
} else console.log('2/4 sin compilar (--ya)')
console.log('3/4 sirviendo la web…'); run('npx', ['vite', 'preview', '--bypass-lock', '--outDir', `${rel}/web`, '--host', '127.0.0.1', '--port', String(web), '--strictPort']); await up(url)

const edge = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/usr/bin/microsoft-edge'].find(existsSync)
console.log('4/4 abriendo dos ventanas…')
if (process.argv.includes('--sin-ventanas')) console.log('(sin ventanas)')
else if (edge) for (const who of ['a', 'b']) spawn(edge, [`--user-data-dir=${join(cache, 'perfil-' + who)}`, '--no-first-run', '--new-window', url], { detached: true, stdio: 'ignore' }).unref()
else console.log(`No encuentro Edge: abre ${url} en dos navegadores distintos (o uno normal y otro en privado).`)
console.log(`
Listo: ${url}
  1. En cada ventana: Mi diario → «Entrar con Google» (es de mentira) y pon un nombre distinto, por ejemplo Ana y Bru.
  2. Apunta alguna inmersión con animales en cada una, o importa un diario.
  3. En la de Ana: Amigos → Invitar; copia el enlace y ábrelo en la de Bru.
  4. Botón «Combate» de arriba → «Reta a un amigo»: amigo, punto y 5 cromos («Elige por mí» los pone solos). «Avisar a…» copia un enlace.
  5. En la otra ventana: al recargar sale el aviso «… te reta en …», o abre el enlace. Elige y los dos veis el resultado.
Ctrl+C para apagarlo todo.`)
