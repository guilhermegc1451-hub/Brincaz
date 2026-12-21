-- BRINCAZ · 005 · Limites de tempo nas conexões da API.
--
-- O app NÃO abre conexão direta com o Postgres: o navegador fala com a API do Supabase (PostgREST)
-- por HTTPS, e o PostgREST mantém um pool pequeno de conexões reaproveitadas (papel "authenticator").
-- Aqui só garantimos que nenhuma conexão desse pool fique presa:
--   • idle_in_transaction_session_timeout: derruba transação aberta e parada (ex.: cliente caiu no meio).
--   • statement_timeout / lock_timeout: nenhuma consulta ou espera de trava (inclusive as travas da
--     agenda em salvar_reserva/vitrine_reservar) segura a conexão por muito tempo.
-- Não usamos idle_session_timeout no authenticator: ele mataria as conexões ociosas do próprio pool,
-- que o PostgREST já recicla sozinho.

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticator') then
    execute 'alter role authenticator set idle_in_transaction_session_timeout = ''30s''';
    execute 'alter role authenticator set statement_timeout = ''8s''';
    execute 'alter role authenticator set lock_timeout = ''8s''';
  end if;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    -- Visitantes do link de reservas: consultas curtas e espera curta pela trava da agenda.
    execute 'alter role anon set statement_timeout = ''3s''';
    execute 'alter role anon set lock_timeout = ''3s''';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'alter role authenticated set statement_timeout = ''8s''';
    execute 'alter role authenticated set lock_timeout = ''5s''';
  end if;
end $$;
