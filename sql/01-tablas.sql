-- ALVENTO · tablas y permisos.
-- Dinero en centavos MXN, fechas con zona horaria. El público no lee ni escribe
-- ninguna tabla: entra por las funciones de 02-funciones.sql.

-- ── Equipo ──────────────────────────────────────────────────────────────────
create table public.team_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '' check (length(name) <= 80),
  created_at timestamptz not null default now()
);
create table privado.activaciones (
  hash text primary key,
  usado_por uuid,
  usado_en timestamptz,
  vence timestamptz not null default now() + interval '60 days'
);

create or replace function public.es_equipo()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.team_members where user_id = (select auth.uid()));
$$;

-- ── Catálogo ────────────────────────────────────────────────────────────────
create table public.drops (
  id smallint primary key,
  name text not null check (length(name) between 1 and 60),
  status text not null default 'oculto' check (status in ('oculto', 'proximo', 'abierto', 'cerrado')),
  opens_at timestamptz,
  note text not null default '' check (length(note) <= 240),
  updated_at timestamptz not null default now()
);

create table public.products (
  id text primary key check (id ~ '^[a-z0-9-]{3,40}$'),
  drop_id smallint references public.drops (id) on delete set null,
  category text not null check (category in ('hoodie', 'pants', 'playera', 'accesorio')),
  name text not null check (length(name) between 2 and 80),
  color text not null check (length(color) between 2 and 40),
  status text not null default 'borrador' check (status in ('borrador', 'publicada', 'archivada')),
  -- null = precio por confirmar
  price_cents integer check (price_cents between 0 and 10000000),
  sort smallint not null default 0,
  updated_at timestamptz not null default now()
);
create index products_drop_idx on public.products (drop_id);

-- Los costos viven aparte: ninguna función pública lee esta tabla.
create table public.product_costs (
  product_id text primary key references public.products (id) on delete cascade,
  cost_cents integer not null check (cost_cents >= 0),
  updated_at timestamptz not null default now()
);

create table public.variants (
  id bigint generated always as identity primary key,
  product_id text not null references public.products (id) on delete cascade,
  size text not null check (size in ('S', 'M', 'L', 'XL')),
  -- null = existencias sin confirmar. Solo cambia con movimientos.
  stock integer check (stock >= 0),
  unique (product_id, size)
);

create table public.inventory_moves (
  id bigint generated always as identity primary key,
  variant_id bigint not null references public.variants (id) on delete cascade,
  delta integer not null check (delta between -100000 and 100000),
  reason text not null check (reason in ('conteo', 'entrada', 'ajuste', 'venta', 'cancelacion')),
  order_id uuid,
  note text not null default '' check (length(note) <= 200),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index inventory_moves_variant_idx on public.inventory_moves (variant_id, created_at desc);

-- ── Ajustes (una fila) ──────────────────────────────────────────────────────
create table public.settings (
  id smallint primary key default 1 check (id = 1),
  whatsapp text not null default '3412187008' check (whatsapp ~ '^[0-9]{10}$'),
  shipping_note text not null default '' check (length(shipping_note) <= 400),
  returns_note text not null default '' check (length(returns_note) <= 400),
  racha_on boolean not null default false,
  racha_reward_cents integer not null default 0 check (racha_reward_cents between 0 and 100000),
  racha_max_rewards smallint not null default 0 check (racha_max_rewards between 0 and 1000),
  racha_note text not null default '' check (length(racha_note) <= 400),
  season_on boolean not null default true,
  updated_at timestamptz not null default now()
);

-- ── Códigos ─────────────────────────────────────────────────────────────────
create table public.promo_codes (
  code text primary key check (code ~ '^[A-Z0-9]{3,20}$'),
  kind text not null check (kind in ('porcentaje', 'fijo')),
  value integer not null check (value > 0),
  active boolean not null default false,
  starts_at timestamptz,
  ends_at timestamptz,
  max_uses integer check (max_uses > 0),
  per_phone smallint not null default 1 check (per_phone between 1 and 100),
  min_cents integer not null default 0 check (min_cents >= 0),
  category text check (category in ('hoodie', 'pants', 'playera', 'accesorio')),
  needs_email boolean not null default false,
  created_at timestamptz not null default now(),
  check (kind <> 'porcentaje' or value <= 100),
  check (starts_at is null or ends_at is null or starts_at < ends_at)
);

create table public.subscribers (
  email text primary key check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$' and length(email) <= 254),
  created_at timestamptz not null default now()
);

-- ── Rachas ──────────────────────────────────────────────────────────────────
create table public.rachas (
  id bigint generated always as identity primary key,
  code text not null unique check (code ~ '^[a-z2-9]{7}$'),
  name text not null check (length(name) between 1 and 40),
  phone text not null unique check (phone ~ '^[0-9]{10}$'),
  secret_hash text not null,
  blocked boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.racha_visits (
  visitor uuid primary key,
  racha_id bigint not null references public.rachas (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days'
);
create index racha_visits_racha_idx on public.racha_visits (racha_id);

-- ── Pedidos ─────────────────────────────────────────────────────────────────
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  folio text not null unique,
  -- La manda el navegador: dos toques son el mismo pedido.
  idem uuid not null unique,
  channel text not null default 'web' check (channel in ('web', 'directa')),
  status text not null default 'pendiente' check (status in ('pendiente', 'confirmado', 'entregado', 'cancelado')),
  name text not null check (length(name) between 1 and 60),
  phone text check (phone ~ '^[0-9]{10}$'),
  note text not null default '' check (length(note) <= 300),
  subtotal_cents integer not null default 0 check (subtotal_cents >= 0),
  discount_cents integer not null default 0 check (discount_cents >= 0),
  total_cents integer generated always as (subtotal_cents - discount_cents) stored,
  pending_price boolean not null default false,
  code text references public.promo_codes (code) on update cascade on delete set null,
  racha_id bigint references public.rachas (id) on delete set null,
  created_at timestamptz not null default now(),
  confirmed_at timestamptz,
  cancelled_at timestamptz,
  updated_at timestamptz not null default now(),
  check (discount_cents <= subtotal_cents)
);
create index orders_status_idx on public.orders (status, created_at desc);
create index orders_phone_idx on public.orders (phone, created_at desc);
create index orders_code_idx on public.orders (code);
create index orders_racha_idx on public.orders (racha_id);

create table public.order_lines (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  variant_id bigint references public.variants (id) on delete set null,
  product_id text references public.products (id) on delete set null,
  name text not null,
  color text not null,
  category text not null,
  size text not null,
  qty smallint not null check (qty between 1 and 10),
  -- null = precio por confirmar
  unit_cents integer check (unit_cents >= 0),
  cost_cents integer check (cost_cents >= 0)
);
create index order_lines_order_idx on public.order_lines (order_id);
create index order_lines_variant_idx on public.order_lines (variant_id);
create index order_lines_product_idx on public.order_lines (product_id);
alter table public.inventory_moves add constraint inventory_moves_order_fk foreign key (order_id) references public.orders (id) on delete set null;
create index inventory_moves_order_idx on public.inventory_moves (order_id);

create table public.expenses (
  id bigint generated always as identity primary key,
  spent_on date not null default (now() at time zone 'America/Mexico_City')::date,
  concept text not null check (length(concept) between 2 and 120),
  category text not null default 'otro' check (category in ('produccion', 'envio', 'publicidad', 'empaque', 'otro')),
  amount_cents integer not null check (amount_cents > 0),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index expenses_day_idx on public.expenses (spent_on desc);

-- ── Cintas y libro de abonos ────────────────────────────────────────────────
create table public.racha_ribbons (
  order_id uuid primary key references public.orders (id) on delete cascade,
  racha_id bigint not null references public.rachas (id) on delete cascade,
  -- Una persona amarra una sola cinta en toda la marca.
  buyer_phone text not null,
  voided_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index racha_ribbons_buyer_idx on public.racha_ribbons (buyer_phone) where voided_at is null;
create index racha_ribbons_racha_idx on public.racha_ribbons (racha_id);

create table public.racha_ledger (
  id bigint generated always as identity primary key,
  racha_id bigint not null references public.rachas (id) on delete cascade,
  order_id uuid references public.orders (id) on delete set null,
  amount_cents integer not null check (amount_cents <> 0),
  reason text not null check (reason in ('cinta', 'cancelacion', 'uso', 'ajuste')),
  note text not null default '' check (length(note) <= 200),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index racha_ledger_racha_idx on public.racha_ledger (racha_id);
create index racha_ledger_order_idx on public.racha_ledger (order_id);

-- ── Outfits y avisos ────────────────────────────────────────────────────────
create table public.outfits (
  id text primary key check (id ~ '^[a-z0-9-]{3,40}$'),
  name text not null check (length(name) between 2 and 60),
  message text not null default '' check (length(message) <= 200),
  top_id text not null references public.products (id) on delete cascade,
  bottom_id text not null references public.products (id) on delete cascade,
  published boolean not null default true,
  created_at timestamptz not null default now()
);
create index outfits_top_idx on public.outfits (top_id);
create index outfits_bottom_idx on public.outfits (bottom_id);

create table public.alerts (
  id bigint generated always as identity primary key,
  -- null = avísame del siguiente drop
  variant_id bigint references public.variants (id) on delete cascade,
  phone text not null check (phone ~ '^[0-9]{10}$'),
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index alerts_once_idx on public.alerts (phone, coalesce(variant_id, 0)) where sent_at is null;
create index alerts_variant_idx on public.alerts (variant_id);

create trigger t before update on public.drops for each row execute function privado.toca_actualizado();
create trigger t before update on public.products for each row execute function privado.toca_actualizado();
create trigger t before update on public.product_costs for each row execute function privado.toca_actualizado();
create trigger t before update on public.settings for each row execute function privado.toca_actualizado();
create trigger t before update on public.orders for each row execute function privado.toca_actualizado();

-- Cada prenda nueva nace con sus cuatro tallas.
create or replace function privado.crea_tallas() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.variants (product_id, size) select new.id, s from unnest(array['S','M','L','XL']) s on conflict do nothing;
  return new;
end;
$$;
create trigger tallas after insert on public.products for each row execute function privado.crea_tallas();

-- ── Permisos ────────────────────────────────────────────────────────────────
do $$
declare
  t text;
  -- Lo que el equipo cambia directo desde el CRM.
  libres text[] := array['drops','products','product_costs','settings','promo_codes','expenses','outfits','alerts'];
  -- Lo que solo se mueve con funciones: el CRM nomás lo lee.
  lectura text[] := array['team_members','variants','inventory_moves','subscribers','rachas','racha_visits','orders','order_lines','racha_ribbons','racha_ledger'];
begin
  foreach t in array libres || lectura loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy equipo_lee on public.%I for select to authenticated using ((select public.es_equipo()))', t);
  end loop;
  foreach t in array libres loop
    execute format('grant insert, update, delete on public.%I to authenticated', t);
    execute format('create policy equipo_agrega on public.%I for insert to authenticated with check ((select public.es_equipo()))', t);
    execute format('create policy equipo_cambia on public.%I for update to authenticated using ((select public.es_equipo())) with check ((select public.es_equipo()))', t);
    execute format('create policy equipo_quita on public.%I for delete to authenticated using ((select public.es_equipo()))', t);
  end loop;
end;
$$;
-- La llave secreta de cada racha ni el equipo la ve.
revoke select on public.rachas from authenticated;
grant select (id, code, name, phone, blocked, created_at) on public.rachas to authenticated;
