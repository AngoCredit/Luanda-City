create function luanda_vida.presenca_urbana(px double precision,pz double precision,rumo double precision,em_pe boolean,viatura jsonb,altitude double precision)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid:=auth.uid(); horario timestamptz:=now(); perfil jsonb;
begin
 if not coalesce(altitude between 0 and 140,false) then raise exception 'Altitude inválida.'; end if;
 if altitude>0 then em_pe:=false;viatura:=null; end if;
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
  'viaturaOnline',viatura,
  'altitude',case when p.state#>>'{sic,estado}'='detido' or p.state#>>'{pvp,vida}'='0' then 0 else altitude end,
  'posAtualizadaEm',floor(extract(epoch from horario)*1000),
  'pvp',coalesce(p.state->'pvp','{}'::jsonb)||jsonb_build_object('emPe',coalesce(em_pe,false))),seen=horario
 where p.id=uid returning p.state into perfil;
 if perfil is null then raise exception 'Cria a personagem'; end if;
 return jsonb_build_object('self',perfil,'peers',coalesce((
  select jsonb_agg(q.jogador) from (
   select jsonb_build_object('id',p.id,'name',p.state->'name','pos',p.state->'pos','rumo',p.state->'rumo',
    'altitude',coalesce(p.state->'altitude','0'::jsonb),'viatura',p.state->'viaturaOnline','gestureUntil',p.state->'gestureUntil','outfit',p.state->'outfit','visual',p.state->'visual',
    'pvp',jsonb_build_object('vida',coalesce(p.state#>'{pvp,vida}','100'::jsonb),
     'armado',coalesce(p.state#>>'{pvp,armado}'='true' and p.state#>>'{pvp,emPe}'='true' and p.state#>>'{sic,estado}' is distinct from 'detido',false),
     'ataqueEm',p.state#>'{pvp,ataqueEm}','feridoEm',p.state#>'{pvp,feridoEm}')) as jogador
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

create or replace function luanda_vida.presenca_veicular(px double precision,pz double precision,rumo double precision,em_pe boolean,viatura jsonb)
returns jsonb language sql security definer set search_path='' as $$
 select luanda_vida.presenca_urbana(px,pz,rumo,em_pe,viatura,0)
$$;

create function public.luanda_presenca_urbana(px double precision,pz double precision,rumo double precision,em_pe boolean,viatura jsonb,altitude double precision)
returns jsonb language sql security invoker set search_path='' as $$
 select luanda_vida.presenca_urbana(px,pz,rumo,em_pe,viatura,altitude)
$$;

create function luanda_vida.porta_residencia(imovel text,acao text,preco_esperado integer)
returns jsonb language plpgsql security definer set search_path='' as $$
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
$$;

create function public.luanda_porta_residencia(imovel text,acao text,preco_esperado integer)
returns jsonb language sql security invoker set search_path='' as $$
 select luanda_vida.porta_residencia(imovel,acao,preco_esperado)
$$;

create table luanda_vida.golpes_npc(
 jogador uuid not null references luanda_vida.players(id) on delete cascade,
 npc text not null,
 pedido uuid not null,
 golpes integer not null check (golpes between 1 and 3),
 instante bigint not null,
 primary key(jogador,npc)
);
alter table luanda_vida.golpes_npc enable row level security;
revoke all on luanda_vida.golpes_npc from public,anon,authenticated;

create function luanda_vida.golpe_npc(npc text,pedido uuid,golpe integer,nx double precision,nz double precision)
returns boolean language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=auth.uid();
 perfil jsonb; visto timestamptz; anterior luanda_vida.golpes_npc;
 agora bigint:=floor(extract(epoch from clock_timestamp())*1000);
begin
 if uid is null then raise exception 'Sessão necessária.'; end if;
 if pedido is null or npc is null or npc !~ '^(marginal:[0-9]{1,3}|regiao:[0-9]{1,10})$'
  or not coalesce(golpe between 1 and 3,false) then raise exception 'Golpe inválido.'; end if;
 select p.state,p.seen into perfil,visto from luanda_vida.players p where p.id=uid for update;
 if perfil is null then raise exception 'Cria a personagem primeiro.'; end if;
 select g.* into anterior from luanda_vida.golpes_npc g
 where g.jogador=uid and g.npc=golpe_npc.npc and g.instante>agora-120000;
 if anterior.pedido=pedido and anterior.golpes>=golpe then return true; end if;
 if visto<clock_timestamp()-interval '6 seconds' or perfil#>>'{pvp,emPe}' is distinct from 'true'
   or perfil#>>'{sic,estado}'='detido' or perfil#>>'{pvp,vida}'='0'
   or not coalesce(nx between -14000 and 30000 and nz between -10000 and 30000
    and ((perfil#>>'{pos,0}')::float8-nx)^2+((perfil#>>'{pos,1}')::float8-nz)^2<=4^2,false)
 then raise exception 'O cidadão está fora de alcance.'; end if;
 if golpe<>1 and not coalesce(anterior.pedido=pedido and anterior.golpes=golpe-1,false)
 then raise exception 'Golpe anterior por confirmar.'; end if;
 if coalesce((perfil->>'ultimoGolpeNpcEm')::bigint,0)>agora-350 then raise exception 'Aguarda o próximo golpe.'; end if;
 delete from luanda_vida.golpes_npc g where g.jogador=uid and g.instante<=agora-120000;
 insert into luanda_vida.golpes_npc as g(jogador,npc,pedido,golpes,instante)
 values(uid,npc,pedido,golpe,agora) on conflict on constraint golpes_npc_pkey do update
 set pedido=excluded.pedido,golpes=excluded.golpes,instante=excluded.instante;
 update luanda_vida.players set state=perfil||jsonb_build_object('ultimoGolpeNpcEm',agora) where id=uid;
 return true;
end
$$;

create function public.luanda_golpe_npc(npc text,pedido uuid,golpe integer,nx double precision,nz double precision)
returns boolean language sql security invoker set search_path='' as $$
 select luanda_vida.golpe_npc(npc,pedido,golpe,nx,nz)
$$;

create function luanda_vida.recolher_npc(npc text,pedido uuid,nx double precision,nz double precision)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=auth.uid();
 perfil jsonb; visto timestamptz; saldo integer; valor integer; ultimo jsonb;
 agora bigint:=floor(extract(epoch from clock_timestamp())*1000);
 historico jsonb;
begin
 if uid is null then raise exception 'Sessão necessária.'; end if;
 if pedido is null or npc is null or npc !~ '^(marginal:[0-9]{1,3}|regiao:[0-9]{1,10})$'
 then raise exception 'Recolha inválida.'; end if;
 select p.state,p.seen into perfil,visto from luanda_vida.players p where p.id=uid for update;
 if perfil is null then raise exception 'Cria a personagem primeiro.'; end if;
 saldo:=coalesce((perfil->>'balance')::integer,0);
 historico:=coalesce(perfil->'saquesNpc','{}'::jsonb);
 ultimo:=historico->npc;
 if ultimo->>'pedido'=pedido::text then
  return jsonb_build_object('valor',(ultimo->>'valor')::integer,'balance',saldo);
 end if;
 if visto<clock_timestamp()-interval '6 seconds' or perfil#>>'{pvp,emPe}' is distinct from 'true'
   or perfil#>>'{sic,estado}'='detido' or perfil#>>'{pvp,vida}'='0'
   or not coalesce(nx between -14000 and 30000 and nz between -10000 and 30000
    and ((perfil#>>'{pos,0}')::float8-nx)^2+((perfil#>>'{pos,1}')::float8-nz)^2<=2.5^2,false)
 then raise exception 'Aproxima-te do cidadão a pé.'; end if;
 if not exists(select 1 from luanda_vida.golpes_npc g where g.jogador=uid and g.npc=recolher_npc.npc
   and g.pedido=recolher_npc.pedido and g.golpes=3 and g.instante>agora-120000)
 then raise exception 'O combate com este cidadão ainda não foi confirmado.'; end if;
 if coalesce((ultimo->>'quando')::bigint,0)>agora-600000 then raise exception 'Já recolheste este dinheiro.'; end if;
 if coalesce((perfil->>'ultimoSaqueEm')::bigint,0)>agora-10000 then raise exception 'Aguarda antes de outra recolha.'; end if;
 select coalesce(jsonb_object_agg(k,v),'{}'::jsonb) into historico
 from jsonb_each(historico) as entradas(k,v) where (v->>'quando')::bigint>agora-600000;
 valor:=(array[0,350,500,1000,1500,2000,3000,3500,4500])[1+floor(random()*9)::int];
 perfil:=perfil||jsonb_build_object('balance',saldo+valor,'ultimoSaqueEm',agora,
  'saquesNpc',historico||jsonb_build_object(npc,jsonb_build_object('pedido',pedido,'valor',valor,'quando',agora)));
 update luanda_vida.players set state=perfil where id=uid;
 return jsonb_build_object('valor',valor,'balance',saldo+valor);
end
$$;

create function public.luanda_recolher_npc(npc text,pedido uuid,nx double precision,nz double precision)
returns jsonb language sql security invoker set search_path='' as $$
 select luanda_vida.recolher_npc(npc,pedido,nx,nz)
$$;

revoke all on function luanda_vida.presenca_urbana(double precision,double precision,double precision,boolean,jsonb,double precision),
 public.luanda_presenca_urbana(double precision,double precision,double precision,boolean,jsonb,double precision),
 luanda_vida.porta_residencia(text,text,integer),public.luanda_porta_residencia(text,text,integer),
 luanda_vida.recolher_npc(text,uuid,double precision,double precision),public.luanda_recolher_npc(text,uuid,double precision,double precision)
 ,luanda_vida.golpe_npc(text,uuid,integer,double precision,double precision),
 public.luanda_golpe_npc(text,uuid,integer,double precision,double precision) from public,anon;
grant execute on function luanda_vida.presenca_urbana(double precision,double precision,double precision,boolean,jsonb,double precision),
 public.luanda_presenca_urbana(double precision,double precision,double precision,boolean,jsonb,double precision),
 luanda_vida.porta_residencia(text,text,integer),public.luanda_porta_residencia(text,text,integer),
 luanda_vida.recolher_npc(text,uuid,double precision,double precision),public.luanda_recolher_npc(text,uuid,double precision,double precision)
 ,luanda_vida.golpe_npc(text,uuid,integer,double precision,double precision),
 public.luanda_golpe_npc(text,uuid,integer,double precision,double precision) to authenticated;
