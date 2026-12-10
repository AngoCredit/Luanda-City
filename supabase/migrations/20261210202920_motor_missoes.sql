-- Authoritative campaign data stays outside the Data API schema.
create schema luanda_missoes;
revoke all on schema luanda_missoes from public, anon, authenticated;

create table luanda_missoes.missions (
 id text primary key check (id ~ '^[A-Z0-9-]{3,48}$'),
 nome text not null,
 descricao text not null,
 narrativa text not null,
 categoria text not null,
 bairro text not null,
 dica jsonb not null default '{}' check (jsonb_typeof(dica)='object'),
 dificuldade smallint not null default 1 check (dificuldade between 1 and 5),
 nivel_minimo smallint not null default 1 check (nivel_minimo between 1 and 6),
 publicada boolean not null default false,
 abre_em timestamptz not null default '-infinity',
 fecha_em timestamptz not null default 'infinity',
 prazo_seg integer check (prazo_seg > 0),
 repetivel boolean not null default false,
 espera_seg integer not null default 0 check (espera_seg >= 0),
 premio_kz integer not null default 0 check (premio_kz >= 0),
 xp integer not null default 0 check (xp >= 0),
 reputacao integer not null default 0 check (reputacao >= 0),
 desbloqueio text,
 check (abre_em < fecha_em)
);

create table luanda_missoes.dependencies (
 mission_id text references luanda_missoes.missions(id),
 requer text references luanda_missoes.missions(id),
 primary key (mission_id,requer),
 check (mission_id <> requer)
);
create index dependencies_requer on luanda_missoes.dependencies(requer);

create table luanda_missoes.objectives (
 mission_id text references luanda_missoes.missions(id),
 etapa smallint check (etapa > 0),
 evento text check (evento not in ('iniciar','falhar')),
 alvo text,
 descricao text not null,
 secundario boolean not null default false,
 primary key (mission_id,etapa,evento,alvo)
);

create table luanda_missoes.progression (
 jogador uuid primary key references luanda_vida.players(id) on delete cascade,
 xp bigint not null default 0 check (xp >= 0),
 reputacao bigint not null default 0 check (reputacao >= 0)
);

create table luanda_missoes.runs (
 id uuid primary key default gen_random_uuid(),
 jogador uuid not null references luanda_vida.players(id) on delete cascade,
 mission_id text not null references luanda_missoes.missions(id),
 estado text not null default 'aceite' check (estado in ('aceite','activa','concluida','falhada','abandonada','expirada')),
 etapa smallint not null check (etapa > 0),
 aceite_em timestamptz not null default statement_timestamp(),
 expira_em timestamptz not null,
 termina_em timestamptz,
 objetivos jsonb not null,
 premio_kz integer not null,
 xp integer not null,
 reputacao integer not null,
 desbloqueio text,
 check ((termina_em is null) = (estado in ('aceite','activa')))
);
create unique index runs_em_curso on luanda_missoes.runs(jogador) where termina_em is null;
create index runs_historico on luanda_missoes.runs(jogador,mission_id,termina_em desc);
create index runs_mission_id on luanda_missoes.runs(mission_id);
create index runs_historico_recente on luanda_missoes.runs(jogador,termina_em desc) where termina_em is not null;

create table luanda_missoes.events (
 run_id uuid references luanda_missoes.runs(id) on delete cascade,
 id uuid,
 tipo text not null,
 alvo text not null,
 etapa smallint not null,
 secundario boolean not null default false,
 recebido_em timestamptz not null default statement_timestamp(),
 primary key (run_id,id)
);
create unique index events_secundarios on luanda_missoes.events(run_id,etapa,tipo,alvo) where secundario;

create table luanda_missoes.rewards (
 run_id uuid primary key references luanda_missoes.runs(id) on delete cascade,
 kwanza integer not null,
 xp integer not null,
 reputacao integer not null,
 pago_em timestamptz not null default statement_timestamp()
);

create table luanda_missoes.unlocks (
 jogador uuid references luanda_vida.players(id) on delete cascade,
 bem text,
 primary key (jogador,bem)
);

alter table luanda_missoes.missions enable row level security;
alter table luanda_missoes.dependencies enable row level security;
alter table luanda_missoes.objectives enable row level security;
alter table luanda_missoes.progression enable row level security;
alter table luanda_missoes.runs enable row level security;
alter table luanda_missoes.events enable row level security;
alter table luanda_missoes.rewards enable row level security;
alter table luanda_missoes.unlocks enable row level security;
revoke all on all tables in schema luanda_missoes from public, anon, authenticated;

create function luanda_missoes.nivel(xp bigint,reputacao bigint)
returns integer language sql immutable strict set search_path='' as $$
 select case
   when xp >= 25000 and reputacao >= 100 then 6
   when xp >= 10000 and reputacao >= 50 then 5
   when xp >= 4000 and reputacao >= 25 then 4
   when xp >= 1500 and reputacao >= 10 then 3
   when xp >= 300 and reputacao >= 1 then 2
   else 1 end
$$;

-- Only the simulation service can submit events. The HTTP player API has no progress endpoint.
create function luanda_missoes.registar_evento(execucao uuid,evento_id uuid,tipo text,alvo_id text)
returns text language plpgsql security definer set search_path='' as $$
declare
 partida luanda_missoes.runs;
 proxima smallint;
 opcional boolean := false;
 agora timestamptz := statement_timestamp();
begin
 select r.* into partida from luanda_missoes.runs r where r.id=execucao;
 if not found then return null; end if;
 -- Serialize wallet and mission writes in the same order as player actions.
 perform 1 from luanda_vida.players where id=partida.jogador for update;
 select r.* into partida from luanda_missoes.runs r where r.id=execucao for update;
 if not found then return null; end if;
 if partida.termina_em is not null then return partida.estado; end if;
 if evento_id is null or tipo is null or alvo_id is null then raise exception 'Evento incompleto.'; end if;
 if agora >= partida.expira_em then
  update luanda_missoes.runs set estado='expirada',termina_em=agora where id=execucao;
  return 'expirada';
 end if;
 if tipo = 'iniciar' and partida.estado <> 'aceite' then return partida.estado; end if;
 if tipo <> 'iniciar' and partida.estado <> 'activa' then return partida.estado; end if;
 if tipo not in ('iniciar','falhar') then
  select o.secundario into opcional
  from jsonb_to_recordset(partida.objetivos) o(etapa smallint,evento text,alvo text,secundario boolean)
  where o.etapa=partida.etapa and o.evento=tipo and o.alvo=alvo_id;
  if not found then return partida.estado; end if;
 end if;
 insert into luanda_missoes.events(run_id,id,tipo,alvo,etapa,secundario)
 values(execucao,evento_id,tipo,alvo_id,partida.etapa,opcional)
 on conflict do nothing;
 if not found or opcional then return partida.estado; end if;

 if tipo='iniciar' then
  update luanda_missoes.runs set estado='activa' where id=execucao;
  return 'activa';
 elsif tipo='falhar' then
  update luanda_missoes.runs set estado='falhada',termina_em=agora where id=execucao;
  return 'falhada';
 end if;

 select min(o.etapa) into proxima from jsonb_to_recordset(partida.objetivos) o(etapa smallint,secundario boolean)
 where o.etapa>partida.etapa and not o.secundario;
 if proxima is not null then
  update luanda_missoes.runs set etapa=proxima where id=execucao;
  return 'activa';
 end if;

 insert into luanda_missoes.rewards(run_id,kwanza,xp,reputacao)
 values(execucao,partida.premio_kz,partida.xp,partida.reputacao);
 update luanda_vida.players
 set state=jsonb_set(state,'{balance}',to_jsonb((state->>'balance')::bigint+partida.premio_kz))
 where id=partida.jogador;
 insert into luanda_missoes.progression(jogador,xp,reputacao)
 values(partida.jogador,partida.xp,partida.reputacao)
 on conflict(jogador) do update set xp=progression.xp+excluded.xp,reputacao=progression.reputacao+excluded.reputacao;
 if partida.desbloqueio is not null then
  insert into luanda_missoes.unlocks(jogador,bem) values(partida.jogador,partida.desbloqueio)
  on conflict do nothing;
 end if;
 update luanda_missoes.runs set estado='concluida',termina_em=agora where id=execucao;
 return 'concluida';
end
$$;

create function luanda_missoes.diario(acao text,missao text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 jogador_id uuid := auth.uid();
 agora timestamptz := statement_timestamp();
 campanha luanda_missoes.missions;
 progresso luanda_missoes.progression;
 posicao smallint;
 objetivos jsonb;
 ativas jsonb;
 historico jsonb;
 catalogo jsonb;
 bens jsonb;
 nivel_atual integer;
begin
 if jogador_id is null then raise exception 'Sessão necessária.'; end if;
 perform 1 from luanda_vida.players where id=jogador_id for update;
 if not found then raise exception 'Cria a personagem.'; end if;
 select * into progresso from luanda_missoes.progression where jogador=jogador_id;
 nivel_atual := luanda_missoes.nivel(coalesce(progresso.xp,0),coalesce(progresso.reputacao,0));
 update luanda_missoes.runs set estado='expirada',termina_em=agora
 where jogador=jogador_id and termina_em is null and expira_em<=agora;
 case acao
 when 'aceitar' then
  if exists(select 1 from luanda_missoes.runs where jogador=jogador_id and termina_em is null) then
   raise exception 'Conclui ou abandona a campanha em curso.';
  end if;
  select * into campanha from luanda_missoes.missions
  where id=missao and publicada and abre_em<=agora and fecha_em>agora for share;
  if not found or campanha.nivel_minimo>nivel_atual or exists (
   select 1 from luanda_missoes.dependencies d where d.mission_id=missao
   and not exists(select 1 from luanda_missoes.runs r
    where r.jogador=jogador_id and r.mission_id=d.requer and r.estado='concluida')
  ) or exists (
   select 1 from luanda_missoes.runs r where r.jogador=jogador_id and r.mission_id=missao
   and (r.estado='concluida' and not campanha.repetivel
    or r.termina_em+make_interval(secs=>campanha.espera_seg)>agora)
  ) then raise exception 'Campanha indisponível.'; end if;
  select min(o.etapa) filter (where not o.secundario),jsonb_agg(to_jsonb(o)-'mission_id' order by o.etapa,o.evento,o.alvo)
  into posicao,objetivos from luanda_missoes.objectives o where o.mission_id=missao;
  if posicao is null then raise exception 'Campanha sem objectivos.'; end if;
  insert into luanda_missoes.runs(jogador,mission_id,etapa,expira_em,objetivos,premio_kz,xp,reputacao,desbloqueio)
  values(jogador_id,missao,posicao,least(campanha.fecha_em,coalesce(agora+make_interval(secs=>campanha.prazo_seg),'infinity')),
   objetivos,campanha.premio_kz,campanha.xp,campanha.reputacao,campanha.desbloqueio);
 when 'abandonar' then
  update luanda_missoes.runs set estado='abandonada',termina_em=agora
  where jogador=jogador_id and mission_id=missao and termina_em is null;
 when 'consultar' then null;
 else raise exception 'Ação indisponível.';
 end case;
 select jsonb_build_object('id',r.mission_id,'estado',r.estado,'etapa',r.etapa,
  'expiraEm',case when isfinite(r.expira_em) then r.expira_em end,'objectivos',(
   select jsonb_agg(distinct o.descricao) from jsonb_to_recordset(r.objetivos) o(etapa smallint,descricao text,secundario boolean)
   where o.etapa=r.etapa and not o.secundario),'secundarios',(
   select jsonb_agg(jsonb_build_object('descricao',o.descricao,'feito',e.id is not null) order by o.descricao)
   from jsonb_to_recordset(r.objetivos) o(etapa smallint,evento text,alvo text,descricao text,secundario boolean)
   left join luanda_missoes.events e on e.run_id=r.id and e.etapa=o.etapa and e.tipo=o.evento and e.alvo=o.alvo and e.secundario
   where o.etapa=r.etapa and o.secundario))
 into ativas from luanda_missoes.runs r where r.jogador=jogador_id and r.termina_em is null;
 select jsonb_agg(to_jsonb(h) order by h."terminaEm" desc) into historico from (
  select r.mission_id as id,r.estado,r.termina_em as "terminaEm",p.kwanza,p.xp,p.reputacao
  from luanda_missoes.runs r left join luanda_missoes.rewards p on p.run_id=r.id
  where r.jogador=jogador_id and r.termina_em is not null order by r.termina_em desc limit 25
 ) h;
 select jsonb_agg(to_jsonb(m) order by m.id) into catalogo from (
  select id,nome,descricao,narrativa,categoria,bairro,dica,nivel_minimo,dificuldade,premio_kz,xp,reputacao,desbloqueio
  from luanda_missoes.missions where publicada and abre_em<=agora and fecha_em>agora
 ) m;
 select jsonb_agg(bem order by bem) into bens from luanda_missoes.unlocks where jogador=jogador_id;
 return jsonb_build_object('activa',ativas,'catalogo',coalesce(catalogo,'[]'),'historico',coalesce(historico,'[]'),
  'xp',coalesce(progresso.xp,0),'reputacao',coalesce(progresso.reputacao,0),'nivel',nivel_atual,'bens',coalesce(bens,'[]'));
end
$$;

create function public.luanda_campanha(acao text,missao text default null)
returns jsonb language sql security invoker set search_path='' as $$
 select luanda_missoes.diario(acao,missao);
$$;

revoke all on all functions in schema luanda_missoes from public, anon, authenticated;
revoke all on function public.luanda_campanha(text,text) from public, anon;
grant usage on schema luanda_missoes to authenticated, service_role;
grant execute on function luanda_missoes.diario(text,text),public.luanda_campanha(text,text) to authenticated;
grant select on luanda_missoes.runs to service_role;
grant execute on function luanda_missoes.registar_evento(uuid,uuid,text,text) to service_role;
