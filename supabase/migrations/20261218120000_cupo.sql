-- El tope de espacio contaba lo apartado con space_take, no lo subido: se podía apartar 1 byte y subir un vídeo de 45 MB.
-- Ahora cuenta lo que hay de verdad en Storage (su tamaño real) más lo apartado en el último día que aún no ha llegado.
-- Lo más que se puede pasar alguien del tope es un archivo.

/** Lo que ocupa una persona: cada archivo suyo en Storage con su tamaño real (si aún no lo tiene, lo apartado; si tampoco, 250 kB),
    más lo apartado hace menos de un día que todavía no se ha subido. */
create or replace function public.space_used(u uuid) returns bigint language sql stable security definer set search_path = '' as $$
  select (select coalesce(sum(coalesce((o.metadata ->> 'size')::bigint, s.bytes, 250000)), 0)
            from storage.objects o left join public.stored s on s.bucket = o.bucket_id and s.name = o.name
            where o.bucket_id in ('media', 'clips') and (storage.foldername(o.name))[1] = u::text)::bigint
       + (select coalesce(sum(s.bytes), 0) from public.stored s
            where s.owner = u and s.at > now() - interval '1 day'
              and not exists (select 1 from storage.objects o where o.bucket_id = s.bucket and o.name = s.name))::bigint
$$;

/** Aparta sitio para un archivo antes de subirlo. false si no cabe. Volver a subir el mismo archivo solo cuenta la diferencia. */
create or replace function public.space_take(bucket text, name text, bytes bigint) returns boolean language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); q jsonb := public.space_quota(); was bigint; cap bigint;
begin
  if u is null then raise exception 'signed-out' using errcode = '28000'; end if;
  if bucket not in ('media', 'clips') or name !~ ('^' || u::text || '/[\w-]{1,80}\.(jpg|mp4)$') or (bucket = 'media') <> (name ~ '\.jpg$') then raise exception 'bad-name' using errcode = '22023'; end if;
  if bytes is null or bytes <= 0 or bytes > (case bucket when 'media' then 800000 else 45000000 end) then raise exception 'bad-size' using errcode = '22023'; end if;
  -- lo apartado que nunca llegó a subirse
  delete from public.stored s where s.owner = u and s.at < now() - interval '1 day' and not exists (select 1 from storage.objects o where o.bucket_id = s.bucket and o.name = s.name);
  -- lo que ya cuenta de este mismo archivo y se va a sustituir: subido, lo que ocupa de verdad; si no, lo apartado antes
  select coalesce((select coalesce((o.metadata ->> 'size')::bigint, s.bytes, 250000) from storage.objects o left join public.stored s on s.bucket = o.bucket_id and s.name = o.name
                     where o.bucket_id = space_take.bucket and o.name = space_take.name),
                  (select s.bytes from public.stored s where s.bucket = space_take.bucket and s.name = space_take.name and s.owner = u and s.at > now() - interval '1 day')) into was;
  cap := (q->>'quota')::bigint - case bucket when 'clips' then (q->>'photos')::bigint else 0 end;
  if public.space_used(u) - coalesce(was, 0) + bytes > cap then return false; end if;
  insert into public.stored as s (bucket, name, owner, bytes) values (bucket, name, u, bytes)
    on conflict on constraint stored_pkey do update set bytes = excluded.bytes, at = now() where s.owner = u;
  return true;
end $$;

revoke execute on function public.space_used(uuid), public.space_take(text, text, bigint) from public, anon, authenticated;
grant execute on function public.space_take(text, text, bigint) to authenticated;
