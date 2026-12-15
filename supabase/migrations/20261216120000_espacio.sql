-- Espacio en la nube por persona. El plan gratuito de Supabase da 1 GB de archivos para todo el proyecto: se reparte con un tope por cuenta.
-- Las fotos (copias ligeras de ≤ 800 kB) caben hasta el tope; las copias pequeñas de los vídeos (360p, ≤ 45 MB) solo hasta el tope menos
-- una reserva, para que siempre quede sitio para las fotos. Antes de subir, la web aparta el espacio con space_take; Storage solo acepta
-- lo apartado. Lo que se borra deja de contar solo: se suma únicamente lo que sigue en Storage.

create table public.stored (
  bucket text not null check (bucket in ('media', 'clips')),
  name text not null,
  owner uuid not null references auth.users (id) on delete cascade,
  bytes bigint not null check (bytes > 0),
  at timestamptz not null default now(),
  primary key (bucket, name)
);
comment on table public.stored is 'Espacio apartado para cada archivo de Storage, con su tamaño. Lo escribe space_take.';
create index stored_owner on public.stored (owner);
alter table public.stored enable row level security;
revoke all on public.stored from anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('clips', 'clips', false, 45000000, '{video/mp4}');

/** Tope por persona y lo que se guarda para las fotos. Para cambiarlo basta con reescribir esta función. */
create function public.space_quota() returns jsonb language sql immutable set search_path = '' as $$ select jsonb_build_object('quota', 150000000, 'photos', 25000000) $$;

/** Lo que ocupa una persona. Los archivos subidos antes de existir esta cuenta se estiman en 250 kB. */
create function public.space_used(u uuid) returns bigint language sql stable security definer set search_path = '' as $$
  select coalesce((select sum(s.bytes) from public.stored s where s.owner = u and exists (select 1 from storage.objects o where o.bucket_id = s.bucket and o.name = s.name)), 0)::bigint
    + 250000 * (select count(*) from storage.objects o where o.bucket_id in ('media', 'clips') and (storage.foldername(o.name))[1] = u::text
        and not exists (select 1 from public.stored s where s.bucket = o.bucket_id and s.name = o.name))::bigint
$$;

/** Para enseñar en la cuenta: usado, tope y hasta dónde llegan los vídeos. */
create function public.space() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := auth.uid(); q jsonb := public.space_quota();
begin if u is null then raise exception 'signed-out' using errcode = '28000'; end if;
  return jsonb_build_object('used', public.space_used(u), 'quota', (q->>'quota')::bigint, 'clips', (q->>'quota')::bigint - (q->>'photos')::bigint); end $$;

/** Aparta sitio para un archivo antes de subirlo. false si no cabe. Volver a subir el mismo archivo solo cuenta la diferencia. */
create function public.space_take(bucket text, name text, bytes bigint) returns boolean language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); q jsonb := public.space_quota(); was bigint; cap bigint;
begin
  if u is null then raise exception 'signed-out' using errcode = '28000'; end if;
  if bucket not in ('media', 'clips') or name !~ ('^' || u::text || '/[\w-]{1,80}\.(jpg|mp4)$') or (bucket = 'media') <> (name ~ '\.jpg$') then raise exception 'bad-name' using errcode = '22023'; end if;
  if bytes is null or bytes <= 0 or bytes > (case bucket when 'media' then 800000 else 45000000 end) then raise exception 'bad-size' using errcode = '22023'; end if;
  -- lo apartado que nunca llegó a subirse
  delete from public.stored s where s.owner = u and s.at < now() - interval '1 day' and not exists (select 1 from storage.objects o where o.bucket_id = s.bucket and o.name = s.name);
  select s.bytes into was from public.stored s where s.bucket = space_take.bucket and s.name = space_take.name and s.owner = u and exists (select 1 from storage.objects o where o.bucket_id = s.bucket and o.name = s.name);
  cap := (q->>'quota')::bigint - case bucket when 'clips' then (q->>'photos')::bigint else 0 end;
  if public.space_used(u) - coalesce(was, 0) + bytes > cap then return false; end if;
  insert into public.stored as s (bucket, name, owner, bytes) values (bucket, name, u, bytes)
    on conflict on constraint stored_pkey do update set bytes = excluded.bytes, at = now() where s.owner = u;
  return true;
end $$;

/** Para las reglas de Storage: ¿ha apartado esta persona sitio para este archivo? */
create function public.may_store(bucket text, name text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.stored s where s.bucket = may_store.bucket and s.name = may_store.name and s.owner = auth.uid())
$$;

revoke execute on function public.space_used(uuid), public.space(), public.space_take(text, text, bigint), public.may_store(text, text), public.space_quota() from public, anon, authenticated;
grant execute on function public.space(), public.space_take(text, text, bigint), public.may_store(text, text) to authenticated;

-- Las fotos: además de la carpeta propia, hace falta el sitio apartado.
drop policy "media: subir lo propio" on storage.objects;
drop policy "media: cambiar lo propio" on storage.objects;
create policy "media: subir lo propio" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text and public.may_store('media', name));
create policy "media: cambiar lo propio" on storage.objects for update to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text and public.may_store('media', name));

-- Los vídeos pequeños, igual.
create policy "clips: leer lo propio" on storage.objects for select to authenticated
  using (bucket_id = 'clips' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "clips: subir lo propio" on storage.objects for insert to authenticated
  with check (bucket_id = 'clips' and (storage.foldername(name))[1] = (select auth.uid())::text and public.may_store('clips', name));
create policy "clips: cambiar lo propio" on storage.objects for update to authenticated
  using (bucket_id = 'clips' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'clips' and (storage.foldername(name))[1] = (select auth.uid())::text and public.may_store('clips', name));
create policy "clips: borrar lo propio" on storage.objects for delete to authenticated
  using (bucket_id = 'clips' and (storage.foldername(name))[1] = (select auth.uid())::text);
