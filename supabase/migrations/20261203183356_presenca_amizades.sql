create table luanda_vida.mensagens_amigos (
 id bigint generated always as identity primary key,
 a uuid not null,
 b uuid not null,
 remetente uuid not null,
 texto text not null check (char_length(texto) between 1 and 400),
 quando timestamptz not null default now(),
 check (remetente in (a,b)),
 foreign key (a,b) references luanda_vida.links(a,b) on delete cascade
);
create index mensagens_amigos_conversa on luanda_vida.mensagens_amigos(a,b,id desc);
alter table luanda_vida.mensagens_amigos enable row level security;
revoke all on luanda_vida.mensagens_amigos from public, anon, authenticated;

create function luanda_vida.presenca(px double precision,pz double precision,rumo double precision)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid:=auth.uid(); horario timestamptz:=now(); perfil jsonb;
begin
 if uid is null then raise exception 'Sessão necessária.'; end if;
 if not coalesce(px between -14000 and 30000 and pz between -10000 and 30000 and rumo between -7 and 7,false) then
  raise exception 'Posição inválida.';
 end if;
 update luanda_vida.players p
 set state=p.state||jsonb_build_object('pos',jsonb_build_array(px,pz),'rumo',rumo),seen=horario
 where p.id=uid returning p.state into perfil;
 if perfil is null then raise exception 'Cria a personagem'; end if;
 return jsonb_build_object('self',perfil,'peers',coalesce((
  select jsonb_agg(q.jogador) from (
   select jsonb_build_object('id',p.id,'name',p.state->'name','pos',p.state->'pos','rumo',p.state->'rumo',
    'gestureUntil',p.state->'gestureUntil','outfit',p.state->'outfit') as jogador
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

create function luanda_vida.social(acao text,alvo uuid,texto text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid:=auth.uid(); a0 uuid; b0 uuid; rel luanda_vida.links; limite timestamptz:=now()-interval '22 seconds';
begin
 if uid is null or not exists(select 1 from luanda_vida.players where id=uid) then raise exception 'Entra em Vida em Luanda.'; end if;
 if acao='estado' then
  return jsonb_build_object('total',(select count(*) from luanda_vida.players where seen>limite),
   'online',coalesce((select jsonb_agg(q.v) from (
    select jsonb_build_object('id',p.id,'nome',p.state->>'name','pos',p.state->'pos') v
    from luanda_vida.players p where p.id<>uid and p.seen>limite order by p.seen desc limit 100
   ) q),'[]'::jsonb),
   'relacoes',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'nome',p.state->>'name','estado',l.stage,
    'convite',l.offer,'enviado',l.sender=uid,'online',p.seen>limite) order by lower(p.state->>'name'),p.id)
    from luanda_vida.links l join luanda_vida.players p on p.id=case when l.a=uid then l.b else l.a end
    where (l.a=uid or l.b=uid) and (l.stage<>'' or l.offer='amizade')),'[]'::jsonb));
 end if;
 if alvo is null or alvo=uid or not exists(select 1 from luanda_vida.players where id=alvo) then raise exception 'Jogador indisponível.'; end if;
 a0:=least(uid,alvo);b0:=greatest(uid,alvo);
 if acao in ('convidar','aceitar','recusar') then
  if acao='convidar' then insert into luanda_vida.links(a,b) values(a0,b0) on conflict do nothing; end if;
  select l.* into rel from luanda_vida.links l where l.a=a0 and l.b=b0 for update;
  if not found then raise exception 'Convite indisponível.'; end if;
  if acao='convidar' then
   if rel.stage<>'' or rel.offer is not null then raise exception 'Já existe uma relação ou um pedido.'; end if;
   update luanda_vida.links set offer='amizade',sender=uid where a=a0 and b=b0;
  else
   if rel.offer is distinct from 'amizade' or rel.sender is distinct from alvo then raise exception 'Convite indisponível.'; end if;
   update luanda_vida.links set offer=null,sender=null,stage=case when acao='aceitar' then 'amigos' else stage end where a=a0 and b=b0;
  end if;
  return jsonb_build_object('ok',true);
 end if;
 select l.* into rel from luanda_vida.links l where l.a=a0 and l.b=b0;
 if not found or rel.stage not in ('amigos','namorados','casados') then raise exception 'A conversa está disponível entre amigos.'; end if;
 if acao='enviar' then
  texto:=btrim(texto);
  if coalesce(char_length(texto),0) not between 1 and 400 then raise exception 'Escreve uma mensagem até 400 caracteres.'; end if;
  perform 1 from luanda_vida.links where a=a0 and b=b0 for update;
  if exists(select 1 from luanda_vida.mensagens_amigos m where m.a=a0 and m.b=b0 and m.remetente=uid and m.quando>now()-interval '750 milliseconds') then
   raise exception 'Aguarda um instante antes de enviar outra mensagem.';
  end if;
  insert into luanda_vida.mensagens_amigos(a,b,remetente,texto) values(a0,b0,uid,texto);
 elsif acao<>'mensagens' then
  raise exception 'Ação indisponível.';
 end if;
 return coalesce((select jsonb_agg(m.msg order by m.id) from (
  select id,jsonb_build_object('id',id,'minha',remetente=uid,'texto',m.texto,'quando',quando) msg
  from luanda_vida.mensagens_amigos m where m.a=a0 and m.b=b0 order by id desc limit 50
 ) m),'[]'::jsonb);
end
$$;

create function public.luanda_presenca(px double precision,pz double precision,rumo double precision)
returns jsonb language sql security invoker set search_path='' as $$select luanda_vida.presenca(px,pz,rumo)$$;
create function public.luanda_social(acao text,alvo uuid default null,texto text default null)
returns jsonb language sql security invoker set search_path='' as $$select luanda_vida.social(acao,alvo,texto)$$;
revoke all on function luanda_vida.presenca(double precision,double precision,double precision),public.luanda_presenca(double precision,double precision,double precision),
 luanda_vida.social(text,uuid,text),public.luanda_social(text,uuid,text) from public,anon;
grant execute on function luanda_vida.presenca(double precision,double precision,double precision),public.luanda_presenca(double precision,double precision,double precision),
 luanda_vida.social(text,uuid,text),public.luanda_social(text,uuid,text) to authenticated;
