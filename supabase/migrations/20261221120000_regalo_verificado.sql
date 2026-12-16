-- Los cromos de un regalo salen verificados si quien lo regala los tiene verificados (en una foto o un vídeo suyo).
-- Solo viajan los animales de las inmersiones regaladas, no el resto de lo que haya fotografiado.

/* {marca del regalo: [nombres científicos]} de cada regalo abierto por quien llama. La marca es el principio del id de las inmersiones copiadas. */
create function public.gifted_proof() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := public.need_user();
begin
  return (select coalesce(jsonb_object_agg(k.mark, k.names), '{}') from (
    select 'g' || replace(g.id::text, '-', '') || '-' as mark, jsonb_agg(distinct s.sci) as names
    from public.gifts g
      join public.gift_dives x on x.gift_id = g.id
      join public.dive_species s on s.owner = x.owner and s.dive_id = x.dive_id
    where g.claimed_by = u and exists (
      select 1 from public.media m where m.owner = g.giver and not m.deleted and (
        lower(s.sci) = any (select lower(n) from unnest(m.seen) n)
        or exists (select 1 from jsonb_array_elements(coalesce(m.marks, '[]')) e where lower(e ->> 1) = lower(s.sci))))
    group by g.id) k);
end $$;

revoke execute on function public.gifted_proof() from public, anon;
grant execute on function public.gifted_proof() to authenticated;
