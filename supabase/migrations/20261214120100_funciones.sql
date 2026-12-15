-- Las funciones son la única puerta que usa la web (`rpc`).

create function public.need_user() returns uuid language plpgsql stable set search_path = '' as $$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'signed-out' using errcode = '28000'; end if;
  if not exists (select 1 from public.profiles where id = u) then raise exception 'no-profile' using errcode = '28000'; end if;
  return u;
end $$;

/* Inmersión completa, para su dueño. */
create function public.dive_json(d public.dives) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object('id', d.id, 'date', d.day::text || coalesce('T' || to_char(d.at, 'HH24:MI'), ''), 'name', d.name, 'siteId', d.site_id, 'lat', d.lat, 'lon', d.lon,
      'maxDepth', d.max_depth, 'duration', d.duration, 'temp', d.temp, 'buddy', d.buddy, 'notes', d.notes, 'source', d.source, 'profile', d.profile, 'shift', d.shift))
    || jsonb_build_object('species', coalesce((select jsonb_agg(s.sci order by s.sci) from public.dive_species s where s.owner = d.owner and s.dive_id = d.id), '[]'::jsonb))
$$;

/* Lo único de una inmersión que sale hacia otra persona: ni notas, ni compañero, ni temperatura, ni perfil, ni hora.
   Los puntos propios viajan con nombre y posición, sin su id. */
create function public.dive_shared(d public.dives) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object('id', d.owner::text || ':' || d.id, 'date', d.day::text, 'name', coalesce(nullif(d.name, ''), s.name, ''), 'siteId', case when s.id is null then d.site_id end,
      'lat', coalesce(d.lat, s.lat), 'lon', coalesce(d.lon, s.lon), 'maxDepth', d.max_depth, 'duration', d.duration, 'source', 'manual'))
    || jsonb_build_object('species', coalesce((select jsonb_agg(x.sci order by x.sci) from public.dive_species x where x.owner = d.owner and x.dive_id = d.id), '[]'::jsonb))
  from (select 1) one left join public.sites s on s.owner = d.owner and s.id = d.site_id and not s.deleted
$$;

-- ───────────── cuenta ─────────────

create function public.profile_mine() returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'name', p.name, 'color', p.color, 'lang', p.lang, 'guided', p.guided_at is not null) from public.profiles p where p.id = auth.uid()
$$;

/* Crea o cambia el perfil. Se llama al entrar por primera vez, con el nombre de Google. */
create function public.profile_save(name text, color text default null, lang text default null, guided boolean default null) returns jsonb
language plpgsql set search_path = '' as $$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'signed-out' using errcode = '28000'; end if;
  insert into public.profiles as x (id, name, color, lang, guided_at)
    values (u, left(btrim(profile_save.name), 40), coalesce(profile_save.color, (array['#ff9ac1', '#b8f06a', '#4fd8ff', '#c9a8ff', '#ffb066'])[1 + abs(hashtext(u::text) % 5)]), coalesce(profile_save.lang, 'ca'), case when guided then now() end)
  on conflict (id) do update set name = excluded.name, color = coalesce(profile_save.color, x.color), lang = coalesce(profile_save.lang, x.lang), guided_at = coalesce(x.guided_at, excluded.guided_at);
  return public.profile_mine();
end $$;

/* Borra a la persona y, en cascada, todo lo suyo. Las fotos de Storage las quita antes el cliente. */
create function public.account_delete() returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'signed-out' using errcode = '28000'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- ───────────── sincronizar ─────────────

/* Una sola ida y vuelta: guarda los cambios del dispositivo y devuelve lo que ha cambiado desde `since`.
   Gana la edición más reciente. El cerrojo por persona evita que, con dos dispositivos a la vez, uno se salte una marca.
   De lo borrado solo queda el id, para que los demás dispositivos se enteren. */
create function public.sync(changes jsonb, since bigint) returns jsonb language plpgsql set search_path = '' as $$
declare u uuid := public.need_user(); cap timestamptz := now() + interval '5 minutes'; kept text[];
  d_in jsonb := coalesce(changes -> 'dives', '[]'); s_in jsonb := coalesce(changes -> 'sites', '[]'); m_in jsonb := coalesce(changes -> 'media', '[]');
begin
  perform pg_advisory_xact_lock(hashtextextended(u::text, 7));
  if (select count(*) from public.dives where owner = u) + jsonb_array_length(d_in) > 20000 or (select count(*) from public.media where owner = u) + jsonb_array_length(m_in) > 20000
     or (select count(*) from public.sites where owner = u) + jsonb_array_length(s_in) > 5000 then raise exception 'too-much' using errcode = '54000'; end if;

  insert into public.sites as t (owner, id, name, lat, lon, edited_at, deleted)
    select distinct on (x.id) u, x.id, left(coalesce(x.name, ''), 120), x.lat, x.lon, least(x.edited, cap), coalesce(x.gone, false)
    from jsonb_to_recordset(s_in) as x (id text, name text, lat float8, lon float8, edited timestamptz, gone boolean) order by x.id, x.edited desc
  on conflict (owner, id) do update set name = excluded.name, lat = excluded.lat, lon = excluded.lon, edited_at = excluded.edited_at, deleted = excluded.deleted
    where excluded.edited_at >= t.edited_at;

  with put as (
    insert into public.dives as t (owner, id, day, at, name, site_id, lat, lon, max_depth, duration, temp, buddy, notes, source, profile, shift, edited_at, deleted)
      select distinct on (x.id) u, x.id, left(x.date, 10)::date, case when char_length(x.date) >= 16 then substr(x.date, 12, 5)::time end, left(coalesce(x.name, ''), 200), x."siteId", x.lat, x.lon,
        x."maxDepth", x.duration, x.temp, left(x.buddy, 200), left(x.notes, 10000), coalesce(x.source, 'manual'), x.profile, x.shift, least(x.edited, cap), coalesce(x.gone, false)
      from jsonb_to_recordset(d_in) as x (id text, date text, name text, "siteId" text, lat float8, lon float8, "maxDepth" float8, duration float8, temp float8, buddy text, notes text, source text, profile jsonb, shift int, edited timestamptz, gone boolean)
      order by x.id, x.edited desc
    on conflict (owner, id) do update set day = excluded.day, at = excluded.at, name = excluded.name, site_id = excluded.site_id, lat = excluded.lat, lon = excluded.lon, max_depth = excluded.max_depth, duration = excluded.duration,
      temp = excluded.temp, buddy = excluded.buddy, notes = excluded.notes, source = excluded.source, profile = excluded.profile, shift = excluded.shift, edited_at = excluded.edited_at, deleted = excluded.deleted
      where excluded.edited_at >= t.edited_at
    returning t.id)
  select array_agg(id) into kept from put;
  delete from public.dive_species where owner = u and dive_id = any (kept);
  insert into public.dive_species (owner, dive_id, sci)
    select distinct u, x.id, left(btrim(s.sci), 120)
    from jsonb_to_recordset(d_in) as x (id text, species jsonb, gone boolean), lateral jsonb_array_elements_text(case when jsonb_typeof(x.species) = 'array' then x.species else '[]' end) as s (sci)
    where x.id = any (kept) and not coalesce(x.gone, false) and btrim(s.sci) <> ''
  on conflict do nothing;

  insert into public.media as t (owner, id, kind, name, size, site_id, dive_id, lat, lon, taken, small, drive_id, seen, marks, link, edited_at, deleted)
    select distinct on (x.id) u, x.id, coalesce(x.kind, 'photo'), left(coalesce(x.name, ''), 200), coalesce(x.size, 0), x."siteId", x."diveId", x.lat, x.lon, x.taken, coalesce(x.small, false), x."driveId", x.seen, x.marks, x.link, least(x.edited, cap), coalesce(x.gone, false)
    from jsonb_to_recordset(m_in) as x (id text, kind text, name text, size bigint, "siteId" text, "diveId" text, lat float8, lon float8, taken timestamp, small boolean, "driveId" text, seen text[], marks jsonb, link jsonb, edited timestamptz, gone boolean) order by x.id, x.edited desc
  on conflict (owner, id) do update set name = excluded.name, size = excluded.size, site_id = excluded.site_id, dive_id = excluded.dive_id, lat = excluded.lat, lon = excluded.lon, taken = excluded.taken,
    small = not excluded.deleted and (excluded.small or t.small), drive_id = case when not excluded.deleted then coalesce(excluded.drive_id, t.drive_id) end, seen = case when not excluded.deleted then coalesce(excluded.seen, t.seen) end,
    marks = case when not excluded.deleted then coalesce(excluded.marks, t.marks) end, link = case when not excluded.deleted then coalesce(excluded.link, t.link) end, edited_at = excluded.edited_at, deleted = excluded.deleted
    where excluded.edited_at >= t.edited_at;

  return jsonb_build_object(
    'rev', greatest(since, (select max(r) from (select max(rev) r from public.dives where owner = u union all select max(rev) from public.sites where owner = u union all select max(rev) from public.media where owner = u) m)),
    'dives', (select coalesce(jsonb_agg((case when d.deleted then jsonb_build_object('id', d.id, 'gone', true) else public.dive_json(d) end) || jsonb_build_object('edited', d.edited_at)), '[]') from public.dives d where d.owner = u and d.rev > since),
    'sites', (select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', s.id, 'name', s.name, 'lat', s.lat, 'lon', s.lon, 'gone', s.deleted, 'edited', s.edited_at))), '[]') from public.sites s where s.owner = u and s.rev > since),
    'media', (select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', m.id, 'kind', m.kind, 'name', m.name, 'size', m.size, 'siteId', m.site_id, 'diveId', m.dive_id, 'lat', m.lat, 'lon', m.lon,
      'taken', to_char(m.taken, 'YYYY-MM-DD"T"HH24:MI:SS'), 'small', m.small, 'driveId', m.drive_id, 'seen', m.seen, 'marks', m.marks, 'link', m.link, 'gone', m.deleted, 'edited', m.edited_at))), '[]') from public.media m where m.owner = u and m.rev > since),
    'profile', public.profile_mine());
end $$;

-- ───────────── amigos ─────────────

/* `known` es {amigo: marca}: solo vuelven a viajar los diarios que han cambiado. */
create function public.friends_pull(known jsonb default '{}') returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := public.need_user();
begin
  return (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'color', p.color, 'shown', f.shown, 'since', f.since, 'rev', r.rev)
      || case when (known ->> p.id::text)::bigint = r.rev then '{}'::jsonb
         else jsonb_build_object('dives', (select coalesce(jsonb_agg(public.dive_shared(d) order by d.day, d.at), '[]') from public.dives d where d.owner = p.id and not d.deleted)) end order by p.name), '[]')
    from public.friends f join public.profiles p on p.id = f.friend,
      lateral (select coalesce(greatest((select max(d.rev) from public.dives d where d.owner = p.id), (select max(s.rev) from public.sites s where s.owner = p.id)), 0) as rev) r
    where f.owner = u);
end $$;

create function public.friend_set(friend uuid, shown boolean) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := public.need_user();
begin update public.friends f set shown = friend_set.shown where f.owner = u and f.friend = friend_set.friend; end $$;

create function public.friend_remove(friend uuid) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := public.need_user();
begin delete from public.friends f where (f.owner = u and f.friend = friend_remove.friend) or (f.owner = friend_remove.friend and f.friend = u); end $$;

create function public.befriend(a uuid, b uuid) returns void language sql security definer set search_path = '' as $$
  insert into public.friends (owner, friend) select x.o, x.f from (values (a, b), (b, a)) x (o, f) where a <> b
  on conflict do nothing
$$;

/* El enlace de cada uno: sirve 30 días y para varias personas. `renew` anula el anterior. */
create function public.invite_mine(renew boolean default false) returns text language plpgsql security definer set search_path = '' as $$
declare u uuid := public.need_user(); c text;
begin
  if renew then delete from public.invites i where i.owner = u; else delete from public.invites i where i.owner = u and i.expires_at < now() + interval '3 days'; end if;
  insert into public.invites (code, owner) values (replace(gen_random_uuid()::text, '-', ''), u) on conflict (owner) do nothing;
  select i.code into c from public.invites i where i.owner = u; return c;
end $$;

create function public.invite_peek(code text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', p.name, 'color', p.color, 'dives', (select count(*) from public.dives d where d.owner = p.id and not d.deleted), 'self', p.id is not distinct from auth.uid(),
    'friend', exists (select 1 from public.friends f where f.owner = auth.uid() and f.friend = p.id))
  from public.invites i join public.profiles p on p.id = i.owner where i.code = invite_peek.code and i.expires_at > now()
$$;

create function public.invite_accept(code text) returns uuid language plpgsql security definer set search_path = '' as $$
declare u uuid := public.need_user(); o uuid;
begin
  select i.owner into o from public.invites i where i.code = invite_accept.code and i.expires_at > now();
  if o is null then raise exception 'gone' using errcode = 'P0002'; end if;
  perform public.befriend(o, u); return o;
end $$;

-- ───────────── regalos ─────────────

create function public.gift_make(to_name text, from_name text, letter text default '', opens_at timestamptz default null, dives text[] default '{}') returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.need_user(); g public.gifts;
begin
  if (select count(*) from public.gifts x where x.giver = u and x.created_at > now() - interval '1 day') >= 30 then raise exception 'too-much' using errcode = '54000'; end if;
  insert into public.gifts (giver, to_name, from_name, letter, opens_at) values (u, btrim(gift_make.to_name), btrim(gift_make.from_name), btrim(coalesce(gift_make.letter, '')), gift_make.opens_at) returning * into g;
  insert into public.gift_dives (gift_id, owner, dive_id) select g.id, u, d.id from public.dives d where d.owner = u and not d.deleted and d.id = any (gift_make.dives[1:40]);
  return jsonb_build_object('id', g.id, 'code', g.code);
end $$;

create function public.gifts_mine() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', g.id, 'code', g.code, 'to', g.to_name, 'from', g.from_name, 'opensAt', g.opens_at, 'createdAt', g.created_at, 'openedAt', g.opened_at, 'claimedAt', g.claimed_at, 'claimedBy', g.claimed_by, 'told', g.told_at is not null)) order by g.created_at desc), '[]')
  from public.gifts g where g.giver = auth.uid()
$$;

create function public.gift_told(id uuid) returns void language sql security definer set search_path = '' as $$
  update public.gifts g set told_at = now() where g.id = gift_told.id and g.giver = auth.uid()
$$;

create function public.gift_cancel(id uuid) returns void language sql security definer set search_path = '' as $$
  delete from public.gifts g where g.id = gift_cancel.id and g.giver = auth.uid() and g.claimed_at is null
$$;

/* Lo ve quien tiene el enlace, aún sin cuenta. Antes de la fecha no sale ni la carta, salvo a quien lo regala. */
create function public.gift_peek(code text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object('to', g.to_name, 'from', g.from_name, 'color', p.color, 'opensAt', g.opens_at, 'locked', coalesce(g.opens_at > now() and g.giver is distinct from auth.uid(), false), 'own', g.giver is not distinct from auth.uid()))
    || case when g.opens_at > now() and g.giver is distinct from auth.uid() then '{}'::jsonb else jsonb_build_object('letter', g.letter, 'mine', g.claimed_by is not null and g.claimed_by is not distinct from auth.uid(), 'taken', g.claimed_at is not null and g.claimed_by is distinct from auth.uid(),
      'dives', (select coalesce(jsonb_agg(public.dive_shared(d) order by d.day, d.at, d.id), '[]') from public.gift_dives x join public.dives d on d.owner = x.owner and d.id = x.dive_id and not d.deleted where x.gift_id = g.id)) end
  from public.gifts g join public.profiles p on p.id = g.giver where g.code = gift_peek.code
$$;

create function public.gift_open(code text) returns void language sql security definer set search_path = '' as $$
  update public.gifts g set opened_at = now() where g.code = gift_open.code and g.opened_at is null and (g.opens_at is null or g.opens_at <= now()) and g.giver is distinct from auth.uid()
$$;

/* Se lo queda: ya son amigos y las inmersiones juntos pasan a su diario, sin animales: eso lo apunta quien los vio. */
create function public.gift_claim(code text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.need_user(); g public.gifts; mark text;
begin
  select * into g from public.gifts x where x.code = gift_claim.code for update;
  if g.id is null then raise exception 'gone' using errcode = 'P0002'; end if;
  if g.giver = u then raise exception 'own' using errcode = '42501'; end if;
  if g.opens_at > now() then raise exception 'locked' using errcode = '42501'; end if;
  if g.claimed_at is not null and g.claimed_by is distinct from u then raise exception 'taken' using errcode = '42501'; end if;
  mark := 'g' || replace(g.id::text, '-', '') || '-';
  if g.claimed_at is null then
    update public.gifts set claimed_by = u, claimed_at = now(), opened_at = coalesce(opened_at, now()) where id = g.id;
    perform public.befriend(g.giver, u);
    insert into public.dives (owner, id, day, at, name, site_id, lat, lon, max_depth, duration, temp, buddy, source, edited_at)
      select u, mark || row_number() over (order by d.day, d.at, d.id), d.day, d.at, coalesce(nullif(d.name, ''), s.name, ''), case when s.id is null then d.site_id end, coalesce(d.lat, s.lat), coalesce(d.lon, s.lon), d.max_depth, d.duration, d.temp, g.from_name, 'manual', now()
      from public.gift_dives x join public.dives d on d.owner = x.owner and d.id = x.dive_id and not d.deleted left join public.sites s on s.owner = d.owner and s.id = d.site_id and not s.deleted where x.gift_id = g.id
    on conflict do nothing;
  end if;
  return jsonb_build_object('giver', g.giver, 'from', g.from_name, 'dives', (select coalesce(jsonb_agg(d.id order by d.day, d.at, d.id), '[]') from public.dives d where d.owner = u and not d.deleted and starts_with(d.id, mark)));
end $$;

-- ───────────── quién puede llamar a qué ─────────────

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.need_user(), public.dive_json(public.dives), public.profile_save(text, text, text, boolean), public.profile_mine(), public.account_delete(), public.sync(jsonb, bigint),
  public.friends_pull(jsonb), public.friend_set(uuid, boolean), public.friend_remove(uuid), public.invite_mine(boolean), public.invite_accept(text),
  public.gift_make(text, text, text, timestamptz, text[]), public.gifts_mine(), public.gift_told(uuid), public.gift_cancel(uuid), public.gift_claim(text) to authenticated;
grant execute on function public.invite_peek(text), public.gift_peek(text), public.gift_open(text) to anon, authenticated;
