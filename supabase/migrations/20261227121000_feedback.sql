create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('bug', 'idea', 'other')),
  message text not null check (char_length(message) between 10 and 2000),
  ctx jsonb,
  status text not null default 'new' check (status in ('new', 'triaged')),
  triage jsonb,
  created_at timestamptz not null default clock_timestamp()
);
create index on public.feedback (user_id, created_at);
create index on public.feedback (status, id);

create table public.feedback_shots (
  feedback_id uuid not null references public.feedback(id) on delete cascade,
  slot smallint not null check (slot between 1 and 3),
  jpeg bytea not null check (octet_length(jpeg) between 5 and 400000),
  primary key (feedback_id, slot)
);

alter table public.feedback enable row level security;
alter table public.feedback_shots enable row level security;
revoke all on public.feedback, public.feedback_shots from public, anon, authenticated, service_role;
grant select on public.feedback, public.feedback_shots to authenticated, service_role;
grant update (status, triage) on public.feedback to service_role;
create policy feedback_own on public.feedback for select to authenticated using (user_id = (select auth.uid()));
create policy feedback_shots_own on public.feedback_shots for select to authenticated using (
  exists (select 1 from public.feedback f where f.id = feedback_id and f.user_id = (select auth.uid()))
);

-- Solo se guardan valores acotados, incluso si se llama a la API directamente.
create function public.feedback_context(c jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(c) = 'object' then nullif(jsonb_strip_nulls(jsonb_build_object(
    'screen', case when c->>'screen' in ('globe','site','log','filters','about','dive','album','friends','friend','account','gift','duels','stats','explore','zone') then c->>'screen' end,
    'lang', case when c->>'lang' in ('ca','es','en') then c->>'lang' end,
    'version', case when c->>'version' ~ '^[0-9]{1,6}(\.[0-9]{1,6}){2}$' then c->>'version' end,
    'width', case when jsonb_typeof(c->'width') = 'number' and c->>'width' ~ '^[1-9][0-9]{0,4}$' then c->'width' end,
    'height', case when jsonb_typeof(c->'height') = 'number' and c->>'height' ~ '^[1-9][0-9]{0,4}$' then c->'height' end,
    'device', case when c->>'device' in ('mobile','tablet','desktop','unknown') then c->>'device' end,
    'browser', case when c->>'browser' in ('edge','chrome','firefox','safari','other') then c->>'browser' end
  )), '{}'::jsonb) end
$$;
revoke all on function public.feedback_context(jsonb) from public, anon, authenticated, service_role;

create function public.feedback_send(kind text, message text, ctx jsonb, shots jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  fid uuid;
  shot jsonb;
  bytes bytea;
  i smallint := 0;
  msg text := regexp_replace(message, '^[[:space:]]+|[[:space:]]+$', '', 'g');
begin
  if uid is null then raise exception 'feedback-auth' using errcode = '28000'; end if;
  if kind is null or kind not in ('bug', 'idea', 'other')
     or msg is null or char_length(msg) not between 10 and 2000
     or (ctx is not null and (jsonb_typeof(ctx) <> 'object' or octet_length(ctx::text) > 2048))
     or jsonb_typeof(shots) is distinct from 'array' then
    raise exception 'feedback-invalid' using errcode = '22023';
  end if;
  if jsonb_array_length(shots) > 3 then raise exception 'feedback-shots' using errcode = '22023'; end if;

  perform pg_advisory_xact_lock(hashtextextended('feedback:' || uid::text, 0));
  if (select count(*) from public.feedback f
      where f.user_id = uid and f.created_at > clock_timestamp() - interval '1 hour') >= 5 then
    raise exception 'feedback-rate' using errcode = 'P0429';
  end if;
  insert into public.feedback (user_id, kind, message, ctx)
    values (uid, feedback_send.kind, msg, public.feedback_context(feedback_send.ctx)) returning id into fid;
  for shot in select value from jsonb_array_elements(shots) loop
    if jsonb_typeof(shot) <> 'string' or length(shot #>> '{}') > 533336
       or (shot #>> '{}') !~ '^[A-Za-z0-9+/]+={0,2}$' then
      raise exception 'feedback-shots' using errcode = '22023';
    end if;
    bytes := decode(shot #>> '{}', 'base64');
    if octet_length(bytes) not between 5 and 400000
       or substring(bytes from 1 for 3) <> decode('ffd8ff', 'hex')
       or substring(bytes from octet_length(bytes) - 1) <> decode('ffd9', 'hex') then
      raise exception 'feedback-shots' using errcode = '22023';
    end if;
    i := i + 1;
    insert into public.feedback_shots values (fid, i, bytes);
  end loop;
  return fid;
end
$$;
revoke all on function public.feedback_send(text, text, jsonb, jsonb) from public, anon, authenticated, service_role;
grant execute on function public.feedback_send(text, text, jsonb, jsonb) to authenticated;
