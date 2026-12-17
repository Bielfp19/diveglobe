-- Foto de perfil privada para quien ya puede ver el nombre y el color.
alter table public.profiles add column photo text check (photo is null or (photo like 'data:image/jpeg;base64,%' and char_length(photo) < 80000));
comment on column public.profiles.photo is 'Foto cuadrada de 256 px, JPEG en base64, reducida en el navegador.';

create or replace function public.profile_mine() returns jsonb language sql stable set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object('id', p.id, 'name', p.name, 'color', p.color, 'photo', p.photo, 'lang', p.lang, 'guided', p.guided_at is not null, 'findable', p.findable, 'ranking', p.ranking))
  from public.profiles p where p.id = auth.uid()
$$;

create function public.profile_photo(photo text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.need_user();
begin
  update public.profiles p set photo = nullif(profile_photo.photo, '') where p.id = u;
  return public.profile_mine();
end $$;

create or replace function public.person_json(p uuid, u uuid) returns jsonb language sql stable set search_path = '' as $$
  select (jsonb_build_object('id', x.id, 'name', x.name, 'color', x.color,
    'dives', (select count(*) from public.dives d where d.owner = x.id and not d.deleted),
    'common', (select count(*) from public.friends a join public.friends b on b.friend = a.friend and b.owner = x.id where a.owner = u),
    'state', case when exists (select 1 from public.friends f where f.owner = u and f.friend = x.id) then 'friend'
      when exists (select 1 from public.asks k where k.asker = u and k.asked = x.id) then 'sent'
      when exists (select 1 from public.asks k where k.asker = x.id and k.asked = u) then 'got' end)
    || case when x.photo is null then '{}'::jsonb else jsonb_build_object('photo', x.photo) end)
  from public.profiles x where x.id = p
$$;

create or replace function public.friends_pull(known jsonb default '{}') returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := public.need_user();
begin
  return (select coalesce(jsonb_agg((jsonb_build_object('id', p.id, 'name', p.name, 'color', p.color, 'shown', f.shown, 'since', f.since, 'rev', r.rev)
      || case when p.photo is null then '{}'::jsonb else jsonb_build_object('photo', p.photo) end)
      || case when (known ->> p.id::text)::bigint = r.rev then '{}'::jsonb
         else jsonb_build_object('dives', (select coalesce(jsonb_agg(public.dive_shared(d) order by d.day, d.at), '[]') from public.dives d where d.owner = p.id and not d.deleted)) end order by p.name), '[]')
    from public.friends f join public.profiles p on p.id = f.friend,
      lateral (select coalesce(greatest((select max(d.rev) from public.dives d where d.owner = p.id), (select max(s.rev) from public.sites s where s.owner = p.id)), 0) as rev) r
    where f.owner = u);
end $$;

create or replace function public.duel_json(x public.duels, u uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', x.id, 'mine', x.a = u, 'rival', jsonb_strip_nulls(jsonb_build_object('id', p.id, 'name', p.name, 'color', p.color, 'photo', p.photo)), 'site', x.site, 'fauna', x.fauna,
    'a', case when x.a = u or x.b_team is not null then x.a_team end, 'b', case when x.b = u or x.b_team is not null then x.b_team end,
    'made', x.made_at, 'done', x.done_at)
  from public.profiles p where p.id = case when x.a = u then x.b else x.a end
$$;

create or replace function public.score_friends(season int default null) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := public.need_user();
begin
  return (select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', p.id, 'name', p.name, 'color', p.color, 'photo', p.photo, 'me', p.id = u) || s.v) order by (s.v ->> 'points')::int desc, p.name), '[]')
    from public.profiles p, lateral (select public.score_of(p.id, season, false) as v) s
    where p.id = u or p.id in (select f.friend from public.friends f where f.owner = u));
end $$;

create or replace function public.score_world(season int default null) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := public.need_user(); mine jsonb := public.score_of(u, season, true); shown boolean; out jsonb;
begin
  select p.ranking into shown from public.profiles p where p.id = u;
  with r as (
    select p.id, p.name, p.color, p.photo, s.v, (s.v ->> 'points')::int as pts, s.v ->> 'home' as home
    from public.profiles p, lateral (select public.score_of(p.id, season, true) as v) s
    where p.ranking and (s.v ->> 'points')::int > 0
  ), k as (select r.*, rank() over (order by pts desc) as rk, row_number() over (order by pts desc, name, id) as rn from r),
  me as (select rk, rn from k where id = u)
  select jsonb_build_object(
    'total', (select count(*) from k), 'shown', shown,
    'top', (select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('rank', rk, 'name', name, 'color', color, 'photo', photo, 'points', pts, 'missions', (v ->> 'missions')::int, 'me', id = u)) order by rn), '[]') from k where rn <= 3),
    'near', (select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('rank', k.rk, 'name', k.name, 'color', k.color, 'photo', k.photo, 'points', k.pts, 'missions', (k.v ->> 'missions')::int, 'me', k.id = u)) order by k.rn), '[]')
      from k, me where k.rn > 3 and k.rn between me.rn - 5 and me.rn + 5),
    'rank', (select rk from me),
    'would', case when (mine ->> 'points')::int > 0 then (select count(*) + 1 from k where pts > (mine ->> 'points')::int and id <> u) end,
    'home', mine ->> 'home',
    'homeRank', case when mine ? 'home' and (mine ->> 'points')::int > 0 then (select count(*) + 1 from k where home = mine ->> 'home' and pts > (mine ->> 'points')::int and id <> u) end,
    'homeTotal', case when mine ? 'home' then (select count(*) from k where home = mine ->> 'home' and id <> u) + case when (mine ->> 'points')::int > 0 then 1 else 0 end end
  ) into out;
  return jsonb_strip_nulls(out);
end $$;

create or replace function public.reviews_of(site_id text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_variable
declare u uuid := public.need_user();
begin
  return (select jsonb_build_object('n', count(*), 'avg', round(avg(r.stars), 1),
      'list', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('name', p.name, 'color', p.color, 'photo', p.photo, 'stars', x.stars, 'body', x.body, 'at', x.edited_at, 'mine', x.owner = u)) order by x.owner = u desc, x.edited_at desc)
        from (select * from public.site_reviews y where y.site_id = reviews_of.site_id order by y.owner = u desc, y.edited_at desc limit 40) x join public.profiles p on p.id = x.owner), '[]'::jsonb))
    from public.site_reviews r where r.site_id = reviews_of.site_id);
end $$;

revoke execute on function public.person_json(uuid, uuid), public.profile_photo(text) from public, anon, authenticated;
grant execute on function public.profile_photo(text) to authenticated;
