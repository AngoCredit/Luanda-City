alter table public.luanda_config add column mundo jsonb not null default '{}'::jsonb;
-- Reuse the access check, revision lock and history row of the existing admin RPC.
alter function luanda_gestao.painel(integer,jsonb) rename to painel_base;
create function luanda_gestao.painel(versao integer,mudancas jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare resultado jsonb; m jsonb:=mudancas->'mundo'; k text; v jsonb; r integer;
begin
 resultado:=luanda_gestao.painel_base(versao,mudancas-'mundo');
 if m is null then return resultado;end if;
 if jsonb_typeof(m)<>'object' or octet_length(m::text)>524288 then raise exception 'Configuração inválida';end if;
 for k,v in select * from jsonb_each(m) loop
  if k='folego' then
   if jsonb_typeof(v)<>'number' or (v::text)::numeric not between 5 and 120 then raise exception 'Fôlego inválido';end if;
  elsif k='banners' then
   if jsonb_typeof(v)<>'object' then raise exception 'Banners inválidos';end if;
  elsif k not in ('publicidade','ondas','aves','peixes','mergulho','postes','avioes','helicoptero','fumo','capotar') or jsonb_typeof(v)<>'boolean' then raise exception 'Opção inválida';end if;
 end loop;
 for k,v in select * from jsonb_each(coalesce(m->'banners','{}')) loop
  if length(k)>40 or jsonb_typeof(v)<>'object' or v-array['ativo','texto','cor','imagem']<>'{}' or jsonb_typeof(v->'ativo') is distinct from 'boolean'
   or length(v->>'texto')>120 or (v->>'cor')!~'^#[0-9a-fA-F]{6}$' or length(v->>'imagem')>1500 or coalesce(v->>'imagem','') !~ '^(https://|$)' then raise exception 'Banner inválido';end if;
 end loop;
 update public.luanda_config set mundo=m where id=1 returning revisao into r;
 update luanda_gestao.historico set depois=jsonb_set(depois,'{mundo}',m) where revisao=r;
 return luanda_gestao.painel_base(null,null);
end $$;
revoke all on function luanda_gestao.painel(integer,jsonb) from public,anon;
grant execute on function luanda_gestao.painel(integer,jsonb) to authenticated;
create or replace function public.luanda_painel(versao integer default null,mudancas jsonb default null)
returns jsonb language sql security invoker set search_path='' as $$select luanda_gestao.painel(versao,mudancas)$$;
