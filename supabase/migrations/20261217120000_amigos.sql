-- Amigos como en Strava, pero con un «sí» de los dos: se busca a la persona por el nombre y se le pide. Hasta que no acepta, no hay amistad
-- (ni globo, ni cromos, ni combates). Quien no quiere salir en el buscador solo se encuentra con su correo exacto, que nunca se enseña.

alter table public.profiles add column findable boolean not null default true;
comment on column public.profiles.findable is 'Si sale en el buscador de personas por su nombre. Con el correo exacto se encuentra siempre.';

create table public.asks (
  asker uuid not null references public.profiles on delete cascade,
  asked uuid not null references public.profiles on delete cascade,
  at timestamptz not null default now(),
  seen boolean not null default false,
  primary key (asker, asked),
  check (asker <> asked)
);
comment on table public.asks is 'Solicitudes de amistad pendientes. «seen»: quien la recibió dijo «ahora no»; quien la mandó no se entera.';
create index asks_asked on public.asks (asked);
alter table public.asks enable row level security;
revoke all on public.asks from anon, authenticated;

/* Minúsculas y sin acentos, para buscar «marti» y encontrar «Martí». */
create function public.fold(t text) returns text language sql immutable set search_path = '' as $$
  select translate(lower(t), 'àáâäãåèéêëìíîïòóôöõùúûüýÿñçł·', 'aaaaaaeeeeiiiiooooouuuuyyncl.')
$$;

/* Lo que se ve de alguien en el buscador y en las solicitudes: nombre, máscara, cuántas inmersiones y amigos en común. */
create function public.person_json(p uuid, u uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', x.id, 'name', x.name, 'color', x.color,
    'dives', (select count(*) from public.dives d where d.owner = x.id and not d.deleted),
    'common', (select count(*) from public.friends a join public.friends b on b.friend = a.friend and b.owner = x.id where a.owner = u),
    'state', case when exists (select 1 from public.friends f where f.owner = u and f.friend = x.id) then 'friend'
      when exists (select 1 from public.asks k where k.asker = u and k.asked = x.id) then 'sent'
      when exists (select 1 from public.asks k where k.asker = x.id and k.asked = u) then 'got' end)
  from public.profiles x where x.id = p
$$;

create function public.people_find(q text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := public.need_user(); k text := public.fold(btrim(coalesce(q, '')));
begin
  if char_length(k) < 3 or char_length(k) > 80 then return '[]'; end if;
  k := replace(replace(replace(k, '\', '\\'), '%', '\%'), '_', '\_');
  return (select coalesce(jsonb_agg(public.person_json(x.id, u) order by x.rank, x.name), '[]') from (
    select p.id, p.name, case when exists (select 1 from public.friends f where f.owner = u and f.friend = p.id) then 0 when public.fold(p.name) like k || '%' then 1 else 2 end as rank
    from public.profiles p
    where p.id <> u and ((p.findable and public.fold(p.name) like '%' || k || '%') or exists (select 1 from auth.users a where a.id = p.id and lower(a.email) = lower(btrim(q))))
    order by 3, p.name limit 12) x);
end $$;

/* Pedir amistad. Si el otro ya te la había pedido, sois amigos al momento. */
create function public.friend_ask(who uuid) returns text language plpgsql security definer set search_path = '' as $$
declare u uuid := public.need_user();
begin
  if who is null or who = u or not exists (select 1 from public.profiles p where p.id = who) then raise exception 'gone' using errcode = 'P0002'; end if;
  if exists (select 1 from public.friends f where f.owner = u and f.friend = who) then return 'friend'; end if;
  if exists (select 1 from public.asks k where k.asker = who and k.asked = u) then perform public.befriend(who, u); return 'friend'; end if;
  if exists (select 1 from public.asks k where k.asker = u and k.asked = who) then return 'sent'; end if;
  if (select count(*) from public.asks k where k.asker = u and k.at > now() - interval '1 day') >= 30 then raise exception 'too-many' using errcode = 'P0001'; end if;
  insert into public.asks (asker, asked) values (u, who) on conflict do nothing; return 'sent';
end $$;

/* Aceptar (amigos los dos) o «ahora no» (se guarda sin avisar a nadie). */
create function public.friend_answer(who uuid, yes boolean) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := public.need_user();
begin
  if not exists (select 1 from public.asks k where k.asker = who and k.asked = u) then raise exception 'gone' using errcode = 'P0002'; end if;
  if yes then perform public.befriend(who, u); else update public.asks k set seen = true where k.asker = who and k.asked = u; end if;
end $$;

create function public.friend_unask(who uuid) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := public.need_user();
begin delete from public.asks k where k.asker = u and k.asked = who; end $$;

/* Las que te han hecho (sin las de «ahora no») y las que esperan respuesta. */
create function public.asks_mine() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := public.need_user();
begin
  return jsonb_build_object(
    'got', (select coalesce(jsonb_agg(public.person_json(k.asker, u) || jsonb_build_object('at', k.at) order by k.at desc), '[]') from public.asks k where k.asked = u and not k.seen),
    'sent', (select coalesce(jsonb_agg(public.person_json(k.asked, u) || jsonb_build_object('at', k.at) order by k.at desc), '[]') from public.asks k where k.asker = u));
end $$;

/* Hacerse amigos borra lo que hubiera pendiente entre los dos, venga del enlace, de un regalo o de una solicitud. */
create or replace function public.befriend(a uuid, b uuid) returns void language sql security definer set search_path = '' as $$
  insert into public.friends (owner, friend) select x.o, x.f from (values (a, b), (b, a)) x (o, f) where a <> b on conflict do nothing;
  delete from public.asks k where (k.asker = a and k.asked = b) or (k.asker = b and k.asked = a);
$$;

create or replace function public.profile_mine() returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'name', p.name, 'color', p.color, 'lang', p.lang, 'guided', p.guided_at is not null, 'findable', p.findable) from public.profiles p where p.id = auth.uid()
$$;

create function public.profile_findable(findable boolean) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.need_user();
begin update public.profiles p set findable = coalesce(profile_findable.findable, true) where p.id = u; return public.profile_mine(); end $$;

revoke execute on function public.fold(text), public.person_json(uuid, uuid), public.people_find(text), public.friend_ask(uuid), public.friend_answer(uuid, boolean), public.friend_unask(uuid), public.asks_mine(), public.profile_findable(boolean) from public, anon, authenticated;
grant execute on function public.people_find(text), public.friend_ask(uuid), public.friend_answer(uuid, boolean), public.friend_unask(uuid), public.asks_mine(), public.profile_findable(boolean) to authenticated;
