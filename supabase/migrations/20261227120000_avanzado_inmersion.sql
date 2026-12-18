-- Un perfil con varias botellas, ordenadores y paradas puede superar 2 kB.
alter table public.dives drop constraint dives_extra_check,
  add constraint dives_extra_check check (
    extra is null or (
      jsonb_typeof(extra) = 'object'
      and pg_column_size(extra - 'adv') < 2000
      and (not (extra ? 'adv') or (jsonb_typeof(extra -> 'adv') = 'object' and pg_column_size(extra -> 'adv') < 65536))
    )
  );
