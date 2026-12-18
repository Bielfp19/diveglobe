alter table public.dives add column extra jsonb
  check (extra is null or (jsonb_typeof(extra) = 'object' and pg_column_size(extra) < 2000));

create or replace function public.dive_json(d public.dives) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object('id', d.id, 'date', d.day::text || coalesce('T' || to_char(d.at, 'HH24:MI'), ''), 'name', d.name, 'siteId', d.site_id, 'lat', d.lat, 'lon', d.lon,
      'maxDepth', d.max_depth, 'duration', d.duration, 'temp', d.temp, 'extra', nullif(d.extra, '{}'::jsonb), 'buddy', d.buddy, 'notes', d.notes, 'source', d.source, 'profile', d.profile, 'shift', d.shift))
    || jsonb_build_object('species', coalesce((select jsonb_agg(s.sci order by s.sci) from public.dive_species s where s.owner = d.owner and s.dive_id = d.id), '[]'::jsonb))
$$;

create or replace function public.sync(changes jsonb, since bigint) returns jsonb language plpgsql set search_path = '' as $$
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
    insert into public.dives as t (owner, id, day, at, name, site_id, lat, lon, max_depth, duration, temp, extra, buddy, notes, source, profile, shift, edited_at, deleted)
      select distinct on (x.id) u, x.id, left(x.date, 10)::date, case when char_length(x.date) >= 16 then substr(x.date, 12, 5)::time end, left(coalesce(x.name, ''), 200), x."siteId", x.lat, x.lon,
        x."maxDepth", x.duration, x.temp, x.extra, left(x.buddy, 200), left(x.notes, 10000), coalesce(x.source, 'manual'), x.profile, x.shift, least(x.edited, cap), coalesce(x.gone, false)
      from jsonb_to_recordset(d_in) as x (id text, date text, name text, "siteId" text, lat float8, lon float8, "maxDepth" float8, duration float8, temp float8, extra jsonb, buddy text, notes text, source text, profile jsonb, shift int, edited timestamptz, gone boolean)
      order by x.id, x.edited desc
    on conflict (owner, id) do update set day = excluded.day, at = excluded.at, name = excluded.name, site_id = excluded.site_id, lat = excluded.lat, lon = excluded.lon, max_depth = excluded.max_depth, duration = excluded.duration,
      temp = excluded.temp, extra = coalesce(excluded.extra, t.extra), buddy = excluded.buddy, notes = excluded.notes, source = excluded.source, profile = excluded.profile, shift = excluded.shift, edited_at = excluded.edited_at, deleted = excluded.deleted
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
