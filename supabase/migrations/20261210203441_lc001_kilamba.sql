insert into luanda_missoes.missions
 (id,nome,descricao,narrativa,categoria,bairro,dica,dificuldade,prazo_seg,espera_seg,premio_kz,xp,reputacao)
 values ('LC-001','O Homem de Calças Vermelhas',
  'Procura um homem de calças vermelhas e camisa verde na Centralidade do Kilamba. Aproxima-te e faz a denúncia virtual.',
  'Uma testemunha viu o homem a caminhar entre os quarteirões. Confirma a camisa e as calças antes de comunicar.',
  'investigação','Centralidade do Kilamba','{"name":"Área de investigação no Kilamba","x":3892,"z":21265}',
  2,1800,60,150000,300,3);

insert into luanda_missoes.objectives(mission_id,etapa,evento,alvo,descricao)
 values ('LC-001',1,'denuncia_confirmada','suspeito','Identifica e denuncia o homem de calças vermelhas e camisa verde.');

create table luanda_missoes.kilamba (
 run_id uuid primary key references luanda_missoes.runs(id) on delete cascade,
 x double precision not null default 3892 check (x between 3886 and 3913),
 z double precision not null default 21265 check (z between 21220 and 21310),
 inicio timestamptz not null,
 actualizado timestamptz not null,
 fase double precision not null default random()*64,
 suspeito integer not null default floor(random()*3) check (suspeito between 0 and 2),
 erros integer not null default 0,
 retomar timestamptz not null default '-infinity'
);
alter table luanda_missoes.kilamba enable row level security;
revoke all on luanda_missoes.kilamba from public, anon, authenticated;

create function luanda_missoes.peoes_kilamba(partida luanda_missoes.kilamba,agora timestamptz)
returns table (id integer,x double precision,z double precision,angle double precision,roupa text)
language sql stable set search_path='' as $$
 select i,case when i=1 then 3906::float8 else 3892::float8 end,
  21230 + deslocamento + 8*i,case when f<31 then 0::float8 else pi() end,
  case when i=partida.suspeito then 'verde-vermelho' when (i+1)%3=partida.suspeito then 'cinza-vermelho' else 'verde-escuro' end
 from generate_series(0,2) i
 cross join lateral (select mod((extract(epoch from agora-partida.inicio)*1.18+partida.fase+i*13)::numeric,62)::float8 f) t
 cross join lateral (select 31-abs(f-31) deslocamento) d;
$$;

create function luanda_missoes.investigacao_kilamba(acao text,px double precision,pz double precision,peao integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid := auth.uid();
 agora timestamptz := statement_timestamp();
 perfil jsonb;
 partida luanda_missoes.runs;
 busca luanda_missoes.kilamba;
 alvo record;
 distancia_max double precision;
 mensagem text;
 resultado text;
 pedestres jsonb;
begin
 if uid is null then raise exception 'Sessão necessária.'; end if;
 select p.state into perfil from luanda_vida.players p where p.id=uid for update;
 if not found then return null; end if;
 select r.* into partida from luanda_missoes.runs r
 where r.jogador=uid and r.mission_id='LC-001' and r.termina_em is null for update;
 if not found then return null; end if;
 if agora>=partida.expira_em then
  perform luanda_missoes.registar_evento(partida.id,gen_random_uuid(),'falhar','expirou');
  return jsonb_build_object('estado','expirada');
 end if;
 select k.* into busca from luanda_missoes.kilamba k where k.run_id=partida.id for update;
 if acao='iniciar' then
  if not coalesce((perfil#>>'{pos,0}')::float8 between 3860 and 3930
   and (perfil#>>'{pos,1}')::float8 between 21227 and 21303
   and (perfil#>>'{pvp,emPe}')::boolean and (perfil->>'altitude')::float8=0,false)
  then raise exception 'Vai a pé até à área indicada no GPS.'; end if;
  if busca.run_id is null then
   insert into luanda_missoes.kilamba(run_id,inicio,actualizado)
   values(partida.id,agora,agora) returning * into busca;
   perform luanda_missoes.registar_evento(partida.id,gen_random_uuid(),'iniciar','kilamba');
  else
   update luanda_missoes.kilamba set actualizado=agora where run_id=partida.id returning * into busca;
  end if;
 elsif acao='consultar' then
  if busca.run_id is null then return jsonb_build_object('estado','aceite'); end if;
 elsif acao='andar' then
  if busca.run_id is null then return jsonb_build_object('estado','aceite'); end if;
  distancia_max := 7.5*least(1.5,greatest(0,extract(epoch from agora-busca.actualizado)))+.25;
  if agora-busca.actualizado>=interval '180 milliseconds'
   and coalesce(px between 3886 and 3913 and pz between 21220 and 21310,false)
   and (px-busca.x)^2+(pz-busca.z)^2<=distancia_max^2 then
   update luanda_missoes.kilamba set x=px,z=pz,actualizado=agora
   where run_id=partida.id returning * into busca;
  end if;
 elsif acao='denunciar' then
  if busca.run_id is null then return jsonb_build_object('estado','aceite'); end if;
  if agora<busca.retomar then raise exception 'Aguarda antes de voltar a denunciar.'; end if;
  select * into alvo from luanda_missoes.peoes_kilamba(busca,agora) p where p.id=peao;
  if not found or (alvo.x-busca.x)^2+(alvo.z-busca.z)^2>25
   or agora-busca.actualizado>interval '3 seconds' then raise exception 'Aproxima-te do peão antes de denunciar.'; end if;
  if peao=busca.suspeito then
   resultado:=luanda_missoes.registar_evento(partida.id,gen_random_uuid(),'denuncia_confirmada','suspeito');
   return jsonb_build_object('estado',resultado,'mensagem','Identificação confirmada. Recebeste 150.000 Kz e 300 XP.');
  end if;
  update luanda_missoes.kilamba set erros=erros+1,retomar=agora+interval '12 seconds'
  where run_id=partida.id returning * into busca;
  if busca.erros>=3 then
   resultado:=luanda_missoes.registar_evento(partida.id,gen_random_uuid(),'falhar','denuncias_erradas');
   return jsonb_build_object('estado',resultado,'mensagem','A investigação foi encerrada após três denúncias incorrectas.');
  end if;
  mensagem:='Pessoa errada. Confirma a camisa e as calças antes de tentar novamente.';
 else raise exception 'Ação indisponível.';
 end if;
 select jsonb_agg(to_jsonb(p) order by p.id) into pedestres from luanda_missoes.peoes_kilamba(busca,agora) p;
 return jsonb_build_object('estado','activa','pos',jsonb_build_array(busca.x,busca.z),'peoes',pedestres,
  'mensagem',mensagem,'espera',greatest(0,extract(epoch from busca.retomar-agora)));
end
$$;

create function public.luanda_kilamba(acao text,px double precision default null,pz double precision default null,peao integer default null)
returns jsonb language sql security invoker set search_path='' as $$
 select luanda_missoes.investigacao_kilamba(acao,px,pz,peao);
$$;

revoke all on function luanda_missoes.peoes_kilamba(luanda_missoes.kilamba,timestamptz),
 luanda_missoes.investigacao_kilamba(text,double precision,double precision,integer),
 public.luanda_kilamba(text,double precision,double precision,integer) from public,anon,authenticated;
grant execute on function luanda_missoes.investigacao_kilamba(text,double precision,double precision,integer),
 public.luanda_kilamba(text,double precision,double precision,integer) to authenticated;
