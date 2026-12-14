-- Copias ligeras de las fotos (1.600 px) y portadas de los vídeos. Los originales no pasan por aquí.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('media', 'media', false, 800000, '{image/jpeg}');

create policy "media: leer lo propio" on storage.objects for select to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "media: subir lo propio" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text and (select count(*) from public.media m where m.small) < 3000);
create policy "media: cambiar lo propio" on storage.objects for update to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "media: borrar lo propio" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);
