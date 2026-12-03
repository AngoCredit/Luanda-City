create function luanda_vida.novo_bairro(dados jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); zona record; novo_pos jsonb; saldo integer; resultado jsonb;
begin
 if uid is null then raise exception 'Sessão necessária.'; end if;
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 if exists(select 1 from luanda_vida.players where id=uid) then
  return luanda_vida.act('entrar',dados);
 end if;
 resultado:=luanda_vida.act('entrar',dados-'pos');
 select * into zona from (values
  ('Cazenga','Cazenga Popular',6298,2787,25000,220000),
  ('Samba','Corimba',-3382,6312,35000,320000),
  ('Viana','Vila de Viana',15466,10782,30000,300000),
  ('Sambizanga','São Paulo',2797,559,25000,210000),
  ('Rangel','Vila Alice',1886,2033,40000,370000),
  ('Talatona','Talatona',-4332,12474,150000,1000000),
  ('Kilamba','Centralidade do Kilamba',3840,21265,85000,650000)
 ) b(municipio,bairro,x,z,minimo,maximo) order by random() limit 1;
 novo_pos:=jsonb_build_array(zona.x,zona.z);
 saldo:=zona.minimo+floor(random()*(zona.maximo-zona.minimo+1))::integer;
 update luanda_vida.players set state=state||jsonb_build_object('pos',novo_pos,'home',novo_pos,'bairroNascimento',zona.bairro,
  'municipioNascimento',zona.municipio,'balance',saldo)
 where id=uid returning state into dados;
 return jsonb_set(resultado,'{self}',dados);
end $$;

create function luanda_vida.entrada(acao text,dados jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
begin
 if acao='entrar' then return luanda_vida.novo_bairro(dados); end if;
 return luanda_vida.act(acao,dados);
end $$;

create or replace function public.luanda_vida_action(action text,data jsonb default '{}')
returns jsonb language sql security invoker set search_path='' as $$select luanda_vida.entrada(action,data)$$;
revoke all on function luanda_vida.entrada(text,jsonb),luanda_vida.novo_bairro(jsonb) from public,anon;
grant execute on function luanda_vida.entrada(text,jsonb),luanda_vida.novo_bairro(jsonb) to authenticated;

create table luanda_vida.catalogo_carros (
 id text primary key check (id ~ '^[a-z0-9-]{3,48}$'),
 nome text not null check (char_length(nome) between 1 and 80),
 preco integer not null check (preco between 1 and 10000000),
 modelo text not null check (modelo in ('sedan','hiace','glb')),
 ativo boolean not null default true,
 visual text,
 origem text,
 check (visual is null or visual ~ '^carros/[0-9a-f]{64}[.]glb$'),
 check (origem is null or origem ~ '^carros/[0-9a-f]{64}[.]blend$'),
 check (modelo<>'glb' or visual is not null)
);
alter table luanda_vida.catalogo_carros enable row level security;
revoke all on luanda_vida.catalogo_carros from public,anon,authenticated;
insert into luanda_vida.catalogo_carros(id,nome,preco,modelo) values
 ('sedan-luanda','Sedan Luanda',42000,'sedan'),('hiace-azul','Hiace Azul e Branco',145000,'hiace');

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('luanda-carros-glb','luanda-carros-glb',true,10485760,array['model/gltf-binary']),
 ('luanda-carros-blend','luanda-carros-blend',false,52428800,array['application/octet-stream']);
create policy admin_enviar_carros_glb on storage.objects for insert to authenticated with check (
 bucket_id='luanda-carros-glb' and name ~ '^carros/[0-9a-f]{64}[.]glb$' and (select luanda_gestao.pode_enviar_publicidade_taxi())
);
create policy admin_enviar_carros_blend on storage.objects for insert to authenticated with check (
 bucket_id='luanda-carros-blend' and name ~ '^carros/[0-9a-f]{64}[.]blend$' and (select luanda_gestao.pode_enviar_publicidade_taxi())
);
create policy admin_ler_carros_blend on storage.objects for select to authenticated using (
 bucket_id='luanda-carros-blend' and (select luanda_gestao.pode_enviar_publicidade_taxi())
);

create function luanda_vida.loja_carros(acao text,carro text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); s jsonb; garagem jsonb; atual luanda_vida.catalogo_carros; item jsonb; saldo integer;
begin
 if uid is null then raise exception 'Sessão necessária.'; end if;
 if acao='estado' then
  return jsonb_build_object('catalogo',coalesce((select jsonb_agg(to_jsonb(c)-'origem' order by c.preco,c.id)
   from luanda_vida.catalogo_carros c where c.ativo),'[]'::jsonb));
 end if;
 select p.state into s from luanda_vida.players p where p.id=uid for update;
 if s is null then raise exception 'Cria a personagem.';end if;
 if coalesce(carro,'') !~ '^[a-z0-9-]{3,48}$' then raise exception 'Carro indisponível.';end if;
 garagem:=coalesce(s->'garagem','{"carros":{}}'::jsonb);saldo:=(s->>'balance')::integer;
 if acao='comprar' then
  select c.* into atual from luanda_vida.catalogo_carros c where c.id=carro and c.ativo;
  if not found then raise exception 'Carro indisponível.';end if;
  if garagem->'carros' ? carro then raise exception 'Já tens este carro.';end if;
  if saldo<atual.preco then raise exception 'Saldo insuficiente.';end if;
  item:=jsonb_build_object('id',carro,'nome',atual.nome,'modelo',atual.modelo,'visual',atual.visual);
  garagem:=jsonb_set(garagem,'{carros}',(garagem->'carros')||jsonb_build_object(carro,item));
  saldo:=saldo-atual.preco;
 elsif acao='equipar' then
  item:=garagem->'carros'->carro;
  if item is null then raise exception 'Este carro ainda não está na tua garagem.';end if;
 else
  raise exception 'Ação indisponível.';
 end if;
 garagem:=garagem||jsonb_build_object('equipado',carro);
 s:=s||jsonb_build_object('garagem',garagem,'balance',saldo);
 update luanda_vida.players set state=s where id=uid;
 return s;
end $$;

create function luanda_vida.admin_carros(dados jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); caminho text; ficheiro text;
begin
 if uid is null or not exists(select 1 from luanda_gestao.administradores where utilizador=uid) then
  raise exception 'Conta sem acesso administrativo.' using errcode='42501';
 end if;
 if dados is not null then
  caminho:=nullif(dados->>'visual','');ficheiro:=nullif(dados->>'origem','');
  if caminho is not null and not exists(select 1 from storage.objects where bucket_id='luanda-carros-glb' and name=caminho)
   then raise exception 'O modelo GLB ainda não está disponível.'; end if;
  if ficheiro is not null and not exists(select 1 from storage.objects where bucket_id='luanda-carros-blend' and name=ficheiro)
   then raise exception 'O ficheiro Blender ainda não está disponível.'; end if;
  insert into luanda_vida.catalogo_carros(id,nome,preco,modelo,ativo,visual,origem)
   values(dados->>'id',btrim(dados->>'nome'),(dados->>'preco')::integer,dados->>'modelo',(dados->>'ativo')::boolean,caminho,ficheiro)
  on conflict(id) do update set nome=excluded.nome,preco=excluded.preco,modelo=excluded.modelo,ativo=excluded.ativo,visual=excluded.visual,origem=excluded.origem;
 end if;
 return coalesce((select jsonb_agg(to_jsonb(c) order by c.preco,c.id) from luanda_vida.catalogo_carros c),'[]'::jsonb);
end $$;

create function public.luanda_loja_carros(acao text,carro text default null)
returns jsonb language sql security invoker set search_path='' as $$select luanda_vida.loja_carros(acao,carro)$$;
create function public.luanda_admin_carros(dados jsonb default null)
returns jsonb language sql security invoker set search_path='' as $$select luanda_vida.admin_carros(dados)$$;
revoke all on function luanda_vida.loja_carros(text,text),public.luanda_loja_carros(text,text),
 luanda_vida.admin_carros(jsonb),public.luanda_admin_carros(jsonb) from public,anon;
grant execute on function luanda_vida.loja_carros(text,text),public.luanda_loja_carros(text,text),
 luanda_vida.admin_carros(jsonb),public.luanda_admin_carros(jsonb) to authenticated;
