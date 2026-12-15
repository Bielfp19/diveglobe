-- DiveGlobe: perfiles, diario, fotos, amigos y regalos.
-- Cada fila tiene dueño y RLS solo le deja verla a él. Lo que cruza de una persona a otra (amigos, invitaciones, regalos)
-- pasa siempre por una función `security definer` que elige qué columnas salen (ver la migración siguiente).

create sequence public.change_seq;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  color text not null default '#ff9ac1' check (color ~ '^#[0-9a-f]{6}$'),
  lang text not null default 'ca' check (lang in ('ca', 'es', 'en')),
  guided_at timestamptz,
  created_at timestamptz not null default now()
);
comment on column public.profiles.guided_at is 'Cuándo acabó (o cerró) la guía de bienvenida.';

create table public.sites (
  owner uuid not null references public.profiles on delete cascade,
  id text not null check (char_length(id) between 1 and 80),
  name text not null default '' check (char_length(name) <= 120),
  lat double precision check (lat between -90 and 90),
  lon double precision check (lon between -180 and 180),
  edited_at timestamptz not null,
  deleted boolean not null default false,
  rev bigint not null default 0,
  primary key (owner, id)
);
comment on table public.sites is 'Puntos añadidos por la gente. Los miles de puntos públicos van en archivos estáticos.';

create table public.dives (
  owner uuid not null references public.profiles on delete cascade,
  id text not null check (char_length(id) between 1 and 80),
  day date,
  at time,
  name text not null default '' check (char_length(name) <= 200),
  site_id text check (char_length(site_id) <= 80),
  lat double precision check (lat between -90 and 90),
  lon double precision check (lon between -180 and 180),
  max_depth double precision check (max_depth between 0 and 400),
  duration double precision check (duration between 0 and 2000),
  temp double precision check (temp between -5 and 50),
  buddy text check (char_length(buddy) <= 200),
  notes text check (char_length(notes) <= 10000),
  source text not null default 'manual' check (source in ('uddf', 'subsurface', 'fit', 'csv', 'manual')),
  profile jsonb check (pg_column_size(profile) < 60000),
  shift integer,
  edited_at timestamptz not null,
  deleted boolean not null default false,
  rev bigint not null default 0,
  primary key (owner, id),
  check (deleted or day is not null)
);
comment on column public.dives.at is 'Hora local del sitio, sin zona: es la que marca el ordenador de buceo.';
comment on column public.dives.profile is 'Perfil: [[segundo, metros], …], unas 240 muestras.';
comment on column public.dives.site_id is 'Punto público (archivo estático) o uno propio de `sites`.';
create index dives_rev on public.dives (owner, rev);

create table public.dive_species (
  owner uuid not null,
  dive_id text not null,
  sci text not null check (char_length(sci) between 1 and 120),
  primary key (owner, dive_id, sci),
  foreign key (owner, dive_id) references public.dives (owner, id) on delete cascade
);
comment on table public.dive_species is 'Animales vistos en cada inmersión, por nombre científico.';
create index dive_species_sci on public.dive_species (sci);

create table public.media (
  owner uuid not null references public.profiles on delete cascade,
  id text not null check (char_length(id) between 1 and 80),
  kind text not null default 'photo' check (kind in ('photo', 'video')),
  name text not null default '' check (char_length(name) <= 200),
  size bigint not null default 0 check (size >= 0),
  site_id text check (char_length(site_id) <= 80),
  dive_id text check (char_length(dive_id) <= 80),
  lat double precision check (lat between -90 and 90),
  lon double precision check (lon between -180 and 180),
  taken timestamp,
  small boolean not null default false,
  drive_id text check (char_length(drive_id) <= 120),
  seen text[] check (cardinality(seen) <= 40 and char_length(array_to_string(seen, '')) <= 5000),
  marks jsonb check (jsonb_typeof(marks) = 'array' and jsonb_array_length(marks) <= 400 and octet_length(marks::text) <= 30000),
  link jsonb check (jsonb_typeof(link) = 'object' and link ->> 'from' in ('gphotos', 'gopro') and octet_length(link::text) <= 4000
    and (link ->> 'share' like 'https://photos.app.goo.gl/%' or link ->> 'share' like 'https://photos.google.com/share/%' or link ->> 'share' like 'https://gopro.com/v/%')),
  edited_at timestamptz not null,
  deleted boolean not null default false,
  rev bigint not null default 0,
  primary key (owner, id)
);
comment on column public.media.small is 'Hay copia ligera en Storage: media/<dueño>/<id>.jpg';
comment on column public.media.drive_id is 'Original en el Drive de su dueño, si lo ha guardado allí.';
comment on column public.media.seen is 'Animales reconocidos en ella. Vacío: mirada y sin animales; null: sin mirar.';
comment on column public.media.marks is 'En qué segundo sale cada animal marcado: [[segundos, nombre], …].';
comment on column public.media.link is 'El original vive en un enlace compartido: {from, share, item, pic, dur}.';
create index media_rev on public.media (owner, rev);

create table public.friends (
  owner uuid not null references public.profiles on delete cascade,
  friend uuid not null references public.profiles on delete cascade,
  shown boolean not null default true,
  since timestamptz not null default now(),
  primary key (owner, friend),
  check (owner <> friend)
);
comment on table public.friends is 'Dos filas por amistad: cada uno decide si enseña al otro en su globo. El color es el de la máscara de cada persona.';
create index friends_friend on public.friends (friend);

create table public.invites (
  code text primary key,
  owner uuid not null unique references public.profiles on delete cascade,
  expires_at timestamptz not null default now() + interval '30 days'
);

create table public.gifts (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default replace(gen_random_uuid()::text, '-', ''),
  giver uuid not null references public.profiles on delete cascade,
  to_name text not null check (char_length(btrim(to_name)) between 1 and 60),
  from_name text not null check (char_length(btrim(from_name)) between 1 and 60),
  letter text not null default '' check (char_length(letter) <= 2000),
  opens_at timestamptz,
  created_at timestamptz not null default now(),
  opened_at timestamptz,
  claimed_by uuid references public.profiles on delete set null,
  claimed_at timestamptz,
  told_at timestamptz
);
comment on column public.gifts.told_at is 'Cuándo se avisó a quien lo regala de que ya lo han abierto.';
create index gifts_giver on public.gifts (giver);
create index gifts_claimed on public.gifts (claimed_by);

create table public.gift_dives (
  gift_id uuid not null references public.gifts on delete cascade,
  owner uuid not null,
  dive_id text not null,
  primary key (gift_id, dive_id),
  foreign key (owner, dive_id) references public.dives (owner, id) on delete cascade
);
comment on table public.gift_dives is 'Inmersiones hechas juntos que viajan con el regalo.';
create index gift_dives_dive on public.gift_dives (owner, dive_id);

-- Cada cambio se lleva un número creciente: los dispositivos piden «lo que haya desde el 1234».
create function public.bump() returns trigger language plpgsql set search_path = '' as $$
begin new.rev := nextval('public.change_seq'); return new; end $$;
create trigger bump before insert or update on public.sites for each row execute function public.bump();
create trigger bump before insert or update on public.dives for each row execute function public.bump();
create trigger bump before insert or update on public.media for each row execute function public.bump();

-- ───────────── permisos ─────────────

alter table public.profiles enable row level security;
alter table public.sites enable row level security;
alter table public.dives enable row level security;
alter table public.dive_species enable row level security;
alter table public.media enable row level security;
alter table public.friends enable row level security;
alter table public.invites enable row level security;
alter table public.gifts enable row level security;
alter table public.gift_dives enable row level security;

create policy own on public.profiles for all to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy own on public.sites for all to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy own on public.dives for all to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy own on public.dive_species for all to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy own on public.media for all to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
-- amigos, invitaciones y regalos se leen; para escribir están las funciones
create policy own on public.friends for select to authenticated using (owner = (select auth.uid()));
create policy own on public.invites for select to authenticated using (owner = (select auth.uid()));
create policy own on public.gifts for select to authenticated using (giver = (select auth.uid()));
create policy own on public.gift_dives for select to authenticated using (owner = (select auth.uid()));

revoke all on all tables in schema public from anon, authenticated;
revoke all on sequence public.change_seq from anon, authenticated;
grant select, insert, update, delete on public.profiles, public.sites, public.dives, public.dive_species, public.media to authenticated;
grant select on public.friends, public.invites, public.gifts, public.gift_dives to authenticated;
grant usage on sequence public.change_seq to authenticated;
