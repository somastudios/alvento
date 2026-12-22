-- ALVENTO · funciones. Las públicas recalculan todo: nada de lo que mande el
-- navegador decide un precio, un descuento ni una existencia.

create or replace function privado.telefono(p text) returns text language sql immutable set search_path = '' as $$
  select case when d ~ '^[0-9]{10}$' then d when d ~ '^(52|521)[0-9]{10}$' then right(d, 10) end
  from (select regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g') d) x;
$$;
create or replace function privado.limpio(p text, n int) returns text language sql immutable set search_path = '' as $$
  select left(btrim(regexp_replace(regexp_replace(coalesce(p, ''), '[<>[:cntrl:]]', ' ', 'g'), '\s+', ' ', 'g')), n);
$$;
create or replace function privado.clave(n int, letras text) returns text language sql volatile set search_path = '' as $$
  select string_agg(substr(letras, 1 + (get_byte(b, i) % length(letras)), 1), '')
  from (select decode(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'hex') b) x, generate_series(0, n - 1) i;
$$;
create or replace function privado.huella(p text) returns text language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(p, 'UTF8')), 'hex');
$$;
create or replace function privado.exige_equipo() returns void language plpgsql stable set search_path = '' as $$
begin
  if not public.es_equipo() then raise exception 'solo_equipo' using errcode = '42501'; end if;
end;
$$;

-- ── Lo publicado, sin costos ────────────────────────────────────────────────
create or replace function public.tienda() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'ahora', now(),
    'ajustes', (select jsonb_build_object('whatsapp', whatsapp, 'envios', shipping_note, 'cambios', returns_note, 'temporada', season_on,
        'racha', jsonb_build_object('premio', case when racha_on then racha_reward_cents else 0 end, 'nota', case when racha_on then racha_note else '' end))
      from public.settings where id = 1),
    'drops', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nombre', name, 'estado', status, 'abre', opens_at, 'nota', note) order by id), '[]')
      from public.drops where status <> 'oculto'),
    'prendas', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'drop', p.drop_id, 'tipo', p.category, 'nombre', p.name, 'color', p.color, 'precio', p.price_cents,
        'tallas', (select jsonb_agg(jsonb_build_object('id', v.id, 'talla', v.size,
            -- Se dice si hay o si quedan pocas, no cuántas.
            'hay', case when v.stock is null then null else v.stock > 0 end, 'pocas', coalesce(v.stock between 1 and 3, false))
            order by array_position(array['S','M','L','XL'], v.size)) from public.variants v where v.product_id = p.id)) order by p.sort), '[]')
      from public.products p join public.drops d on d.id = p.drop_id where p.status = 'publicada' and d.status <> 'oculto'),
    'bienvenida', (select jsonb_build_object('tipo', kind, 'valor', value) from public.promo_codes
      where needs_email and active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now()) order by created_at limit 1));
$$;

create or replace function public.outfit(p_id text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('nombre', o.name, 'mensaje', o.message, 'arriba', o.top_id, 'abajo', o.bottom_id)
  from public.outfits o join public.products a on a.id = o.top_id and a.status = 'publicada'
    join public.products b on b.id = o.bottom_id and b.status = 'publicada'
  where o.id = p_id and o.published;
$$;

-- ── Precio y descuento ──────────────────────────────────────────────────────
create or replace function privado.descuento(p_code text, p_lineas jsonb) returns integer language sql stable set search_path = '' as $$
  -- p_lineas: [{category, qty, unit}]
  select least(aplica, case c.kind when 'porcentaje' then (aplica * c.value + 50) / 100 else c.value end)::integer
  from public.promo_codes c, lateral (
    select coalesce(sum((l->>'qty')::bigint * (l->>'unit')::bigint) filter (where l->>'unit' is not null and (c.category is null or l->>'category' = c.category)), 0)::bigint aplica
    from jsonb_array_elements(p_lineas) l) s
  where c.code = p_code;
$$;

create or replace function privado.problema_codigo(c public.promo_codes, p_subtotal bigint, p_phone text) returns text language plpgsql stable set search_path = '' as $$
declare v_usos bigint;
begin
  if c.code is null or not c.active or (c.starts_at is not null and c.starts_at > now()) then return 'codigo_no_existe'; end if;
  if c.ends_at is not null and c.ends_at <= now() then return 'codigo_vencido'; end if;
  if p_subtotal < c.min_cents then return 'codigo_minimo'; end if;
  if c.max_uses is not null then
    select count(*) into v_usos from public.orders where code = c.code and status <> 'cancelado';
    if v_usos >= c.max_uses then return 'codigo_agotado'; end if;
  end if;
  if p_phone is not null and (select count(*) from public.orders where code = c.code and phone = p_phone and status <> 'cancelado') >= c.per_phone then
    return 'codigo_usado';
  end if;
  return null;
end;
$$;

-- Convierte lo que manda el navegador ([{id, cantidad}]) en líneas con datos de la base.
create or replace function privado.resuelve(p_lineas jsonb) returns jsonb language plpgsql stable set search_path = '' as $$
declare v jsonb; r record; q int; sal jsonb := '[]';
begin
  if jsonb_typeof(p_lineas) is distinct from 'array' or jsonb_array_length(p_lineas) not between 1 and 16 then raise exception 'carrito_vacio'; end if;
  if exists (select 1 from jsonb_array_elements(p_lineas) e where jsonb_typeof(e) <> 'object' or coalesce(e->>'id', '') !~ '^[0-9]{1,12}$' or coalesce(e->>'cantidad', '') !~ '^[0-9]{1,2}$') then
    raise exception 'carrito_invalido';
  end if;
  for v in select jsonb_build_object('id', e->>'id', 'n', sum((e->>'cantidad')::int)) from jsonb_array_elements(p_lineas) e group by e->>'id' order by (e->>'id')::bigint loop
    q := (v->>'n')::int;
    if q not between 1 and 10 then raise exception 'carrito_invalido'; end if;
    select va.id, va.size, va.stock, p.id product_id, p.name, p.color, p.category, p.price_cents, d.status drop_status into r
      from public.variants va join public.products p on p.id = va.product_id join public.drops d on d.id = p.drop_id
      where va.id = (v->>'id')::bigint and p.status = 'publicada';
    if not found then raise exception 'prenda_no_disponible'; end if;
    if r.drop_status <> 'abierto' then raise exception 'drop_cerrado'; end if;
    if r.stock is not null and r.stock < q then raise exception 'sin_existencia' using detail = r.name || ' ' || lower(r.color) || ' ' || r.size; end if;
    sal := sal || jsonb_build_object('variant_id', r.id, 'product_id', r.product_id, 'name', r.name, 'color', r.color, 'category', r.category, 'size', r.size, 'qty', q, 'unit', r.price_cents);
  end loop;
  return sal;
end;
$$;

create or replace function public.cotizar(p_lineas jsonb, p_codigo text default null) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare l jsonb := privado.resuelve(p_lineas); c public.promo_codes; v_sub bigint; v_falta boolean; v_prob text; v_desc int := 0;
begin
  select coalesce(sum((e->>'qty')::bigint * (e->>'unit')::bigint), 0), bool_or(e->>'unit' is null) into v_sub, v_falta from jsonb_array_elements(l) e;
  if nullif(btrim(p_codigo), '') is not null then
    select * into c from public.promo_codes where code = upper(btrim(p_codigo));
    v_prob := privado.problema_codigo(c, v_sub, null);
    if v_prob is null then
      v_desc := privado.descuento(c.code, l);
      if v_desc = 0 and not v_falta then v_prob := 'codigo_no_aplica'; end if;
    end if;
  end if;
  return jsonb_build_object('subtotal', v_sub, 'descuento', v_desc, 'total', v_sub - v_desc, 'por_confirmar', v_falta, 'codigo', case when v_prob is null then c.code end, 'problema', v_prob);
end;
$$;

-- ── Pedir ───────────────────────────────────────────────────────────────────
create or replace function public.pedir(p_llave uuid, p_lineas jsonb, p_nombre text, p_telefono text, p_codigo text default null, p_nota text default '', p_visita uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare o public.orders; l jsonb; c public.promo_codes; v_tel text := privado.telefono(p_telefono); v_nom text := privado.limpio(p_nombre, 60);
  v_sub bigint; v_falta boolean; v_prob text; v_desc int := 0; v_racha bigint;
begin
  if p_llave is null then raise exception 'carrito_invalido'; end if;
  if v_nom = '' then raise exception 'falta_nombre'; end if;
  if v_tel is null then raise exception 'telefono_invalido'; end if;
  -- Dos toques al mismo tiempo se forman; el segundo recibe el mismo folio.
  perform pg_advisory_xact_lock(hashtextextended('pedir:' || p_llave::text, 0));
  select * into o from public.orders where idem = p_llave;
  if not found then
    perform pg_advisory_xact_lock(hashtextextended('tel:' || v_tel, 0));
    if (select count(*) from public.orders where phone = v_tel and created_at > now() - interval '1 hour') >= 6 then raise exception 'demasiados_pedidos'; end if;
    l := privado.resuelve(p_lineas);
    select coalesce(sum((e->>'qty')::bigint * (e->>'unit')::bigint), 0), bool_or(e->>'unit' is null) into v_sub, v_falta from jsonb_array_elements(l) e;
    if nullif(btrim(p_codigo), '') is not null then
      -- El candado va en el código: el último uso solo se entrega una vez.
      select * into c from public.promo_codes where code = upper(btrim(p_codigo)) for update;
      v_prob := privado.problema_codigo(c, v_sub, v_tel);
      if v_prob is not null then raise exception '%', v_prob; end if;
      v_desc := privado.descuento(c.code, l);
    end if;
    if p_visita is not null then
      select v.racha_id into v_racha from public.racha_visits v join public.rachas r on r.id = v.racha_id
        where v.visitor = p_visita and v.expires_at > now() and not r.blocked and r.phone <> v_tel;
    end if;
    insert into public.orders (folio, idem, name, phone, note, subtotal_cents, discount_cents, pending_price, code, racha_id)
      values ('ALV-' || privado.clave(5, 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'), p_llave, v_nom, v_tel, privado.limpio(p_nota, 300), v_sub, v_desc, v_falta, c.code, v_racha)
      returning * into o;
    insert into public.order_lines (order_id, variant_id, product_id, name, color, category, size, qty, unit_cents, cost_cents)
      select o.id, (e->>'variant_id')::bigint, e->>'product_id', e->>'name', e->>'color', e->>'category', e->>'size', (e->>'qty')::smallint, (e->>'unit')::int, k.cost_cents
      from jsonb_array_elements(l) e left join public.product_costs k on k.product_id = e->>'product_id';
  end if;
  return jsonb_build_object('folio', o.folio, 'subtotal', o.subtotal_cents, 'descuento', o.discount_cents, 'total', o.total_cents, 'por_confirmar', o.pending_price, 'codigo', o.code,
    'lineas', (select jsonb_agg(jsonb_build_object('nombre', name, 'color', color, 'talla', size, 'cantidad', qty, 'precio', unit_cents) order by id) from public.order_lines where order_id = o.id));
end;
$$;

-- ── Correo y avisos ─────────────────────────────────────────────────────────
create or replace function public.registrar_correo(p_correo text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v text := lower(btrim(p_correo)); c public.promo_codes;
begin
  if v is null or length(v) > 254 or v !~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$' then raise exception 'correo_invalido'; end if;
  insert into public.subscribers (email) values (v) on conflict do nothing;
  select * into c from public.promo_codes where needs_email and active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now()) order by created_at limit 1;
  return jsonb_build_object('codigo', c.code, 'tipo', c.kind, 'valor', c.value);
end;
$$;

create or replace function public.avisame(p_telefono text, p_variante bigint default null) returns void language plpgsql security definer set search_path = '' as $$
declare v text := privado.telefono(p_telefono);
begin
  if v is null then raise exception 'telefono_invalido'; end if;
  if p_variante is not null and not exists (select 1 from public.variants where id = p_variante) then raise exception 'prenda_no_disponible'; end if;
  if (select count(*) from public.alerts where phone = v and sent_at is null) >= 20 then return; end if;
  insert into public.alerts (variant_id, phone) values (p_variante, v) on conflict do nothing;
end;
$$;

-- ── Racha ───────────────────────────────────────────────────────────────────
create or replace function privado.ve_racha(r public.rachas) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('codigo', r.code, 'nombre', r.name,
    'cintas', (select count(*) from public.racha_ribbons where racha_id = r.id and voided_at is null),
    'en_camino', (select count(*) from public.orders where racha_id = r.id and status = 'pendiente'),
    'saldo', (select coalesce(sum(amount_cents), 0) from public.racha_ledger where racha_id = r.id));
$$;

create or replace function public.racha_alta(p_nombre text, p_telefono text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_tel text := privado.telefono(p_telefono); v_nom text := privado.limpio(p_nombre, 40); v_sec text := privado.clave(32, 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'); r public.rachas;
begin
  if v_nom = '' then raise exception 'falta_nombre'; end if;
  if v_tel is null then raise exception 'telefono_invalido'; end if;
  insert into public.rachas (code, name, phone, secret_hash) values (privado.clave(7, 'abcdefghjkmnpqrstuvwxyz23456789'), v_nom, v_tel, privado.huella(v_sec))
    on conflict (phone) do nothing returning * into r;
  -- No se entrega nada de una racha ajena: se recupera por WhatsApp con el equipo.
  if r.id is null then raise exception 'racha_existe'; end if;
  return privado.ve_racha(r) || jsonb_build_object('llave', v_sec);
end;
$$;

create or replace function public.racha_ver(p_codigo text, p_llave text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r public.rachas;
begin
  select * into r from public.rachas where code = p_codigo and secret_hash = privado.huella(coalesce(p_llave, ''));
  if not found then return null; end if;
  return privado.ve_racha(r);
end;
$$;

-- Gana el primer enlace durante 30 días. Devuelve solo el nombre de quien invita.
create or replace function public.racha_llegada(p_codigo text, p_visita uuid) returns text language plpgsql security definer set search_path = '' as $$
declare r public.rachas; v_nom text;
begin
  select * into r from public.rachas where code = lower(p_codigo) and not blocked;
  if r.id is null or p_visita is null then return null; end if;
  insert into public.racha_visits as v (visitor, racha_id) values (p_visita, r.id)
    on conflict (visitor) do update set racha_id = excluded.racha_id, created_at = now(), expires_at = excluded.expires_at where v.expires_at <= now();
  select x.name into v_nom from public.racha_visits v join public.rachas x on x.id = v.racha_id where v.visitor = p_visita;
  return v_nom;
end;
$$;

-- ── CRM ─────────────────────────────────────────────────────────────────────
create or replace function public.activar_equipo(p_codigo text, p_nombre text default '') returns boolean language plpgsql security definer set search_path = '' as $$
declare v uuid := auth.uid(); n int;
begin
  if v is null then raise exception 'sin_sesion' using errcode = '42501'; end if;
  if public.es_equipo() then return true; end if;
  update privado.activaciones set usado_por = v, usado_en = now()
    where hash = privado.huella(upper(regexp_replace(coalesce(p_codigo, ''), '[^A-Za-z0-9]', '', 'g'))) and usado_en is null and vence > now();
  get diagnostics n = row_count;
  if n = 0 then return false; end if;
  insert into public.team_members (user_id, name) values (v, privado.limpio(p_nombre, 80));
  return true;
end;
$$;

-- Un código nuevo para sumar a otra persona. Solo se ve una vez.
create or replace function public.invitar_equipo() returns text language plpgsql security definer set search_path = '' as $$
declare v text := privado.clave(20, 'ABCDEFGHJKMNPQRSTUVWXYZ23456789');
begin
  perform privado.exige_equipo();
  insert into privado.activaciones (hash, vence) values (privado.huella(v), now() + interval '7 days');
  return regexp_replace(v, '(.{5})(.{5})(.{5})(.{5})', '\1-\2-\3-\4');
end;
$$;

create or replace function privado.mueve(p_variante bigint, p_delta int, p_razon text, p_pedido uuid, p_nota text) returns integer language plpgsql set search_path = '' as $$
declare v integer;
begin
  update public.variants set stock = coalesce(stock, 0) + p_delta where id = p_variante and coalesce(stock, 0) + p_delta >= 0 returning stock into v;
  if not found then raise exception 'sin_existencia'; end if;
  insert into public.inventory_moves (variant_id, delta, reason, order_id, note) values (p_variante, p_delta, p_razon, p_pedido, privado.limpio(p_nota, 200));
  return v;
end;
$$;

create or replace function public.mover_inventario(p_variante bigint, p_delta int, p_razon text default 'ajuste', p_nota text default '') returns integer language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exige_equipo();
  if p_razon not in ('entrada', 'ajuste') or p_delta = 0 then raise exception 'movimiento_invalido'; end if;
  return privado.mueve(p_variante, p_delta, p_razon, null, p_nota);
end;
$$;

-- Conteo físico: deja la talla en la cantidad exacta y guarda la diferencia.
create or replace function public.contar_inventario(p_variante bigint, p_hay int) returns integer language plpgsql security definer set search_path = '' as $$
declare v integer;
begin
  perform privado.exige_equipo();
  if p_hay is null or p_hay not between 0 and 100000 then raise exception 'movimiento_invalido'; end if;
  select coalesce(stock, 0) into v from public.variants where id = p_variante for update;
  if not found then raise exception 'prenda_no_disponible'; end if;
  return privado.mueve(p_variante, p_hay - v, 'conteo', null, '');
end;
$$;

create or replace function privado.recalcula(p_id uuid) returns void language plpgsql set search_path = '' as $$
declare l jsonb; v_sub bigint; v_falta boolean; v_code text;
begin
  select jsonb_agg(jsonb_build_object('category', category, 'qty', qty, 'unit', unit_cents)), coalesce(sum(qty * unit_cents), 0), bool_or(unit_cents is null)
    into l, v_sub, v_falta from public.order_lines where order_id = p_id;
  select code into v_code from public.orders where id = p_id;
  update public.orders set discount_cents = 0, subtotal_cents = v_sub, pending_price = v_falta where id = p_id;
  if v_code is not null then update public.orders set discount_cents = least(v_sub, coalesce(privado.descuento(v_code, l), 0)) where id = p_id; end if;
end;
$$;

create or replace function public.precio_linea(p_linea bigint, p_centavos int) returns void language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  perform privado.exige_equipo();
  if p_centavos is null or p_centavos not between 0 and 10000000 then raise exception 'precio_invalido'; end if;
  select o.id into v from public.orders o join public.order_lines l on l.order_id = o.id where l.id = p_linea and o.status = 'pendiente' for update of o;
  if v is null then raise exception 'pedido_no_editable'; end if;
  update public.order_lines set unit_cents = p_centavos where id = p_linea;
  perform privado.recalcula(v);
end;
$$;

create or replace function privado.confirma(p_id uuid) returns void language plpgsql set search_path = '' as $$
declare o public.orders; r record; s public.settings; v_abonos int;
begin
  select * into o from public.orders where id = p_id for update;
  if not found then raise exception 'pedido_no_existe'; end if;
  if o.status in ('confirmado', 'entregado') then return; end if;
  if o.status <> 'pendiente' then raise exception 'pedido_no_editable'; end if;
  if o.pending_price then raise exception 'falta_precio'; end if;
  for r in select l.variant_id, sum(l.qty)::int n from public.order_lines l join public.variants v on v.id = l.variant_id
           where l.order_id = o.id and v.stock is not null group by l.variant_id order by l.variant_id loop
    perform privado.mueve(r.variant_id, -r.n, 'venta', o.id, o.folio);
  end loop;
  -- La cinta: una por pedido, solo de una persona nueva y nunca de uno mismo.
  if o.racha_id is not null and o.phone is not null
     and not exists (select 1 from public.orders x where x.phone = o.phone and x.id <> o.id and x.status in ('confirmado', 'entregado'))
     and not exists (select 1 from public.rachas x where x.id = o.racha_id and (x.phone = o.phone or x.blocked)) then
    insert into public.racha_ribbons (order_id, racha_id, buyer_phone) values (o.id, o.racha_id, o.phone) on conflict do nothing;
    if found then
      select * into s from public.settings where id = 1;
      if s.racha_on and s.racha_reward_cents > 0 then
        perform 1 from public.rachas where id = o.racha_id for update;
        select count(*) into v_abonos from public.racha_ribbons b where b.racha_id = o.racha_id and b.voided_at is null and b.order_id <> o.id
          and exists (select 1 from public.racha_ledger g where g.order_id = b.order_id and g.reason = 'cinta');
        if v_abonos < s.racha_max_rewards then
          insert into public.racha_ledger (racha_id, order_id, amount_cents, reason) values (o.racha_id, o.id, s.racha_reward_cents, 'cinta');
        end if;
      end if;
    end if;
  end if;
  update public.orders set status = 'confirmado', confirmed_at = now() where id = o.id;
end;
$$;

create or replace function public.confirmar_pedido(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exige_equipo();
  perform privado.confirma(p_id);
end;
$$;

create or replace function public.entregar_pedido(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exige_equipo();
  update public.orders set status = 'entregado' where id = p_id and status = 'confirmado';
  if not found then raise exception 'pedido_no_editable'; end if;
end;
$$;

create or replace function public.cancelar_pedido(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare o public.orders; r record;
begin
  perform privado.exige_equipo();
  select * into o from public.orders where id = p_id for update;
  if not found then raise exception 'pedido_no_existe'; end if;
  if o.status = 'cancelado' then return; end if;
  for r in select variant_id, -sum(delta)::int n from public.inventory_moves where order_id = o.id group by variant_id having sum(delta) < 0 order by variant_id loop
    perform privado.mueve(r.variant_id, r.n, 'cancelacion', o.id, o.folio);
  end loop;
  update public.racha_ribbons set voided_at = now() where order_id = o.id and voided_at is null;
  insert into public.racha_ledger (racha_id, order_id, amount_cents, reason)
    select racha_id, order_id, -sum(amount_cents), 'cancelacion' from public.racha_ledger where order_id = o.id group by racha_id, order_id having sum(amount_cents) <> 0;
  update public.orders set status = 'cancelado', cancelled_at = now() where id = o.id;
end;
$$;

-- Venta en persona: entra confirmada y descuenta inventario igual que una de la página.
create or replace function public.venta_directa(p_llave uuid, p_lineas jsonb, p_nombre text, p_telefono text default null) returns text language plpgsql security definer set search_path = '' as $$
declare o public.orders; l jsonb; v_tel text := privado.telefono(p_telefono);
begin
  perform privado.exige_equipo();
  if nullif(btrim(p_telefono), '') is not null and v_tel is null then raise exception 'telefono_invalido'; end if;
  perform pg_advisory_xact_lock(hashtextextended('pedir:' || p_llave::text, 0));
  select * into o from public.orders where idem = p_llave;
  if found then return o.folio; end if;
  if jsonb_typeof(p_lineas) is distinct from 'array' or jsonb_array_length(p_lineas) = 0 then raise exception 'carrito_vacio'; end if;
  insert into public.orders (folio, idem, channel, name, phone) values ('ALV-' || privado.clave(5, 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'), p_llave, 'directa', coalesce(nullif(privado.limpio(p_nombre, 60), ''), 'Venta directa'), v_tel) returning * into o;
  insert into public.order_lines (order_id, variant_id, product_id, name, color, category, size, qty, unit_cents, cost_cents)
    select o.id, v.id, p.id, p.name, p.color, p.category, v.size, (e->>'cantidad')::smallint, (e->>'precio')::int, k.cost_cents
    from jsonb_array_elements(p_lineas) e join public.variants v on v.id = (e->>'id')::bigint join public.products p on p.id = v.product_id left join public.product_costs k on k.product_id = p.id;
  if not found then raise exception 'prenda_no_disponible'; end if;
  perform privado.recalcula(o.id);
  perform privado.confirma(o.id);
  return o.folio;
end;
$$;

create or replace function public.mover_saldo(p_racha bigint, p_centavos int, p_nota text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exige_equipo();
  perform 1 from public.rachas where id = p_racha for update;
  if not found or p_centavos is null or p_centavos = 0 then raise exception 'movimiento_invalido'; end if;
  if p_centavos < 0 and (select coalesce(sum(amount_cents), 0) from public.racha_ledger where racha_id = p_racha) + p_centavos < 0 then raise exception 'saldo_insuficiente'; end if;
  insert into public.racha_ledger (racha_id, amount_cents, reason, note) values (p_racha, p_centavos, case when p_centavos < 0 then 'uso' else 'ajuste' end, privado.limpio(p_nota, 200));
end;
$$;

create or replace function public.bloquear_racha(p_racha bigint, p_bloqueada boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exige_equipo();
  update public.rachas set blocked = p_bloqueada where id = p_racha;
end;
$$;

-- Llave nueva para quien perdió su teléfono; la anterior deja de servir.
create or replace function public.renovar_racha(p_racha bigint) returns text language plpgsql security definer set search_path = '' as $$
declare v_sec text := privado.clave(32, 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'); v_cod text;
begin
  perform privado.exige_equipo();
  update public.rachas set secret_hash = privado.huella(v_sec) where id = p_racha returning code into v_cod;
  if v_cod is null then raise exception 'movimiento_invalido'; end if;
  return v_cod || '.' || v_sec;
end;
$$;

-- Ventas y gastos por día de negocio en México.
create or replace function public.resumen(p_desde date, p_hasta date) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exige_equipo();
  if p_hasta < p_desde or p_hasta - p_desde > 400 then raise exception 'rango_invalido'; end if;
  return (with v as (
      select (o.confirmed_at at time zone 'America/Mexico_City')::date dia, sum(o.total_cents)::bigint venta, count(*) pedidos,
        sum((select sum(l.qty) from public.order_lines l where l.order_id = o.id)) piezas,
        sum((select sum(l.qty * l.cost_cents) from public.order_lines l where l.order_id = o.id))::bigint costo,
        bool_or(exists (select 1 from public.order_lines l where l.order_id = o.id and l.cost_cents is null)) sin_costo
      from public.orders o where o.status in ('confirmado', 'entregado') and (o.confirmed_at at time zone 'America/Mexico_City')::date between p_desde and p_hasta group by 1),
    g as (select spent_on dia, sum(amount_cents)::bigint gasto from public.expenses where spent_on between p_desde and p_hasta group by 1)
    select jsonb_build_object('venta', coalesce(sum(v.venta), 0), 'pedidos', coalesce(sum(v.pedidos), 0), 'piezas', coalesce(sum(v.piezas), 0), 'costo', coalesce(sum(v.costo), 0),
      'sin_costo', coalesce(bool_or(v.sin_costo), false), 'gasto', coalesce(sum(g.gasto), 0),
      'dias', jsonb_agg(jsonb_build_object('dia', d::date, 'venta', coalesce(v.venta, 0), 'gasto', coalesce(g.gasto, 0)) order by d))
    from generate_series(p_desde::timestamp, p_hasta::timestamp, interval '1 day') d left join v on v.dia = d::date left join g on g.dia = d::date);
end;
$$;

-- ── Quién puede llamar qué ──────────────────────────────────────────────────
do $$
declare f record;
  publicas text[] := array['tienda','outfit','cotizar','pedir','registrar_correo','avisame','racha_alta','racha_ver','racha_llegada'];
  internas text[] := array['es_equipo','activar_equipo','invitar_equipo','mover_inventario','contar_inventario','precio_linea','confirmar_pedido','entregar_pedido','cancelar_pedido','venta_directa','mover_saldo','bloquear_racha','renovar_racha','resumen'];
begin
  for f in select p.oid::regprocedure firma, p.proname::text nombre from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = any (publicas || internas) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.firma);
    execute format('grant execute on function %s to authenticated', f.firma);
    if f.nombre = any (publicas) then execute format('grant execute on function %s to anon', f.firma); end if;
  end loop;
end;
$$;
revoke all on all functions in schema privado from public, anon, authenticated;
