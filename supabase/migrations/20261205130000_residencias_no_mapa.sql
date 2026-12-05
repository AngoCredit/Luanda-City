create index if not exists players_residencias_gin
 on luanda_vida.players using gin ((state->'residencias'))
 where state ? 'residencias';

create or replace function luanda_vida.loja_residencias(acao text, imovel text, preco_esperado integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); perfil jsonb; casa luanda_vida.catalogo_residencias; saldo integer; propriedades jsonb;
begin
 if uid is null then raise exception 'Sessão necessária.'; end if;
 if acao='estado' then
  return jsonb_build_object('catalogo',coalesce((select jsonb_agg(to_jsonb(c)||jsonb_build_object('proprietarios',d.nomes) order by c.municipio,c.preco,c.id)
   from luanda_vida.catalogo_residencias c
   cross join lateral (
    select coalesce(jsonb_agg(coalesce(nullif(p.state->>'name',''),'Morador')
      order by p.state->>'name',p.id),'[]'::jsonb) as nomes
    from luanda_vida.players p where p.state ? 'residencias' and p.state->'residencias' ? c.id
   ) d where c.ativa),'[]'::jsonb));
 end if;
 if acao is distinct from 'comprar' then raise exception 'Ação indisponível.'; end if;
 select p.state into perfil from luanda_vida.players p where p.id=uid for update;
 if perfil is null then raise exception 'Cria a personagem primeiro.'; end if;
 propriedades:=coalesce(perfil->'residencias','{}'::jsonb);
 if propriedades ? imovel then return perfil; end if;
 select c.* into casa from luanda_vida.catalogo_residencias c where c.id=imovel and c.ativa for share;
 if not found then raise exception 'Residência indisponível.'; end if;
 -- Serialize purchases of the same residence across both purchase endpoints.
 perform pg_advisory_xact_lock(527013,hashtext(casa.id));
 if exists(select 1 from luanda_vida.players p where p.state ? 'residencias' and p.state->'residencias' ? casa.id)
 then raise exception 'Esta residência já tem proprietário.'; end if;
 saldo:=coalesce((perfil->>'balance')::integer,0);
 if preco_esperado is not null and preco_esperado<>casa.preco then raise exception 'O preço mudou. Reabre o catálogo antes de comprar.'; end if;
 if saldo<casa.preco then raise exception 'Saldo insuficiente.'; end if;
 propriedades:=propriedades||jsonb_build_object(imovel,to_jsonb(casa)-'ativa');
 perfil:=perfil||jsonb_build_object('residencias',propriedades,'balance',saldo-casa.preco);
 update luanda_vida.players set state=perfil where id=uid;
 return perfil;
end
$$;
