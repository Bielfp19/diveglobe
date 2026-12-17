-- Solo puede opinar quien tenga una inmersión sincronizada en ese punto.
create or replace function public.review_save(site_id text, stars int, body text default '') returns void language plpgsql security definer set search_path = '' as $$
#variable_conflict use_variable
declare u uuid := public.need_user();
begin
  if not exists (select 1 from public.dives d where d.owner = u and d.site_id = review_save.site_id and not d.deleted) then
    raise exception 'dive-required' using errcode = '42501';
  end if;
  if (select count(*) from public.site_reviews r where r.owner = u and r.edited_at > now() - interval '1 day') >= 100 then raise exception 'too-much' using errcode = '54000'; end if;
  insert into public.site_reviews as r (owner, site_id, stars, body) values (u, review_save.site_id, review_save.stars, btrim(coalesce(review_save.body, '')))
  on conflict on constraint site_reviews_pkey do update set stars = excluded.stars, body = excluded.body, edited_at = now();
end $$;
