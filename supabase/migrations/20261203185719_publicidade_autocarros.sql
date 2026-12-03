create policy enviar_publicidade_autocarros
on storage.objects
for insert
to authenticated
with check (
 bucket_id = 'luanda-taxi-publicidade'
 and name ~ '^autocarro/[0-9a-f]{64}[.](jpg|png)$'
 and (select luanda_gestao.pode_enviar_publicidade_taxi())
);
