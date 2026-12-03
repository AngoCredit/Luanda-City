create function luanda_vida.sic(acao text, ocorrencia uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=auth.uid();
 perfil jsonb;
 ficha jsonb;
 estado text;
 registos integer;
 saldo integer;
 agora bigint:=floor(extract(epoch from statement_timestamp()));
 vistos jsonb;
begin
 if uid is null then raise exception 'Sessão necessária.'; end if;
 select p.state into perfil from luanda_vida.players p where p.id=uid for update;
 if perfil is null then raise exception 'Cria a personagem primeiro.'; end if;

 ficha:=coalesce(perfil->'sic','{}'::jsonb);
 estado:=coalesce(ficha->>'estado','livre');
 registos:=coalesce((ficha->>'registos')::integer,0);
 saldo:=(perfil->>'balance')::integer;
 vistos:=coalesce(ficha->'vistos','[]'::jsonb);
 if acao='registar' then
  if ocorrencia is null then raise exception 'Ocorrência inválida.'; end if;
  if not vistos ? ocorrencia::text then
   if registos>=1000 then raise exception 'Limite de registos atingido.'; end if;
   vistos:=vistos||to_jsonb(ocorrencia::text);
   if jsonb_array_length(vistos)>48 then vistos:=vistos-0; end if;
   ficha:=ficha||jsonb_build_object('vistos',vistos,'registos',registos+1,'estado',case when estado='detido' then estado else 'procurado' end);
  end if;
 elsif acao='deter' then
  if estado='procurado' and registos>0 then
   ficha:=ficha||jsonb_build_object('estado','detido','caucaoEm',agora+15,'saidaEm',agora+60);
  end if;
 elsif acao='pagar' then
  if estado='procurado' then raise exception 'Aguarda a detenção para tratar da caução.'; end if;
  if estado='detido' and agora<coalesce((ficha->>'caucaoEm')::bigint,agora) then
   raise exception 'Aguarda o fim da contagem.';
  end if;
  if registos>0 then
   if saldo<registos*10000 then raise exception 'Saldo insuficiente para pagar a caução.'; end if;
   saldo:=saldo-registos*10000;
   ficha:=jsonb_build_object('estado','livre','registos',0,'vistos',vistos);
  end if;
 elsif acao='cumprir' then
  if estado='detido' then
   if agora<coalesce((ficha->>'saidaEm')::bigint,agora) then raise exception 'O tempo de detenção ainda não terminou.'; end if;
   ficha:=(ficha-'caucaoEm'-'saidaEm')||jsonb_build_object('estado','livre');
  end if;
 else
  raise exception 'Ação indisponível.';
 end if;

 update luanda_vida.players set state=perfil||jsonb_build_object('sic',ficha,'balance',saldo) where id=uid;
 return jsonb_build_object('sic',ficha,'balance',saldo);
end
$$;

create function public.luanda_sic(acao text, ocorrencia uuid default null)
returns jsonb language sql security invoker set search_path='' as $$
 select luanda_vida.sic(acao,ocorrencia)
$$;
revoke all on function luanda_vida.sic(text,uuid),public.luanda_sic(text,uuid) from public,anon;
grant execute on function luanda_vida.sic(text,uuid),public.luanda_sic(text,uuid) to authenticated;
