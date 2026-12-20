-- =====================================================================
-- BRINCAZ 003 — fotos dos brinquedos
-- Caminho: <loja_id>/<arquivo>.jpg — a primeira pasta define a locadora.
-- Leitura pública (aparecem no link de reservas). Só imagens, até 3 MB, sem SVG.
-- =====================================================================

create or replace function privado.loja_da_pasta(p_nome text)
returns uuid language sql immutable set search_path = ''
as $$
  select case when split_part(p_nome, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              then split_part(p_nome, '/', 1)::uuid end;
$$;
revoke execute on function privado.loja_da_pasta(text) from public, anon;
grant  execute on function privado.loja_da_pasta(text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('brinquedos', 'brinquedos', true, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists brincaz_fotos_ver on storage.objects;
create policy brincaz_fotos_ver on storage.objects for select to authenticated
  using (bucket_id = 'brinquedos' and privado.e_membro(privado.loja_da_pasta(name)));
drop policy if exists brincaz_fotos_enviar on storage.objects;
create policy brincaz_fotos_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'brinquedos' and privado.e_membro(privado.loja_da_pasta(name)));
drop policy if exists brincaz_fotos_trocar on storage.objects;
create policy brincaz_fotos_trocar on storage.objects for update to authenticated
  using (bucket_id = 'brinquedos' and privado.e_membro(privado.loja_da_pasta(name)))
  with check (bucket_id = 'brinquedos' and privado.e_membro(privado.loja_da_pasta(name)));
drop policy if exists brincaz_fotos_apagar on storage.objects;
create policy brincaz_fotos_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'brinquedos' and privado.e_membro(privado.loja_da_pasta(name)));
