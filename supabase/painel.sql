create schema luanda_gestao;
revoke all on schema luanda_gestao from public, anon, authenticated;
grant usage on schema luanda_gestao to authenticated;

create table luanda_gestao.administradores (
 utilizador uuid primary key references auth.users(id) on delete cascade
);
create table public.luanda_config (
 id smallint primary key check(id=1),
 revisao integer not null default 1,
 aviso text not null default '' check(char_length(aviso)<=160),
 veiculos integer not null default 6 check(veiculos between 0 and 6),
 peoes integer not null default 5 check(peoes between 0 and 5),
 radio boolean not null default true
);
insert into public.luanda_config(id) values(1);
create table luanda_gestao.historico (
 revisao integer primary key, instante timestamptz not null default now(),
 autor uuid not null, antes jsonb not null, depois jsonb not null
);
alter table public.luanda_config enable row level security;
alter table luanda_gestao.administradores enable row level security;
alter table luanda_gestao.historico enable row level security;
revoke all on public.luanda_config from public,anon,authenticated;
grant select on public.luanda_config to anon,authenticated;
create policy leitura_config on public.luanda_config for select to anon,authenticated using(true);
revoke all on all tables in schema luanda_gestao from public,anon,authenticated;

create function luanda_gestao.painel(versao integer, mudancas jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); anterior public.luanda_config; atual public.luanda_config;
begin
 if uid is null or not exists(select 1 from luanda_gestao.administradores where utilizador=uid) then
  raise exception 'Conta sem acesso administrativo' using errcode='42501';
 end if;
 if mudancas is not null then
  if jsonb_typeof(mudancas)<>'object' or not(mudancas ?& array['aviso','veiculos','peoes','radio'])
    or jsonb_typeof(mudancas->'aviso')<>'string' or jsonb_typeof(mudancas->'radio')<>'boolean'
    or jsonb_typeof(mudancas->'veiculos')<>'number' or jsonb_typeof(mudancas->'peoes')<>'number'
    or mudancas-array['aviso','veiculos','peoes','radio']<>'{}'::jsonb then raise exception 'Definições inválidas';end if;
  select * into anterior from public.luanda_config where id=1 for update;
  if anterior.revisao is distinct from versao then raise exception 'Outra sessão alterou as definições. Atualiza antes de guardar.';end if;
  update public.luanda_config set revisao=revisao+1,aviso=trim(mudancas->>'aviso'),veiculos=(mudancas->>'veiculos')::integer,
   peoes=(mudancas->>'peoes')::integer,radio=(mudancas->>'radio')::boolean where id=1 returning * into atual;
  insert into luanda_gestao.historico(revisao,autor,antes,depois) values(atual.revisao,uid,to_jsonb(anterior),to_jsonb(atual));
 end if;
 return jsonb_build_object('config',(select to_jsonb(c) from public.luanda_config c where id=1),
  'personagens',(select count(*) from luanda_vida.players),'recentes',(select count(*) from luanda_vida.players where seen>now()-interval '5 minutes'),
  'mensagens',(select count(*) from luanda_vida.chat),
  'historico',(select coalesce(jsonb_agg(to_jsonb(h) order by revisao desc),'[]'::jsonb) from (select * from luanda_gestao.historico order by revisao desc limit 20) h));
end $$;
create function public.luanda_painel(versao integer default null,mudancas jsonb default null)
returns jsonb language sql security invoker set search_path='' as $$ select luanda_gestao.painel(versao,mudancas) $$;
revoke all on function luanda_gestao.painel(integer,jsonb),public.luanda_painel(integer,jsonb) from public,anon,authenticated;
grant execute on function luanda_gestao.painel(integer,jsonb),public.luanda_painel(integer,jsonb) to authenticated;
