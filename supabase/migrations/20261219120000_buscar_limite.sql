-- El buscador de personas encuentra a cualquiera por su correo exacto (y enseña su nombre). Sin límite, una cuenta podría probar
-- miles de correos para saber quién usa DiveGlobe. Ahora: como mucho 120 búsquedas por hora y persona; buscar escribiendo gasta una cada 350 ms de pausa.

create table public.finds (
  who uuid not null references public.profiles on delete cascade,
  at timestamptz not null default now()
);
comment on table public.finds is 'Búsquedas de personas de la última hora, para limitar cuántas hace cada cuenta. Se borran solas al buscar.';
create index finds_who on public.finds (who, at);
alter table public.finds enable row level security;
revoke all on public.finds from anon, authenticated;

create or replace function public.people_find(q text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare u uuid := public.need_user(); k text := public.fold(btrim(coalesce(q, '')));
begin
  if char_length(k) < 3 or char_length(k) > 80 then return '[]'; end if;
  delete from public.finds f where f.who = u and f.at < now() - interval '1 hour';
  if (select count(*) from public.finds f where f.who = u) >= 120 then raise exception 'too-many' using errcode = 'P0001'; end if;
  insert into public.finds (who) values (u);
  k := replace(replace(replace(k, '\', '\\'), '%', '\%'), '_', '\_');
  return (select coalesce(jsonb_agg(public.person_json(x.id, u) order by x.rank, x.name), '[]') from (
    select p.id, p.name, case when exists (select 1 from public.friends f where f.owner = u and f.friend = p.id) then 0 when public.fold(p.name) like k || '%' then 1 else 2 end as rank
    from public.profiles p
    where p.id <> u and ((p.findable and public.fold(p.name) like '%' || k || '%') or exists (select 1 from auth.users a where a.id = p.id and lower(a.email) = lower(btrim(q))))
    order by 3, p.name limit 12) x);
end $$;
revoke execute on function public.people_find(text) from public, anon;
grant execute on function public.people_find(text) to authenticated;
