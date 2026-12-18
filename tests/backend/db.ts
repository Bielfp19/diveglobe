// Postgres de verdad dentro de Node (PGlite) con las mismas migraciones que Supabase y un decorado mínimo de su `auth` y su `storage`.
import { PGlite } from '@electric-sql/pglite'
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const STAGE = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; create schema storage;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text, metadata jsonb, primary key (bucket_id, name));
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
alter table storage.objects enable row level security;
grant usage on schema public, auth, storage to anon, authenticated, service_role;
grant select, insert, update, delete on storage.objects to authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;`

export async function database(dir?: string) {
  const db = new PGlite(dir), folder = fileURLToPath(new URL('../../supabase/migrations/', import.meta.url))
  const { rows } = await db.query<{ n: number }>(`select count(*)::int n from pg_namespace where nspname = 'auth'`)
  // se apunta qué migraciones ya están, para que una base guardada en disco reciba las nuevas; las de antes de apuntarlo se dan por hechas
  const files = readdirSync(folder).sort(), fresh = !rows[0].n; if (fresh) await db.exec(STAGE)
  await db.exec(`create schema if not exists toy; create table if not exists toy.done (name text primary key)`)
  // una base guardada antes de que el simulacro de Storage guardara el tamaño real: se le añade la columna que usan las migraciones del cupo
  await db.exec(`alter table storage.objects add column if not exists metadata jsonb`)
  if (!fresh && !(await db.query('select 1 from toy.done limit 1')).rows.length) for (const f of files.filter(f => f < '20261216120000')) await db.query('insert into toy.done values ($1)', [f])
  for (const f of files) if (!(await db.query('select 1 from toy.done where name = $1', [f])).rows.length) { await db.exec(readFileSync(folder + f, 'utf8')); await db.query('insert into toy.done values ($1)', [f]) }
  // en pruebas la puerta está abierta (cualquiera crea cuenta), salvo DOORS=closed: así se prueba entrar solo con regalo
  await db.query('update public.doors set open = $1', [process.env.DOORS !== 'closed'])
  /** Ejecuta algo como lo haría la API: con el rol y la identidad de quien llama, en su transacción. */
  const as = <T>(uid: string | null, run: (q: (sql: string, p?: unknown[]) => Promise<any[]>) => Promise<T>) => db.transaction(async tx => {
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [uid ? JSON.stringify({ sub: uid, role: 'authenticated' }) : '{}']); await tx.exec(`set local role ${uid ? 'authenticated' : 'anon'}`)
    return run(async (sql, p) => (await tx.query(sql, p)).rows)
  })
  /** Igual que POST /rest/v1/rpc/<fn>. */
  const rpc = (uid: string | null, fn: string, args: Record<string, unknown> = {}) => {
    if (!/^[a-z_]+$/.test(fn) || !Object.keys(args).every(k => /^[a-z_]+$/.test(k))) throw Object.assign(new Error('bad name'), { code: 'PGRST202' })
    const keys = Object.keys(args), cast = (k: string) => ['changes', 'known', 'site', 'fauna', 'team', 'list', 'ctx', 'shots'].includes(k) ? '::jsonb' : k === 'dives' ? '::text[]' : ''
    return as(uid, async q => (await q(`select public.${fn}(${keys.map((k, i) => `${k} => $${i + 1}${cast(k)}`).join(', ')}) as r`, keys.map(k => cast(k) === '::jsonb' && args[k] !== null ? JSON.stringify(args[k]) : args[k])))[0]?.r ?? null)
  }
  const user = async (name: string, email = `${name.toLowerCase()}@example.com`) => {
    const old = (await db.query<{ id: string }>('select id from auth.users where email = $1', [email])).rows[0]; if (old) return old.id
    return (await db.query<{ id: string }>('insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id', [email, JSON.stringify({ full_name: name })])).rows[0].id
  }
  return { db, as, rpc, user }
}
