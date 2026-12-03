insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('luanda-taxi-publicidade', 'luanda-taxi-publicidade', true, 2097152, array['image/jpeg','image/png']);

-- A leitura do ficheiro é pública para os jogadores. Só administradores
-- existentes podem carregar imagens e a chave por conteúdo é imutável.
create function luanda_gestao.pode_enviar_publicidade_taxi()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
 select auth.uid() is not null and exists (
   select 1 from luanda_gestao.administradores
   where utilizador = auth.uid()
 );
$$;

revoke all on function luanda_gestao.pode_enviar_publicidade_taxi() from public, anon, authenticated;
grant execute on function luanda_gestao.pode_enviar_publicidade_taxi() to authenticated;

create policy enviar_publicidade_hiace
on storage.objects
for insert
to authenticated
with check (
 bucket_id = 'luanda-taxi-publicidade'
 and name ~ '^hiace/[0-9a-f]{64}[.](jpg|png)$'
 and (select luanda_gestao.pode_enviar_publicidade_taxi())
);
