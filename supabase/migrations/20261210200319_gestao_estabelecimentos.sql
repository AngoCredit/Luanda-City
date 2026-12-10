begin;

alter table luanda_vida.catalogo_estabelecimentos
 add column ativa boolean not null default true;

create function luanda_vida.admin_estabelecimentos(dados jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();
begin
 if uid is null or not exists(select 1 from luanda_gestao.administradores where utilizador=uid) then
  raise exception 'Conta sem acesso administrativo.' using errcode='42501';
 end if;
 if dados is not null then
  if jsonb_typeof(dados) is distinct from 'object'
   or coalesce(dados->>'preco','') !~ '^[1-9][0-9]{0,8}$'
   or jsonb_typeof(dados->'ativa') is distinct from 'boolean'
  then raise exception 'Configuração inválida.'; end if;
  update luanda_vida.catalogo_estabelecimentos
   set preco=(dados->>'preco')::integer, ativa=(dados->>'ativa')::boolean
   where id=dados->>'id';
  if not found then raise exception 'Estabelecimento indisponível.'; end if;
 end if;
 return coalesce((
  select jsonb_agg(jsonb_build_object('id',c.id,'nome',c.nome,'tipo',c.tipo,
   'preco',c.preco,'ativa',c.ativa,
   'proprietario',case when c.proprietario is not null then coalesce(nullif(p.state->>'name',''),'Jogador') end)
   order by c.tipo,c.nome,c.id)
  from luanda_vida.catalogo_estabelecimentos c
  left join luanda_vida.players p on p.id=c.proprietario
 ),'[]'::jsonb);
end
$$;

create function public.luanda_admin_estabelecimentos(dados jsonb default null)
returns jsonb language sql security invoker set search_path=''
as $$ select luanda_vida.admin_estabelecimentos(dados) $$;

revoke all on function luanda_vida.admin_estabelecimentos(jsonb),
 public.luanda_admin_estabelecimentos(jsonb) from public, anon, authenticated;
grant execute on function luanda_vida.admin_estabelecimentos(jsonb),
 public.luanda_admin_estabelecimentos(jsonb) to authenticated;

create or replace function luanda_vida.loja_estabelecimentos(acao text, estabelecimento text, preco_esperado integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid := auth.uid();
 carteira integer;
 negocio luanda_vida.catalogo_estabelecimentos;
begin
 if uid is null then raise exception 'Sessão necessária.'; end if;
 if acao = 'estado' then
  select coalesce((p.state->>'balance')::integer,0) into carteira
   from luanda_vida.players p where p.id=uid;
  if not found then raise exception 'Cria a personagem primeiro.'; end if;
  return jsonb_build_object('saldo',carteira,'catalogo',coalesce((
   select jsonb_agg(jsonb_build_object('id',c.id,'nome',c.nome,'tipo',c.tipo,
    'x',c.x,'z',c.z,'preco',c.preco,'disponivel',c.ativa and c.proprietario is null,
    'meu',coalesce(c.proprietario=uid,false)) order by c.tipo,c.nome,c.id)
   from luanda_vida.catalogo_estabelecimentos c where c.ativa or c.proprietario=uid),'[]'::jsonb));
 end if;
 if acao is distinct from 'comprar' then raise exception 'Ação indisponível.'; end if;

 -- Bloqueia a carteira e o estabelecimento durante o mesmo débito.
 select coalesce((p.state->>'balance')::integer,0) into carteira
  from luanda_vida.players p where p.id=uid for update;
 if not found then raise exception 'Cria a personagem primeiro.'; end if;
 select c.* into negocio from luanda_vida.catalogo_estabelecimentos c
  where c.id=estabelecimento for update;
 if not found then raise exception 'Estabelecimento indisponível.'; end if;
 if negocio.proprietario=uid then return jsonb_build_object('saldo',carteira,'id',negocio.id); end if;
 if not negocio.ativa then raise exception 'Estabelecimento indisponível para compra.'; end if;
 if negocio.proprietario is not null then raise exception 'Este estabelecimento já tem proprietário.'; end if;
 if preco_esperado is distinct from negocio.preco then raise exception 'O preço mudou. Reabre o catálogo antes de comprar.'; end if;
 if carteira < negocio.preco then raise exception 'Saldo insuficiente.'; end if;

 carteira := carteira-negocio.preco;
 update luanda_vida.players set state=jsonb_set(state,'{balance}',to_jsonb(carteira)) where id=uid;
 update luanda_vida.catalogo_estabelecimentos set proprietario=uid where id=negocio.id;
 return jsonb_build_object('saldo',carteira,'id',negocio.id);
end
$$;

commit;
