-- Quita TODO lo de Alvento, con sus datos. Saca un respaldo antes de correrlo.
drop function if exists public.tienda(), public.outfit(text), public.cotizar(jsonb, text), public.pedir(uuid, jsonb, text, text, text, text, uuid),
  public.registrar_correo(text), public.avisame(text, bigint), public.racha_alta(text, text), public.racha_ver(text, text), public.racha_llegada(text, uuid),
  public.activar_equipo(text, text), public.invitar_equipo(), public.mover_inventario(bigint, int, text, text), public.contar_inventario(bigint, int),
  public.precio_linea(bigint, int), public.confirmar_pedido(uuid), public.entregar_pedido(uuid), public.cancelar_pedido(uuid),
  public.venta_directa(uuid, jsonb, text, text), public.mover_saldo(bigint, int, text), public.bloquear_racha(bigint, boolean), public.renovar_racha(bigint), public.resumen(date, date);
drop table if exists public.alerts, public.outfits, public.racha_ledger, public.racha_ribbons, public.expenses, public.inventory_moves, public.order_lines, public.orders,
  public.racha_visits, public.rachas, public.subscribers, public.promo_codes, public.settings, public.variants, public.product_costs, public.products, public.drops, public.team_members cascade;
drop function if exists public.es_equipo();
drop schema if exists privado cascade;
