-- Peticiones de punto: quien no encuentra su punto de buceo lo apunta como propio, con una posición aproximada, y pide que se añada.
-- Un trabajo diario (scripts/data/check_requests.py, en GitHub Actions) mira si ya lo teníamos con otro nombre, si está en
-- una fuente abierta (Wikidata, OpenStreetMap) o si lo ha pedido más gente en la misma zona, y deja la respuesta aquí.
-- La petición solo lleva el nombre del punto, el país y la posición aproximada: nada de la inmersión ni de la persona.

create table public.site_requests (
  owner uuid not null references public.profiles on delete cascade,
  site_id text not null check (char_length(site_id) between 1 and 80),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  cc text not null default '' check (cc ~ '^([A-Z]{2})?$'),
  lat double precision not null check (lat between -90 and 90),
  lon double precision not null check (lon between -180 and 180),
  how text not null check (how in ('trip', 'town', 'country', 'pin')),
  status text not null default 'pending' check (status in ('pending', 'known', 'found', 'public', 'alone')),
  result jsonb check (pg_column_size(result) < 2000),
  created_at timestamptz not null default now(),
  checked_at timestamptz,
  primary key (owner, site_id)
);
comment on table public.site_requests is 'Puntos que alguien no encontró. status: pending (sin mirar), known (ya lo teníamos: result.id), found (está en una fuente abierta: result), public (lo pidió más gente: result), alone (de momento, solo suyo).';

-- Los puntos encontrados o confirmados por varias personas: públicos, se suman a los de los archivos estáticos.
create table public.sites_found (
  id text primary key check (char_length(id) between 1 and 80),
  name text not null check (char_length(name) between 2 and 120),
  lat double precision not null check (lat between -90 and 90),
  lon double precision not null check (lon between -180 and 180),
  cc text not null default '' check (cc ~ '^([A-Z]{2})?$'),
  src text not null check (src in ('wikidata', 'openstreetmap', 'people')),
  ref text check (char_length(ref) <= 200),
  created_at timestamptz not null default now()
);
comment on table public.sites_found is 'Puntos nuevos salidos de las peticiones: de Wikidata (CC0), de OpenStreetMap (ODbL) o pedidos por varias personas en el mismo sitio.';

-- La llave del trabajo diario, solo su huella (sha256). La llave está en los secretos de GitHub.
create table public.job_keys (name text primary key, hash text not null);

alter table public.site_requests enable row level security;
alter table public.sites_found enable row level security;
alter table public.job_keys enable row level security;
revoke all on public.site_requests, public.sites_found, public.job_keys from anon, authenticated;

/* Pide un punto (o actualiza la petición de ese mismo punto propio). Como mucho 60 peticiones abiertas por persona. */
create function public.site_request(site_id text, name text, cc text, lat double precision, lon double precision, how text) returns void language plpgsql security definer set search_path = '' as $$
#variable_conflict use_variable
declare u uuid := public.need_user();
begin
  if (select count(*) from public.site_requests r where r.owner = u and r.status in ('pending', 'alone') and r.site_id <> site_request.site_id) >= 60 then raise exception 'too-many' using errcode = '54000'; end if;
  insert into public.site_requests as r (owner, site_id, name, cc, lat, lon, how) values (u, site_request.site_id, btrim(site_request.name), coalesce(site_request.cc, ''), site_request.lat, site_request.lon, site_request.how)
  on conflict on constraint site_requests_pkey do update set name = excluded.name, cc = excluded.cc, lat = excluded.lat, lon = excluded.lon, how = excluded.how, status = 'pending', result = null, checked_at = null;
end $$;

/* Las peticiones propias y en qué han quedado. */
create function public.site_requests_mine() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('siteId', r.site_id, 'name', r.name, 'status', r.status, 'result', r.result, 'at', r.created_at) order by r.created_at), '[]'::jsonb)
  from public.site_requests r where r.owner = public.need_user();
$$;

/* Los puntos públicos salidos de las peticiones: para todo el mundo, también sin cuenta. */
create function public.sites_found() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_array(f.id, f.name, f.lat, f.lon, f.cc, f.src, f.ref) order by f.id), '[]'::jsonb) from public.sites_found f;
$$;

create function public.job_ok(key text) returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if key is null or char_length(key) < 32 or not exists (select 1 from public.job_keys k where k.name = 'requests' and k.hash = encode(sha256(convert_to(key, 'utf8')), 'hex'))
  then raise exception 'bad-key' using errcode = '28000'; end if;
end $$;

/* Para el trabajo diario: lo que falta por mirar (y lo que se quedó solo, por si ahora lo pide más gente).
   Quién lo pidió no sale: solo una marca que distingue a una persona de otra en esta misma lista. */
create function public.site_requests_open(key text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.job_ok(key);
  return (select coalesce(jsonb_agg(jsonb_build_object('who', encode(sha256(convert_to(r.owner::text || key, 'utf8')), 'hex'), 'siteId', r.site_id, 'name', r.name, 'cc', r.cc, 'lat', r.lat, 'lon', r.lon, 'how', r.how, 'status', r.status)), '[]'::jsonb)
    from public.site_requests r where r.status in ('pending', 'alone') and r.created_at > now() - interval '1 year');
end $$;

/* Para el trabajo diario: la respuesta a cada petición y los puntos nuevos. `answers`: [{who, siteId, status, result}]; `fresh`: [{id, name, lat, lon, cc, src, ref}]. */
create function public.site_requests_settle(key text, answers jsonb, fresh jsonb) returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  perform public.job_ok(key);
  if jsonb_typeof(answers) is distinct from 'array' or jsonb_typeof(fresh) is distinct from 'array' or jsonb_array_length(answers) > 5000 or jsonb_array_length(fresh) > 2000 then raise exception 'too-much' using errcode = '54000'; end if;
  insert into public.sites_found (id, name, lat, lon, cc, src, ref)
    select x.id, x.name, x.lat, x.lon, coalesce(x.cc, ''), x.src, x.ref from jsonb_to_recordset(fresh) as x (id text, name text, lat double precision, lon double precision, cc text, src text, ref text)
  on conflict (id) do nothing;
  update public.site_requests r set status = x.status, result = x.result, checked_at = now()
    from jsonb_to_recordset(answers) as x (who text, "siteId" text, status text, result jsonb)
    where r.site_id = x."siteId" and encode(sha256(convert_to(r.owner::text || key, 'utf8')), 'hex') = x.who and x.status in ('known', 'found', 'public', 'alone');
  get diagnostics n = row_count; return n;
end $$;

revoke all on function public.site_request(text, text, text, double precision, double precision, text), public.site_requests_mine(), public.sites_found(), public.job_ok(text), public.site_requests_open(text), public.site_requests_settle(text, jsonb, jsonb) from public;
grant execute on function public.site_request(text, text, text, double precision, double precision, text), public.site_requests_mine() to authenticated;
grant execute on function public.sites_found() to anon, authenticated;
grant execute on function public.site_requests_open(text), public.site_requests_settle(text, jsonb, jsonb) to anon;
