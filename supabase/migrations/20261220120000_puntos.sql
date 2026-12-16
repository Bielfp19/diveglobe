-- Puntos y clasificaciones. 1 punto por inmersión (3 al día como mucho), 3 por región nueva, 10 por país nuevo y 10 por misión
-- completada. Entre amigos cuenta todo; en la mundial solo las inmersiones verificadas, y solo sale quien quiere.
-- Las cuentas las hace el servidor: el navegador no puede escribirse los puntos.

alter table public.profiles add column ranking boolean not null default false;
comment on column public.profiles.ranking is 'Si sale en la clasificación mundial (nombre, color y puntos). Por defecto, no.';

-- País y región de cada punto público (los puntos son archivos estáticos). Lo carga scripts/data/build_site_meta.py.
create table public.site_meta (
  id text primary key check (char_length(id) <= 80),
  cc text not null default '' check (char_length(cc) <= 2),
  region text not null default '' check (char_length(region) <= 120)
);
comment on table public.site_meta is 'País (ISO) y región de GeoNames de cada punto de sites.json y extra.json. Sin región: lejos de cualquier población.';

-- La misión de cada inmersión, o la que se abrió en la ficha de un punto antes de bucear (key = «punto@día»).
create table public.missions (
  owner uuid not null references public.profiles on delete cascade,
  key text not null check (char_length(key) between 1 and 130),
  site_id text check (char_length(site_id) <= 80),
  day date,
  species text[] not null check (cardinality(species) between 1 and 12 and char_length(array_to_string(species, '')) <= 1500),
  opened_at timestamptz not null default now(),
  primary key (owner, key)
);
comment on table public.missions is 'Los seis animales de cada sobre abierto. No cambian una vez abiertos.';

alter table public.site_meta enable row level security;
alter table public.missions enable row level security;
revoke all on public.site_meta, public.missions from anon, authenticated;

/* Sube las misiones que este aparato tiene y el servidor no, y devuelve todas. Las que ya estaban no cambian. */
create function public.missions_sync(list jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.need_user();
begin
  if jsonb_typeof(list) is distinct from 'array' or jsonb_array_length(list) > 2000 then raise exception 'too-much' using errcode = '54000'; end if;
  insert into public.missions (owner, key, site_id, day, species)
    select u, x.key, x."siteId", x.day, x.species from jsonb_to_recordset(list) as x (key text, "siteId" text, day date, species text[])
    where x.key is not null and x.species is not null
  on conflict do nothing;
  if (select count(*) from public.missions where owner = u) > 20000 then raise exception 'too-much' using errcode = '54000'; end if;
  return (select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('key', m.key, 'siteId', m.site_id, 'day', m.day, 'species', m.species)) order by m.opened_at), '[]')
    from public.missions m where m.owner = u);
end $$;

create function public.km(a float8, b float8, c float8, d float8) returns float8 language sql immutable set search_path = '' as $$
  select 12742 * asin(sqrt(power(sin(radians(c - a) / 2), 2) + cos(radians(a)) * cos(radians(c)) * power(sin(radians(d - b) / 2), 2)))
$$;

/* Los puntos de una persona en un año (o de siempre, con season null). Con strict, solo las inmersiones verificadas:
   - del archivo de un ordenador de buceo con perfil, o con profundidad y tiempo;
   - o con una foto o un vídeo hecho ese día (±1) en esa inmersión o en ese punto, y, si la foto lleva posición, a menos de 5 km.
   Una misión está completa si los animales de su sobre están todos en una inmersión hecha (no solo apuntada) de ese punto y ese día. */
create function public.score_of(u uuid, season int, strict boolean) returns jsonb language sql stable set search_path = '' as $$
  with d as (
    select d.id, d.day, d.site_id, coalesce(m.cc, '') as cc, coalesce(m.region, '') as region,
      (d.source <> 'manual' or d.max_depth is not null or d.duration is not null or d.profile is not null
        or exists (select 1 from public.media x where x.owner = u and not x.deleted and x.dive_id = d.id)) as logged,
      ((d.source <> 'manual' and (d.profile is not null or (d.max_depth is not null and d.duration is not null)))
        or exists (select 1 from public.media x where x.owner = u and not x.deleted and x.taken is not null
          and (x.dive_id = d.id or (x.site_id is not null and x.site_id = d.site_id))
          and x.taken::date between d.day - 1 and d.day + 1
          and (x.lat is null or d.lat is null or public.km(x.lat, x.lon, d.lat, d.lon) < 5))) as verified
    from public.dives d left join public.site_meta m on m.id = d.site_id
    where d.owner = u and not d.deleted and d.day is not null and (season is null or extract(year from d.day)::int = season)
  ), e as (select * from d where not strict or verified),
  days as (select least(count(*), 3) as n from e group by day),
  done as (
    select m.key from public.missions m
    where m.owner = u and exists (
      select 1 from e where e.logged and (e.id = m.key or (e.site_id = m.site_id and e.day = m.day))
        and not exists (select 1 from unnest(m.species) as s (sci) where not exists (
          select 1 from public.dive_species ds where ds.owner = u and ds.dive_id = e.id and lower(btrim(ds.sci)) = lower(btrim(s.sci)))))
  ), n as (
    select (select count(*) from e)::int as dives, coalesce((select sum(n) from days), 0)::int as scored,
      (select count(distinct cc || '|' || region) from e where cc <> '' and region <> '')::int as zones,
      (select count(distinct cc) from e where cc <> '')::int as countries, (select count(*) from done)::int as missions,
      (select count(*) from d where not verified)::int as unverified,
      (select cc from e where cc <> '' group by cc order by count(*) desc, cc limit 1) as home
  )
  select jsonb_strip_nulls(jsonb_build_object('points', scored + 3 * zones + 10 * countries + 10 * missions, 'dives', dives, 'scored', scored,
    'zones', zones, 'countries', countries, 'missions', missions, 'unverified', unverified, 'home', home)) from n
$$;

/* Los tuyos: todo y solo lo verificado, y si sales en la mundial. */
create function public.score_mine(season int default null) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := public.need_user();
begin
  return jsonb_build_object('all', public.score_of(u, season, false), 'verified', public.score_of(u, season, true),
    'ranking', (select p.ranking from public.profiles p where p.id = u));
end $$;

/* Tú y tus amigos, con todo lo que habéis buceado. */
create function public.score_friends(season int default null) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := public.need_user();
begin
  return (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'color', p.color, 'me', p.id = u) || s.v order by (s.v ->> 'points')::int desc, p.name), '[]')
    from public.profiles p, lateral (select public.score_of(p.id, season, false) as v) s
    where p.id = u or p.id in (select f.friend from public.friends f where f.owner = u));
end $$;

/* La mundial: solo lo verificado y solo quien ha querido salir. Los tres primeros, los cinco de delante y de detrás de ti,
   cuántos sois y tu puesto entre los de tu país (el país donde más has buceado). Si no sales, el puesto que tendrías. */
create function public.score_world(season int default null) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := public.need_user(); mine jsonb := public.score_of(u, season, true); shown boolean; out jsonb;
begin
  select p.ranking into shown from public.profiles p where p.id = u;
  with r as (
    select p.id, p.name, p.color, s.v, (s.v ->> 'points')::int as pts, s.v ->> 'home' as home
    from public.profiles p, lateral (select public.score_of(p.id, season, true) as v) s
    where p.ranking and (s.v ->> 'points')::int > 0
  ), k as (select r.*, rank() over (order by pts desc) as rk, row_number() over (order by pts desc, name, id) as rn from r),
  me as (select rk, rn from k where id = u)
  select jsonb_build_object(
    'total', (select count(*) from k),
    'shown', shown,
    'top', (select coalesce(jsonb_agg(jsonb_build_object('rank', rk, 'name', name, 'color', color, 'points', pts, 'missions', (v ->> 'missions')::int, 'me', id = u) order by rn), '[]') from k where rn <= 3),
    'near', (select coalesce(jsonb_agg(jsonb_build_object('rank', k.rk, 'name', k.name, 'color', k.color, 'points', k.pts, 'missions', (k.v ->> 'missions')::int, 'me', k.id = u) order by k.rn), '[]')
      from k, me where k.rn > 3 and k.rn between me.rn - 5 and me.rn + 5),
    'rank', (select rk from me),
    'would', case when (mine ->> 'points')::int > 0 then (select count(*) + 1 from k where pts > (mine ->> 'points')::int and id <> u) end,
    'home', mine ->> 'home',
    'homeRank', case when mine ? 'home' and (mine ->> 'points')::int > 0 then (select count(*) + 1 from k where home = mine ->> 'home' and pts > (mine ->> 'points')::int and id <> u) end,
    'homeTotal', case when mine ? 'home' then (select count(*) from k where home = mine ->> 'home' and id <> u) + case when (mine ->> 'points')::int > 0 then 1 else 0 end end
  ) into out;
  return jsonb_strip_nulls(out);
end $$;

/* Salir o no en la mundial. */
create function public.profile_ranking(shown boolean) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.need_user();
begin update public.profiles p set ranking = coalesce(profile_ranking.shown, false) where p.id = u; return public.profile_mine(); end $$;

create or replace function public.profile_mine() returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'name', p.name, 'color', p.color, 'lang', p.lang, 'guided', p.guided_at is not null, 'findable', p.findable, 'ranking', p.ranking)
  from public.profiles p where p.id = auth.uid()
$$;

revoke execute on function public.km(float8, float8, float8, float8), public.score_of(uuid, int, boolean), public.missions_sync(jsonb), public.score_mine(int),
  public.score_friends(int), public.score_world(int), public.profile_ranking(boolean) from public, anon, authenticated;
grant execute on function public.missions_sync(jsonb), public.score_mine(int), public.score_friends(int), public.score_world(int), public.profile_ranking(boolean) to authenticated;
