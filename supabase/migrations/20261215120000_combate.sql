-- Combate entre amigos en un punto. Quien reta elige el punto y su equipo; el otro elige el suyo sin ver el primero.
-- El resultado lo calcula cada aparato con la misma función (src/lib/duel.ts) sobre lo guardado aquí: la fauna del punto ese día y los dos equipos.

create table public.duels (
  id uuid primary key default gen_random_uuid(),
  a uuid not null references public.profiles on delete cascade,
  b uuid not null references public.profiles on delete cascade,
  site jsonb not null check (jsonb_typeof(site) = 'object' and octet_length(site::text) <= 2000),
  fauna jsonb not null check (jsonb_typeof(fauna) = 'array' and jsonb_array_length(fauna) between 1 and 600 and octet_length(fauna::text) <= 60000),
  a_team jsonb not null check (jsonb_typeof(a_team) = 'array' and jsonb_array_length(a_team) between 1 and 5 and octet_length(a_team::text) <= 2000),
  b_team jsonb check (b_team is null or (jsonb_typeof(b_team) = 'array' and jsonb_array_length(b_team) between 1 and 5 and octet_length(b_team::text) <= 2000)),
  made_at timestamptz not null default now(),
  done_at timestamptz,
  check (a <> b)
);
comment on table public.duels is 'Un reto: a reta a b en un punto. b_team es nulo hasta que b elige; hasta entonces nadie ve el equipo del otro.';
comment on column public.duels.fauna is 'La fauna del punto el día del reto: [[nombre científico, observaciones], …]. Así los dos calculan lo mismo aunque cambien los datos.';
create index duels_a on public.duels (a, made_at desc);
create index duels_b on public.duels (b, made_at desc);
alter table public.duels enable row level security;
revoke all on public.duels from anon, authenticated;

/* Cada combate visto por quien pregunta: su equipo siempre; el del otro, solo cuando los dos han elegido. */
create function public.duel_json(x public.duels, u uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', x.id, 'mine', x.a = u, 'rival', jsonb_build_object('id', p.id, 'name', p.name, 'color', p.color), 'site', x.site, 'fauna', x.fauna,
    'a', case when x.a = u or x.b_team is not null then x.a_team end, 'b', case when x.b = u or x.b_team is not null then x.b_team end,
    'made', x.made_at, 'done', x.done_at)
  from public.profiles p where p.id = case when x.a = u then x.b else x.a end
$$;

create function public.duel_make(rival uuid, site jsonb, fauna jsonb, team jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.need_user(); x public.duels;
begin
  if not exists (select 1 from public.friends f where f.owner = u and f.friend = rival) then raise exception 'not-friend' using errcode = '42501'; end if;
  if (select count(*) from public.duels d where d.a = u and d.done_at is null) >= 20 then raise exception 'too-many' using errcode = '54000'; end if;
  insert into public.duels (a, b, site, fauna, a_team) values (u, rival, site, fauna, team) returning * into x;
  return public.duel_json(x, u);
end $$;

create function public.duel_pick(id uuid, team jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.need_user(); x public.duels;
begin
  update public.duels d set b_team = team, done_at = now() where d.id = duel_pick.id and d.b = u and d.b_team is null returning * into x;
  if x.id is null then raise exception 'gone' using errcode = 'P0002'; end if;
  return public.duel_json(x, u);
end $$;

create function public.duels_mine() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := public.need_user();
begin
  return (select coalesce(jsonb_agg(public.duel_json(d, u) order by d.made_at desc), '[]') from (select * from public.duels d where d.a = u or d.b = u order by d.made_at desc limit 60) d);
end $$;

/* Rechazar o retirar un reto que aún no se ha jugado. */
create function public.duel_drop(id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := public.need_user();
begin delete from public.duels d where d.id = duel_drop.id and (d.a = u or d.b = u) and d.done_at is null; end $$;

revoke execute on function public.duel_json(public.duels, uuid), public.duel_make(uuid, jsonb, jsonb, jsonb), public.duel_pick(uuid, jsonb), public.duels_mine(), public.duel_drop(uuid) from public, anon, authenticated;
grant execute on function public.duel_make(uuid, jsonb, jsonb, jsonb), public.duel_pick(uuid, jsonb), public.duels_mine(), public.duel_drop(uuid) to authenticated;
