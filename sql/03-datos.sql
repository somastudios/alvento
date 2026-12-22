-- ALVENTO · datos de arranque. Solo lo confirmado: sin precio, sin existencias
-- y con VIENTO15 apagado hasta que se decidan sus condiciones.
insert into public.settings (id) values (1) on conflict do nothing;
insert into public.drops (id, name, status) values (1, 'Drop 001', 'abierto') on conflict do nothing;
insert into public.products (id, drop_id, category, name, color, status, sort) values
  ('hoodie-negro', 1, 'hoodie', 'Hoodie Estructura 01', 'Negro', 'publicada', 10),
  ('hoodie-gris', 1, 'hoodie', 'Hoodie Estructura 01', 'Gris jaspe', 'publicada', 20),
  ('pants-negro', 1, 'pants', 'Pants Estructura 01', 'Negro', 'publicada', 30),
  ('pants-gris', 1, 'pants', 'Pants Estructura 01', 'Gris jaspe', 'publicada', 40)
  on conflict do nothing;
insert into public.promo_codes (code, kind, value, active, needs_email) values ('VIENTO15', 'porcentaje', 15, false, true) on conflict do nothing;
