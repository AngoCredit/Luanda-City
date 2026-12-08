create table luanda_vida.anuncios_residencias (
 imovel text primary key references luanda_vida.catalogo_residencias(id),
 dono uuid not null references luanda_vida.players(id) on delete cascade,
 tipo text not null check(tipo in ('venda','renda')),
 preco integer not null check(preco between 1 and 100000000),
 criado timestamptz not null default now()
);
create table luanda_vida.arrendamentos (
 imovel text primary key references luanda_vida.catalogo_residencias(id),
 senhorio uuid not null references luanda_vida.players(id) on delete cascade,
 inquilino uuid not null references luanda_vida.players(id) on delete cascade,
 fim timestamptz not null,
 check(senhorio<>inquilino)
);
create table luanda_vida.transacoes_residencias (
 id uuid primary key default gen_random_uuid(), imovel text not null, vendedor uuid not null, comprador uuid not null,
 tipo text not null check(tipo in ('venda','renda')), preco integer not null check(preco>0), instante timestamptz not null default now()
);
alter table luanda_vida.anuncios_residencias enable row level security;
alter table luanda_vida.arrendamentos enable row level security;
alter table luanda_vida.transacoes_residencias enable row level security;
revoke all on luanda_vida.anuncios_residencias,luanda_vida.arrendamentos,luanda_vida.transacoes_residencias from public,anon,authenticated;
create function luanda_vida.mercado_residencias(acao text, imovel text, preco integer, tipo text)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare
 uid uuid:=auth.uid(); meu jsonb; outro jsonb; anuncio luanda_vida.anuncios_residencias; casa jsonb; saldo bigint; saldo_dono bigint;
begin
 if uid is null then raise exception 'Sessão necessária.' using errcode='42501';end if;
 if acao='estado' then
  return jsonb_build_object('anuncios',coalesce((select jsonb_agg(jsonb_build_object('imovel',a.imovel,'tipo',a.tipo,'preco',a.preco,'meu',a.dono=uid)) from luanda_vida.anuncios_residencias a join luanda_vida.players p on p.id=a.dono join luanda_vida.catalogo_residencias c on c.id=a.imovel where c.ativa and p.state->'residencias' ? a.imovel and not exists(select 1 from luanda_vida.arrendamentos l where l.imovel=a.imovel and l.fim>now())),'[]'::jsonb),
  'arrendados',coalesce((select jsonb_agg(jsonb_build_object('imovel',l.imovel,'fim',l.fim,'inquilino',l.inquilino=uid)) from luanda_vida.arrendamentos l where l.fim>now() and (l.inquilino=uid or l.senhorio=uid)),'[]'::jsonb));
 end if;
 if imovel is null or char_length(imovel)>48 then raise exception 'Residência inválida.';end if;
 -- All market mutations for one property serialize; player rows are locked in UUID order.
 perform pg_advisory_xact_lock(527014,hashtext(imovel));
 select a.* into anuncio from luanda_vida.anuncios_residencias a where a.imovel=mercado_residencias.imovel;
 if acao in ('anunciar','cancelar') then
  select p.state into meu from luanda_vida.players p where p.id=uid for update;
  if meu->'residencias'->imovel is null then raise exception 'Não és proprietário.' using errcode='42501';end if;
  if acao='cancelar' then
   delete from luanda_vida.anuncios_residencias a where a.imovel=mercado_residencias.imovel and a.dono=uid;
   return jsonb_build_object('self',meu);
  end if;
  if tipo is null or tipo not in ('venda','renda') or preco is null or preco not between 1 and 100000000 then raise exception 'Preço ou modalidade inválidos.';end if;
  if exists(select 1 from luanda_vida.arrendamentos l where l.imovel=mercado_residencias.imovel and l.fim>now()) then raise exception 'Existe um arrendamento ativo.';end if;
  if not exists(select 1 from luanda_vida.catalogo_residencias c where c.id=imovel and c.ativa) then raise exception 'Residência indisponível.';end if;
  insert into luanda_vida.anuncios_residencias as a values(imovel,uid,tipo,preco,now()) on conflict on constraint anuncios_residencias_pkey do update set dono=excluded.dono,tipo=excluded.tipo,preco=excluded.preco,criado=excluded.criado;
  return jsonb_build_object('self',meu);
 end if;
 if acao is distinct from 'aceitar' or anuncio.dono is null or anuncio.dono=uid or preco is distinct from anuncio.preco or tipo is distinct from anuncio.tipo then raise exception 'Anúncio indisponível ou alterado.';end if;
 if exists(select 1 from luanda_vida.arrendamentos l where l.imovel=mercado_residencias.imovel and l.fim>now()) then raise exception 'Residência arrendada.';end if;
 if not exists(select 1 from luanda_vida.catalogo_residencias c where c.id=imovel and c.ativa) then raise exception 'Residência indisponível.';end if;
 perform p.id from luanda_vida.players p where p.id in(uid,anuncio.dono) order by p.id for update;
 select p.state into meu from luanda_vida.players p where p.id=uid;
 select p.state into outro from luanda_vida.players p where p.id=anuncio.dono;
 casa:=outro->'residencias'->imovel;
 if meu is null or casa is null or meu->'residencias'->imovel is not null then raise exception 'Transação indisponível.';end if;
 saldo:=(meu->>'balance')::bigint;saldo_dono:=(outro->>'balance')::bigint;
 if saldo<anuncio.preco then raise exception 'Saldo insuficiente.';end if;
 if saldo_dono+anuncio.preco>2147483647 then raise exception 'Limite de saldo do proprietário.';end if;
 meu:=meu||jsonb_build_object('balance',saldo-anuncio.preco);
 outro:=outro||jsonb_build_object('balance',saldo_dono+anuncio.preco);
 if anuncio.tipo='venda' then
  meu:=meu||jsonb_build_object('residencias',coalesce(meu->'residencias','{}'::jsonb)||jsonb_build_object(imovel,casa));
  outro:=outro||jsonb_build_object('residencias',(outro->'residencias')-imovel);
 else
  insert into luanda_vida.arrendamentos values(imovel,anuncio.dono,uid,now()+interval '7 days') on conflict on constraint arrendamentos_pkey do update set senhorio=excluded.senhorio,inquilino=excluded.inquilino,fim=excluded.fim;
 end if;
 update luanda_vida.players set state=meu where id=uid;
 update luanda_vida.players set state=outro where id=anuncio.dono;
 delete from luanda_vida.anuncios_residencias a where a.imovel=mercado_residencias.imovel;
 insert into luanda_vida.transacoes_residencias(imovel,vendedor,comprador,tipo,preco) values(imovel,anuncio.dono,uid,anuncio.tipo,anuncio.preco);
 return jsonb_build_object('self',meu);
end $f$;
revoke all on function luanda_vida.mercado_residencias(text,text,integer,text) from public,anon,authenticated;
grant execute on function luanda_vida.mercado_residencias(text,text,integer,text) to authenticated;
create function public.luanda_mercado_residencias(acao text, imovel text default null, preco integer default null, tipo text default null)
returns jsonb language sql security invoker set search_path='' as $f$ select luanda_vida.mercado_residencias(acao,imovel,preco,tipo) $f$;
revoke all on function public.luanda_mercado_residencias(text,text,integer,text) from public,anon,authenticated;
grant execute on function public.luanda_mercado_residencias(text,text,integer,text) to authenticated;
CREATE OR REPLACE FUNCTION luanda_vida.porta_residencia(imovel text, acao text, preco_esperado integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 uid uuid:=auth.uid();
 perfil jsonb; casa jsonb; pvp jsonb; visto timestamptz;
 agora bigint:=floor(extract(epoch from clock_timestamp())*1000);
 vida integer;
begin
 if uid is null then raise exception 'Sessão necessária.'; end if;
 select p.state,p.seen into perfil,visto from luanda_vida.players p where p.id=uid for update;
 if perfil is null then raise exception 'Cria a personagem primeiro.'; end if;
 pvp:=coalesce(perfil->'pvp','{}'::jsonb);
 vida:=coalesce((pvp->>'vida')::integer,100);
 casa:=perfil->'residencias'->imovel;
 if acao='dormir' then
  if exists(select 1 from luanda_vida.arrendamentos a where a.imovel=porta_residencia.imovel and a.fim>clock_timestamp() and a.senhorio=uid) then
   raise exception 'Residência arrendada.';
  end if;
  if casa is null and exists(select 1 from luanda_vida.arrendamentos a where a.imovel=porta_residencia.imovel and a.fim>clock_timestamp() and a.inquilino=uid) then
   select to_jsonb(c) into casa from luanda_vida.catalogo_residencias c where c.id=imovel;
  end if;
 end if;
 if acao='comprar' and casa is null then
  select to_jsonb(c) into casa from luanda_vida.catalogo_residencias c where c.id=imovel and c.ativa for share;
 end if;
 if casa is null then raise exception 'Residência indisponível.'; end if;
 if vida<=0 or perfil#>>'{sic,estado}'='detido' or pvp->>'emPe' is distinct from 'true'
   or visto<clock_timestamp()-interval '6 seconds' or not coalesce(
    ((perfil#>>'{pos,0}')::float8-(casa->>'x')::float8-sin((casa->>'angulo')::float8)*3.58)^2+
    ((perfil#>>'{pos,1}')::float8-(casa->>'z')::float8-cos((casa->>'angulo')::float8)*3.58)^2<=3.25^2,false)
 then raise exception 'Aproxima-te da porta a pé.'; end if;
 if acao='comprar' then return luanda_vida.loja_residencias(acao,imovel,preco_esperado); end if;
 if acao is distinct from 'dormir' then raise exception 'Ação indisponível.'; end if;
 if agora-greatest(coalesce((perfil->>'descansouEm')::bigint,0),coalesce((pvp->>'feridoEm')::bigint,0),
   coalesce((pvp->>'ataqueEm')::bigint,0))<30000
 then raise exception 'Aguarda 30 segundos após o último descanso ou combate.'; end if;
 if vida>=100 then return perfil; end if;
 perfil:=perfil||jsonb_build_object('pvp',pvp||jsonb_build_object('vida',least(100,vida+25)),'descansouEm',agora);
 update luanda_vida.players set state=perfil where id=uid;
 return perfil;
end
$function$

;
