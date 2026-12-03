alter table luanda_vida.corridas add column modo text not null default 'taxi' check (modo in ('taxi','passeio'));
alter table luanda_vida.corridas add column origem text;
create unique index corridas_origem_ativa on luanda_vida.corridas(origem) where fim is null and origem is not null;

create function luanda_vida.corrida_jogo(acao text, alvo uuid, veiculo text, px double precision, pz double precision, angulo double precision, modo text, origem text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=auth.uid();
 agora timestamptz:=statement_timestamp();
 limite timestamptz:=agora-interval '18 seconds';
 tarifa constant integer:=300;
 valor integer;
 c luanda_vida.corridas;
 e luanda_vida.embarques;
 perfil jsonb;
 pe_x double precision;
 pe_z double precision;
begin
 if uid is null then raise exception 'Entra com a tua conta para usar as corridas.'; end if;
 select state into perfil from luanda_vida.players where id=uid;
 if perfil is null then raise exception 'Cria a personagem primeiro.'; end if;
 if acao in ('iniciar','posicao') and not coalesce(px between -14000 and 30000 and pz between -10000 and 30000 and angulo between -7 and 7,false)
 then raise exception 'Posição inválida.'; end if;
 -- Keep concurrent boardings, starts and closures consistent across both balances.
 if acao in ('iniciar','embarcar','sair','encerrar') then perform pg_advisory_xact_lock(527013,1402); end if;

 if acao='iniciar' then
  if not coalesce(veiculo in ('taxi','autocarro'),false) or not coalesce(modo in ('taxi','passeio'),false)
   or origem is not null and origem !~ '^(marginal:[0-9]{1,6}|regional:-?[0-9]{1,12})$'
  then raise exception 'Escolhe uma viatura e um modo disponíveis.'; end if;
  if exists(select 1 from luanda_vida.embarques ep join luanda_vida.corridas r on r.id=ep.corrida
   where ep.passageiro=uid and ep.saiu is null and r.fim is null and r.atualizada>limite)
  then raise exception 'Sai da corrida antes de iniciar um serviço.'; end if;
  update luanda_vida.corridas r set fim=agora where r.fim is null and r.atualizada<=limite
   and (r.motorista=uid or r.origem=$8);
  if origem is not null and exists(select 1 from luanda_vida.corridas r where r.origem=$8 and r.fim is null and r.motorista<>uid)
  then raise exception 'Esta viatura já está a transportar jogadores.'; end if;
  insert into luanda_vida.corridas(motorista,tipo,x,z,rumo,atualizada,modo,origem)
  values(uid,veiculo,px,pz,angulo,agora,modo,origem) on conflict(motorista) where fim is null do nothing;
 elsif acao='posicao' then
  update luanda_vida.corridas set x=px,z=pz,rumo=angulo,atualizada=agora
  where motorista=uid and fim is null and atualizada>limite;
 elsif acao='encerrar' then
  update luanda_vida.corridas set fim=agora where motorista=uid and fim is null;
 elsif acao='sair' then
  update luanda_vida.embarques set saiu=agora where passageiro=uid and saiu is null;
 elsif acao='embarcar' then
  select * into c from luanda_vida.corridas where id=alvo and fim is null and atualizada>limite for update;
  if c.id is null or c.motorista=uid then raise exception 'Esta corrida já não está disponível.'; end if;
  if exists(select 1 from luanda_vida.corridas where motorista=uid and fim is null and atualizada>limite)
  then raise exception 'Encerra o teu serviço antes de embarcar.'; end if;
  update luanda_vida.embarques ep set saiu=agora from luanda_vida.corridas r
  where ep.passageiro=uid and ep.saiu is null and ep.corrida=r.id and (r.fim is not null or r.atualizada<=limite);
  select * into e from luanda_vida.embarques where passageiro=uid and saiu is null;
  if e.id is not null and e.corrida<>c.id then raise exception 'Já estás noutra corrida.'; end if;
  if e.id is null then
   perform 1 from luanda_vida.players p where p.id in (uid,c.motorista) order by p.id for update;
   select state into perfil from luanda_vida.players where id=uid;
   pe_x:=(perfil#>>'{pos,0}')::float8;pe_z:=(perfil#>>'{pos,1}')::float8;
   if not coalesce((pe_x-c.x)^2+(pe_z-c.z)^2<=45^2,false) then raise exception 'Aproxima-te da viatura para embarcar.'; end if;
   valor:=case when c.modo='passeio' then 0 else tarifa end;
   if coalesce((perfil->>'balance')::integer,0)<valor then raise exception 'Precisas de 300 AOA para embarcar.'; end if;
   insert into luanda_vida.embarques(corrida,passageiro) values(c.id,uid);
   if valor>0 then
    update luanda_vida.players p set state=jsonb_set(p.state,'{balance}',
     to_jsonb((p.state->>'balance')::integer+case when p.id=uid then -valor else valor end))
    where p.id in (uid,c.motorista);
   end if;
  end if;
 elsif acao is distinct from 'estado' then
  raise exception 'Ação indisponível.';
 end if;

 return jsonb_build_object(
  'tarifa',tarifa,'saldo',(select (state->>'balance')::integer from luanda_vida.players where id=uid),
  'a_conduzir',(select id from luanda_vida.corridas where motorista=uid and fim is null and atualizada>limite),
  'passageiro',(select jsonb_build_object('id',r.id,'motorista',r.motorista,'tipo',r.tipo,'modo',r.modo,'x',r.x,'z',r.z,
   'rumo',r.rumo,'encerrada',r.fim is not null or r.atualizada<=limite)
   from luanda_vida.embarques ep join luanda_vida.corridas r on r.id=ep.corrida where ep.passageiro=uid and ep.saiu is null),
  'corridas',coalesce((select jsonb_agg(q.dados) from (
   select jsonb_build_object('id',r.id,'tipo',r.tipo,'modo',r.modo,'origem',r.origem,'motorista',r.motorista,'nome',p.state->>'name',
    'x',r.x,'z',r.z,'rumo',r.rumo,
    'passageiros',coalesce((select jsonb_agg(ep.passageiro) from luanda_vida.embarques ep where ep.corrida=r.id and ep.saiu is null),'[]'::jsonb)) dados
   from luanda_vida.corridas r join luanda_vida.players p on p.id=r.motorista
   where r.fim is null and r.atualizada>limite
   order by r.atualizada desc limit 100
  ) q),'[]'::jsonb)
 );
end
$$;

create or replace function luanda_vida.corrida(acao text, alvo uuid, veiculo text, px double precision, pz double precision, angulo double precision)
returns jsonb language sql security definer set search_path='' as $$
 select luanda_vida.corrida_jogo(acao,alvo,veiculo,px,pz,angulo,'taxi',null)
$$;

create function public.luanda_corrida_jogo(acao text, alvo uuid default null, veiculo text default null,
 px double precision default null, pz double precision default null, angulo double precision default null,
 modo text default 'taxi', origem text default null)
returns jsonb language sql security invoker set search_path='' as $$
 select luanda_vida.corrida_jogo(acao,alvo,veiculo,px,pz,angulo,modo,origem)
$$;
revoke all on function luanda_vida.corrida_jogo(text,uuid,text,double precision,double precision,double precision,text,text),
 public.luanda_corrida_jogo(text,uuid,text,double precision,double precision,double precision,text,text) from public,anon;
grant execute on function luanda_vida.corrida_jogo(text,uuid,text,double precision,double precision,double precision,text,text),
 public.luanda_corrida_jogo(text,uuid,text,double precision,double precision,double precision,text,text) to authenticated;
