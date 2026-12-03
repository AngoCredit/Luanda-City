create or replace function luanda_vida.presenca_veicular(px double precision,pz double precision,rumo double precision,em_pe boolean,viatura jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid:=auth.uid(); horario timestamptz:=now(); perfil jsonb;
begin
 if coalesce(em_pe,false) or jsonb_typeof(viatura) is distinct from 'object'
  or coalesce(viatura->>'modelo','') not in ('taxi','autocarro','car','sedan','policia','agua','bombeiros','comida')
 then viatura:=null;
 else viatura:=jsonb_build_object('modelo',viatura->>'modelo',
  'origem',case when viatura->>'origem'~'^(marginal:[0-9]{1,6}|regional:-?[0-9]{1,12})$' then viatura->>'origem' end);
 end if;
 if uid is null then raise exception 'Sessão necessária.'; end if;
 if not coalesce(px between -14000 and 30000 and pz between -10000 and 30000 and rumo between -7 and 7,false) then
  raise exception 'Posição inválida.';
 end if;
 update luanda_vida.players p
 set state=p.state||jsonb_build_object('pos',jsonb_build_array(px,pz),'rumo',rumo,
  'viaturaOnline',viatura,'posAtualizadaEm',floor(extract(epoch from horario)*1000),
  'pvp',coalesce(p.state->'pvp','{}'::jsonb)||jsonb_build_object('emPe',coalesce(em_pe,false))),seen=horario
 where p.id=uid returning p.state into perfil;
 if perfil is null then raise exception 'Cria a personagem'; end if;
 return jsonb_build_object('self',perfil,'peers',coalesce((
  select jsonb_agg(q.jogador) from (
   select jsonb_build_object('id',p.id,'name',p.state->'name','pos',p.state->'pos','rumo',p.state->'rumo',
    'viatura',p.state->'viaturaOnline','gestureUntil',p.state->'gestureUntil','outfit',p.state->'outfit','visual',p.state->'visual',
    'pvp',jsonb_build_object('vida',coalesce(p.state#>'{pvp,vida}','100'::jsonb),
     'armado',coalesce(p.state#>>'{pvp,armado}'='true' and p.state#>>'{pvp,emPe}'='true' and p.state#>>'{sic,estado}' is distinct from 'detido',false),
     'ataqueEm',p.state#>'{pvp,ataqueEm}','feridoEm',p.state#>'{pvp,feridoEm}',
     'morteEm',p.state#>'{pvp,morteEm}','causa',p.state#>'{pvp,causa}')) as jogador
   from luanda_vida.players p cross join lateral (select (p.state#>>'{pos,0}')::float8 as x,(p.state#>>'{pos,1}')::float8 as z) c
   where p.id<>uid and p.seen>horario-interval '22 seconds'
    and c.x between px-450 and px+450 and c.z between pz-450 and pz+450
   order by (c.x-px)*(c.x-px)+(c.z-pz)*(c.z-pz) limit 60
  ) q
 ),'[]'::jsonb),'links',coalesce((select jsonb_agg(to_jsonb(k)) from luanda_vida.links k where a=uid or b=uid),'[]'::jsonb),
 'chat',coalesce((select jsonb_agg(v order by id) from (
   select id,jsonb_build_object('name',m.name,'text',m.msg) v from luanda_vida.chat m
   where ts>horario-interval '120 seconds' and abs(x-px)<250 and abs(z-pz)<250 order by id desc limit 8
 ) q),'[]'::jsonb));
end
$$;

create or replace function luanda_vida.combate_online(acao text, alvo uuid, pedido uuid, visual jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=auth.uid();
 agora bigint:=floor(extract(epoch from clock_timestamp())*1000);
 perfil jsonb; rival jsonb; meu jsonb; outro jsonb;
 visto timestamptz; visto_rival timestamptz; vida integer; dano integer; dist2 double precision;
begin
 if uid is null then raise exception 'Sessão necessária.'; end if;
 if acao='golpear' and (alvo is null or alvo=uid or pedido is null) then raise exception 'Escolhe um jogador próximo.'; end if;
 -- Lock participants in the same order when they strike simultaneously.
 perform 1 from luanda_vida.players p
 where p.id=uid or (acao='golpear' and p.id=alvo) order by p.id for update;
 select state,seen into perfil,visto from luanda_vida.players where id=uid;
 if perfil is null then raise exception 'Cria a personagem primeiro.'; end if;
 meu:=coalesce(perfil->'pvp','{}'::jsonb);
 vida:=coalesce((meu->>'vida')::int,100);

 if acao='visual' then
  if jsonb_typeof(visual) is distinct from 'object' or visual-array['roupa','botas','chapeu']<>'{}'::jsonb
   or coalesce(visual->>'roupa','') not in ('original','rua','trabalho','desporto','noite')
   or coalesce(visual->>'botas','') not in ('originais','pretas','areia')
   or coalesce(visual->>'chapeu','') not in ('nenhum','bone','panama')
  then raise exception 'Escolhe uma combinação disponível.'; end if;
  perfil:=perfil||jsonb_build_object('visual',visual);
 elsif acao='reaparecer' then
  if vida<>0 then return jsonb_build_object('pvp',meu,'visual',perfil->'visual','pos',perfil->'pos'); end if;
  if agora<coalesce((meu->>'reapareceEm')::bigint,agora) then raise exception 'Aguarda para reaparecer.'; end if;
  meu:=(meu-array['morteEm','causa','feridoEm','reapareceEm'])||jsonb_build_object('vida',100,'armado',false,'emPe',false);
  perfil:=perfil||jsonb_build_object('pos',coalesce(perfil->'home',perfil->'pos'));
 elsif acao='atropelamento' then
  -- Ambient traffic is simulated on the affected player's client.
  -- This action can only lower that authenticated player's own health.
  if pedido is null or alvo is not null or coalesce(visual->>'dano','') not in ('26','48','100') then
   raise exception 'Impacto inválido.';
  end if;
  if vida>0 and meu->>'ultimoImpacto' is distinct from pedido::text
   and agora-coalesce((meu->>'feridoEm')::bigint,0)>=1350
   and visto>=clock_timestamp()-interval '6 seconds'
   and jsonb_typeof(perfil->'viaturaOnline') is distinct from 'object'
   and perfil#>>'{sic,estado}' is distinct from 'detido'
   and not exists(select 1 from luanda_vida.embarques e join luanda_vida.corridas c on c.id=e.corrida
    where e.passageiro=uid and e.saiu is null and c.fim is null and c.atualizada>clock_timestamp()-interval '20 seconds')
  then
   dano:=(visual->>'dano')::int;
   vida:=greatest(0,vida-dano);
   meu:=meu||jsonb_build_object('vida',vida,'feridoEm',agora,'causa','atropelamento','ultimoImpacto',pedido);
   if vida=0 then
    meu:=meu||jsonb_build_object('armado',false,'emPe',false,'morteEm',agora,'reapareceEm',agora+8000);
   end if;
  end if;
 elsif acao in ('empunhar','guardar','golpear') then
  if vida<=0 then raise exception 'A personagem foi derrotada.'; end if;
  if perfil#>>'{sic,estado}'='detido' then raise exception 'O combate está indisponível durante a detenção.'; end if;
  if acao='guardar' then
   if agora-greatest(coalesce((meu->>'ataqueEm')::bigint,0),coalesce((meu->>'feridoEm')::bigint,0))<5000
   then raise exception 'Aguarda cinco segundos após o último golpe para guardar a arma.'; end if;
   meu:=meu||jsonb_build_object('armado',false);
  else
   if (meu->>'emPe') is distinct from 'true' or visto<clock_timestamp()-interval '6 seconds'
   then raise exception 'Só podes usar a arma quando estás a pé.'; end if;
   if acao='empunhar' then
    meu:=meu||jsonb_build_object('armado',true);
   elsif (meu->>'ultimoPedido') is distinct from pedido::text then
    if agora-coalesce((meu->>'feridoEm')::bigint,0)<1000
    then raise exception 'Aguarda até te levantares.'; end if;
    if (meu->>'armado') is distinct from 'true' then raise exception 'Empunha a arma primeiro.'; end if;
    if agora-coalesce((meu->>'ataqueEm')::bigint,0)<650 then raise exception 'Aguarda a próxima oportunidade para golpear.'; end if;
    select state,seen into rival,visto_rival from luanda_vida.players where id=alvo;
    outro:=rival->'pvp';
    if rival is null or visto_rival<clock_timestamp()-interval '6 seconds'
     or outro->>'armado' is distinct from 'true' or outro->>'emPe' is distinct from 'true'
     or rival#>>'{sic,estado}'='detido' or coalesce((outro->>'vida')::int,100)<=0
    then raise exception 'Este jogador não está disponível para combate.'; end if;
    if agora-coalesce((outro->>'feridoEm')::bigint,0)<1050
    then raise exception 'O outro jogador ainda está a levantar-se.'; end if;
    dist2:=((perfil#>>'{pos,0}')::float8-(rival#>>'{pos,0}')::float8)^2 +
           ((perfil#>>'{pos,1}')::float8-(rival#>>'{pos,1}')::float8)^2;
    if not coalesce(dist2<=2.6^2,false) then raise exception 'O jogador está fora de alcance.'; end if;
    vida:=greatest(0,coalesce((outro->>'vida')::int,100)-25);
    outro:=outro||jsonb_build_object('vida',vida,'feridoEm',agora,'causa','golpe');
    if vida=0 then outro:=outro||jsonb_build_object('armado',false,'emPe',false,'morteEm',agora,'reapareceEm',agora+8000); end if;
    update luanda_vida.players set state=rival||jsonb_build_object('pvp',outro) where id=alvo;
    meu:=meu||jsonb_build_object('ataqueEm',agora,'ultimoPedido',pedido);
   end if;
  end if;
 else
  raise exception 'Ação indisponível.';
 end if;

 update luanda_vida.players set state=perfil||jsonb_build_object('pvp',meu) where id=uid;
 return jsonb_build_object('pvp',meu,'visual',perfil->'visual','pos',perfil->'pos');
end
$$;
