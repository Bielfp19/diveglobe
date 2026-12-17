-- De momento DiveGlobe solo se abre con un regalo: crea cuenta quien llega con uno; quien ya la tenía sigue entrando.
-- Quien llega sin regalo puede apuntarse a una lista de espera. Para abrir la web a todo el mundo:
--   update public.doors set open = true;
-- Con el regalo puede venir una foto de quienes bucearon juntos, y la página del regalo enseña qué cromos llegan verificados.

create table public.doors (
  one boolean primary key default true check (one),
  open boolean not null default false
);
insert into public.doors default values;
comment on table public.doors is 'Una sola fila. open = false: solo crea cuenta quien llega con un regalo.';

create table public.waitlist (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  name text check (char_length(name) <= 60),
  lang text check (lang in ('ca', 'es', 'en')),
  created_at timestamptz not null default now()
);
comment on table public.waitlist is 'Quien quiso entrar sin regalo, para avisarle cuando se abra. Se borra al crear la cuenta.';

alter table public.doors enable row level security;
alter table public.waitlist enable row level security;
revoke all on public.doors, public.waitlist from anon, authenticated;

/* ¿Se puede crear cuenta sin regalo? Para avisar antes de pasar por Google. */
create function public.doors_open() returns boolean language sql stable security definer set search_path = '' as $$
  select open from public.doors
$$;

/* Crea o cambia el perfil. La primera vez, con la puerta cerrada, hace falta un regalo que esa persona pueda abrir. */
drop function public.profile_save(text, text, text, boolean);
create function public.profile_save(name text, color text default null, lang text default null, guided boolean default null, gift text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'signed-out' using errcode = '28000'; end if;
  if not exists (select 1 from public.profiles where id = u) and not (select d.open from public.doors d)
     and not exists (select 1 from public.gifts g where g.code = profile_save.gift and (g.claimed_by is null or g.claimed_by = u) and (g.opens_at is null or g.opens_at <= now())) then
    raise exception 'closed' using errcode = '42501';
  end if;
  insert into public.profiles as x (id, name, color, lang, guided_at)
    values (u, left(btrim(profile_save.name), 40), coalesce(profile_save.color, (array['#ff9ac1', '#b8f06a', '#4fd8ff', '#c9a8ff', '#ffb066'])[1 + abs(hashtext(u::text) % 5)]), coalesce(profile_save.lang, 'ca'), case when guided then now() end)
  on conflict (id) do update set name = excluded.name, color = coalesce(profile_save.color, x.color), lang = coalesce(profile_save.lang, x.lang), guided_at = coalesce(x.guided_at, excluded.guided_at);
  delete from public.waitlist w where w.id = u;
  return public.profile_mine();
end $$;

/* Apuntarse a la lista de espera: con la cuenta de Google con la que se intentó entrar. */
create function public.waitlist_join(name text, lang text) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'signed-out' using errcode = '28000'; end if;
  insert into public.waitlist (id, email, name, lang)
    select u, x.email, left(btrim(coalesce(waitlist_join.name, '')), 60), case when waitlist_join.lang in ('ca', 'es', 'en') then waitlist_join.lang end from auth.users x where x.id = u
  on conflict (id) do update set name = excluded.name, lang = excluded.lang;
end $$;

-- ───────────── la foto y los cromos verificados del regalo ─────────────

alter table public.gifts add column photo text check (photo is null or (photo like 'data:image/jpeg;base64,%' and char_length(photo) < 400000));
comment on column public.gifts.photo is 'Foto opcional de quienes bucearon juntos, ya reducida en el navegador (JPEG en base64).';

/* Pone o quita la foto de un regalo propio que aún no se ha abierto. */
create function public.gift_photo(id uuid, photo text) returns void language sql security definer set search_path = '' as $$
  update public.gifts g set photo = nullif(gift_photo.photo, '') where g.id = gift_photo.id and g.giver = auth.uid() and g.claimed_at is null
$$;

/* Lo que se ve al abrir el enlace. Ahora también la foto y los animales que quien regala tiene verificados en esas inmersiones. */
create or replace function public.gift_peek(code text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object('to', g.to_name, 'from', g.from_name, 'color', p.color, 'opensAt', g.opens_at, 'locked', coalesce(g.opens_at > now() and g.giver is distinct from auth.uid(), false), 'own', g.giver is not distinct from auth.uid()))
    || case when g.opens_at > now() and g.giver is distinct from auth.uid() then '{}'::jsonb else jsonb_strip_nulls(jsonb_build_object('letter', g.letter, 'photo', g.photo,
      'mine', g.claimed_by is not null and g.claimed_by is not distinct from auth.uid(), 'taken', g.claimed_at is not null and g.claimed_by is distinct from auth.uid(),
      'dives', (select coalesce(jsonb_agg(public.dive_shared(d) order by d.day, d.at, d.id), '[]') from public.gift_dives x join public.dives d on d.owner = x.owner and d.id = x.dive_id and not d.deleted where x.gift_id = g.id),
      'proof', (select coalesce(jsonb_agg(distinct s.sci), '[]') from public.gift_dives x join public.dive_species s on s.owner = x.owner and s.dive_id = x.dive_id
        where x.gift_id = g.id and exists (select 1 from public.media m where m.owner = g.giver and not m.deleted and (
          lower(s.sci) = any (select lower(n) from unnest(m.seen) n) or exists (select 1 from jsonb_array_elements(coalesce(m.marks, '[]')) e where lower(e ->> 1) = lower(s.sci))))))) end
  from public.gifts g join public.profiles p on p.id = g.giver where g.code = gift_peek.code
$$;

revoke execute on function public.doors_open(), public.profile_save(text, text, text, boolean, text), public.waitlist_join(text, text), public.gift_photo(uuid, text) from public, anon;
grant execute on function public.doors_open() to anon, authenticated;
grant execute on function public.profile_save(text, text, text, boolean, text), public.waitlist_join(text, text), public.gift_photo(uuid, text) to authenticated;
