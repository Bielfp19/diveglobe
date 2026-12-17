-- Opiniones de los puntos, como en un mapa: de 1 a 5 estrellas y un comentario si se quiere.
-- Las ve quien tiene cuenta, con el nombre y el color de quien la escribió. Cada persona, una por punto; la puede cambiar o borrar.
-- Solo puntos públicos: los propios (los que empiezan por «u») no se comentan.

create table public.site_reviews (
  owner uuid not null references public.profiles on delete cascade,
  site_id text not null check (char_length(site_id) between 1 and 80 and site_id !~ '^u'),
  stars smallint not null check (stars between 1 and 5),
  body text not null default '' check (char_length(body) <= 800),
  created_at timestamptz not null default now(),
  edited_at timestamptz not null default now(),
  primary key (owner, site_id)
);
create index site_reviews_site on public.site_reviews (site_id, edited_at desc);
comment on table public.site_reviews is 'Opiniones de puntos públicos: estrellas (1 a 5) y comentario opcional. Una por persona y punto.';

alter table public.site_reviews enable row level security;
revoke all on public.site_reviews from anon, authenticated;

/* Escribe o cambia la opinión propia de un punto. Como mucho 100 al día, para frenar a un programa. */
create function public.review_save(site_id text, stars int, body text default '') returns void language plpgsql security definer set search_path = '' as $$
#variable_conflict use_variable
declare u uuid := public.need_user();
begin
  if (select count(*) from public.site_reviews r where r.owner = u and r.edited_at > now() - interval '1 day') >= 100 then raise exception 'too-much' using errcode = '54000'; end if;
  insert into public.site_reviews as r (owner, site_id, stars, body) values (u, review_save.site_id, review_save.stars, btrim(coalesce(review_save.body, '')))
  on conflict on constraint site_reviews_pkey do update set stars = excluded.stars, body = excluded.body, edited_at = now();
end $$;

create function public.review_drop(site_id text) returns void language sql security definer set search_path = '' as $$
  delete from public.site_reviews r where r.owner = public.need_user() and r.site_id = review_drop.site_id
$$;

/* Las opiniones de un punto: la media, cuántas hay y las últimas 40 (la propia, primero). */
create function public.reviews_of(site_id text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_variable
declare u uuid := public.need_user();
begin
  return (select jsonb_build_object('n', count(*), 'avg', round(avg(r.stars), 1),
      'list', coalesce((select jsonb_agg(jsonb_build_object('name', p.name, 'color', p.color, 'stars', x.stars, 'body', x.body, 'at', x.edited_at, 'mine', x.owner = u) order by x.owner = u desc, x.edited_at desc)
        from (select * from public.site_reviews y where y.site_id = reviews_of.site_id order by y.owner = u desc, y.edited_at desc limit 40) x join public.profiles p on p.id = x.owner), '[]'::jsonb))
    from public.site_reviews r where r.site_id = reviews_of.site_id);
end $$;

revoke execute on function public.review_save(text, int, text), public.review_drop(text), public.reviews_of(text) from public, anon;
grant execute on function public.review_save(text, int, text), public.review_drop(text), public.reviews_of(text) to authenticated;
