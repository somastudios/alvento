-- Esquema para funciones internas: la API pública no lo expone.
create schema if not exists privado;
revoke all on schema privado from public, anon, authenticated;

create or replace function privado.toca_actualizado()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
