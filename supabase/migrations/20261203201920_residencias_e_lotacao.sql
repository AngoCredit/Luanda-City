create table luanda_vida.catalogo_residencias (
 id text primary key check (id~'^[a-z0-9-]{3,48}$'),
 nome text not null check (char_length(nome) between 2 and 80),
 municipio text not null check (char_length(municipio) between 2 and 80),
 x double precision not null check (x between -14000 and 30000),
 z double precision not null check (z between -10000 and 30000),
 angulo double precision not null check (angulo between -3.2 and 3.2),
 preco integer not null check (preco between 1 and 100000000),
 ativa boolean not null default true
);
alter table luanda_vida.catalogo_residencias enable row level security;
revoke all on luanda_vida.catalogo_residencias from public,anon,authenticated;

insert into luanda_vida.catalogo_residencias(id,nome,municipio,x,z,angulo,preco)
select id,nome,municipio,x,z,angulo,preco
from jsonb_to_recordset($catalogo$[{"id":"belas-residencia","nome":"Residência · Belas","municipio":"Belas","x":-9209.03,"z":19012.71,"angulo":1.12715,"preco":155000},{"id":"bom-jesus-residencia","nome":"Residência · Bom Jesus","municipio":"Bom Jesus","x":28616.59,"z":24834.99,"angulo":3.1008,"preco":79000},{"id":"cabiri-residencia","nome":"Residência · Cabiri","municipio":"Cabiri","x":29598.68,"z":18813.46,"angulo":2.5801,"preco":79000},{"id":"cacuaco-residencia","nome":"Residência · Cacuaco","municipio":"Cacuaco","x":15379.24,"z":-3500.95,"angulo":-2.70326,"preco":79000},{"id":"calumbo-residencia","nome":"Residência · Calumbo","municipio":"Calumbo","x":21390.71,"z":22295.0,"angulo":3.11303,"preco":79000},{"id":"camama-residencia","nome":"Residência · Camama","municipio":"Camama","x":3743.81,"z":14687.0,"angulo":3.12308,"preco":79000},{"id":"cazenga-residencia","nome":"Residência · Cazenga","municipio":"Cazenga","x":7057.95,"z":3017.0,"angulo":-1.47113,"preco":62000},{"id":"hoji-ya-henda-residencia","nome":"Residência · Hoji ya Henda","municipio":"Hoji ya Henda","x":5199.0,"z":702.28,"angulo":1.59883,"preco":79000},{"id":"ingombota-residencia","nome":"Residência · Ingombota","municipio":"Ingombota","x":269.37,"z":1438.44,"angulo":-2.57486,"preco":215000},{"id":"kilamba-residencia","nome":"Residência · Kilamba","municipio":"Kilamba","x":3909.0,"z":21164.0,"angulo":-1.5708,"preco":170000},{"id":"kilamba-kiaxi-residencia","nome":"Residência · Kilamba Kiaxi","municipio":"Kilamba Kiaxi","x":3863.68,"z":5822.36,"angulo":-0.27095,"preco":79000},{"id":"maianga-residencia","nome":"Residência · Maianga","municipio":"Maianga","x":32.33,"z":2078.54,"angulo":1.8278,"preco":145000},{"id":"mulenvos-residencia","nome":"Residência · Mulenvos","municipio":"Mulenvos","x":17689.0,"z":11521.0,"angulo":0.9273,"preco":79000},{"id":"mussulo-residencia","nome":"Residência · Mussulo","municipio":"Mussulo","x":-11809.04,"z":9290.18,"angulo":-2.37134,"preco":255000},{"id":"rangel-residencia","nome":"Residência · Rangel","municipio":"Rangel","x":2265.02,"z":2093.02,"angulo":2.50081,"preco":79000},{"id":"samba-residencia","nome":"Residência · Samba","municipio":"Samba","x":-4809.43,"z":8040.7,"angulo":2.89661,"preco":98000},{"id":"sambizanga-residencia","nome":"Residência · Sambizanga","municipio":"Sambizanga","x":4524.38,"z":-445.27,"angulo":1.84746,"preco":69000},{"id":"sequele-residencia","nome":"Residência · Sequele","municipio":"Sequele","x":21322.99,"z":-5054.46,"angulo":-1.52485,"preco":86000},{"id":"talatona-residencia","nome":"Residência · Talatona","municipio":"Talatona","x":-4401.62,"z":12511.59,"angulo":-0.34487,"preco":235000},{"id":"viana-residencia","nome":"Residência · Viana","municipio":"Viana","x":15477.61,"z":10812.62,"angulo":2.58957,"preco":74000}]$catalogo$::jsonb)
as j(id text,nome text,municipio text,x double precision,z double precision,angulo double precision,preco integer);

create function luanda_vida.loja_residencias(acao text, imovel text, preco_esperado integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); perfil jsonb; casa luanda_vida.catalogo_residencias; saldo integer; propriedades jsonb;
begin
 if uid is null then raise exception 'Sessão necessária.'; end if;
 if acao='estado' then
  return jsonb_build_object('catalogo',coalesce((select jsonb_agg(to_jsonb(c) order by c.municipio,c.preco,c.id)
   from luanda_vida.catalogo_residencias c where c.ativa),'[]'::jsonb));
 end if;
 if acao is distinct from 'comprar' then raise exception 'Ação indisponível.'; end if;
 select p.state into perfil from luanda_vida.players p where p.id=uid for update;
 if perfil is null then raise exception 'Cria a personagem primeiro.'; end if;
 propriedades:=coalesce(perfil->'residencias','{}'::jsonb);
 if propriedades ? imovel then return perfil; end if;
 select c.* into casa from luanda_vida.catalogo_residencias c where c.id=imovel and c.ativa for share;
 if not found then raise exception 'Residência indisponível.'; end if;
 saldo:=coalesce((perfil->>'balance')::integer,0);
 if preco_esperado is not null and preco_esperado<>casa.preco then raise exception 'O preço mudou. Reabre o catálogo antes de comprar.'; end if;
 if saldo<casa.preco then raise exception 'Saldo insuficiente.'; end if;
 propriedades:=propriedades||jsonb_build_object(imovel,to_jsonb(casa)-'ativa');
 perfil:=perfil||jsonb_build_object('residencias',propriedades,'balance',saldo-casa.preco);
 update luanda_vida.players set state=perfil where id=uid;
 return perfil;
end
$$;

create function luanda_vida.admin_residencias(dados jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();
begin
 if uid is null or not exists(select 1 from luanda_gestao.administradores where utilizador=uid) then
  raise exception 'Conta sem acesso administrativo.' using errcode='42501';
 end if;
 if dados is not null then
  if jsonb_typeof(dados) is distinct from 'object' or coalesce(dados->>'preco','') !~ '^[0-9]{1,9}$'
   or jsonb_typeof(dados->'ativa') is distinct from 'boolean'
  then raise exception 'Configuração inválida.'; end if;
  update luanda_vida.catalogo_residencias
  set preco=(dados->>'preco')::integer,ativa=(dados->>'ativa')::boolean where id=dados->>'id';
  if not found then raise exception 'Residência indisponível.'; end if;
 end if;
 return coalesce((select jsonb_agg(to_jsonb(c) order by c.municipio,c.id) from luanda_vida.catalogo_residencias c),'[]'::jsonb);
end
$$;

create function luanda_vida.guardar_saida(px double precision,pz double precision,rumo double precision,quando bigint)
returns boolean language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); agora timestamptz:=clock_timestamp(); instante bigint:=floor(extract(epoch from agora)*1000); perfil jsonb;
begin
 if uid is null then raise exception 'Sessão necessária.'; end if;
 if not coalesce(px between -14000 and 30000 and pz between -10000 and 30000 and rumo between -7 and 7
  and quando between instante-60000 and instante+15000,false) then return false; end if;
 perform pg_advisory_xact_lock(527013,1402);
 select state into perfil from luanda_vida.players where id=uid for update;
 if perfil is null or coalesce((perfil->>'posAtualizadaEm')::bigint,0)>quando+450 then return false; end if;
 update luanda_vida.players set state=perfil||jsonb_build_object('pos',jsonb_build_array(px,pz),'rumo',rumo,
  'posAtualizadaEm',instante,'viaturaOnline',null,'pvp',coalesce(perfil->'pvp','{}'::jsonb)||'{"emPe":false}'::jsonb) where id=uid;
 update luanda_vida.embarques set saiu=agora where passageiro=uid and saiu is null;
 update luanda_vida.corridas set fim=agora where motorista=uid and fim is null;
 return true;
end
$$;

create function public.luanda_residencias(acao text default 'estado', imovel text default null, preco_esperado integer default null)
returns jsonb language sql security invoker set search_path='' as $$select luanda_vida.loja_residencias(acao,imovel,preco_esperado)$$;
create function public.luanda_admin_residencias(dados jsonb default null)
returns jsonb language sql security invoker set search_path='' as $$select luanda_vida.admin_residencias(dados)$$;
create function public.luanda_guardar_saida(px double precision,pz double precision,rumo double precision,quando bigint)
returns boolean language sql security invoker set search_path='' as $$select luanda_vida.guardar_saida(px,pz,rumo,quando)$$;
revoke all on function luanda_vida.loja_residencias(text,text,integer),public.luanda_residencias(text,text,integer),
 luanda_vida.admin_residencias(jsonb),public.luanda_admin_residencias(jsonb),
 luanda_vida.guardar_saida(double precision,double precision,double precision,bigint),
 public.luanda_guardar_saida(double precision,double precision,double precision,bigint) from public,anon;
grant execute on function luanda_vida.loja_residencias(text,text,integer),public.luanda_residencias(text,text,integer),
 luanda_vida.admin_residencias(jsonb),public.luanda_admin_residencias(jsonb),
 luanda_vida.guardar_saida(double precision,double precision,double precision,bigint),
 public.luanda_guardar_saida(double precision,double precision,double precision,bigint) to authenticated;

create or replace function luanda_vida.corrida_jogo(acao text, alvo uuid, veiculo text, px double precision, pz double precision, angulo double precision, modo text, origem text)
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
   if (select count(*) from luanda_vida.embarques ep where ep.corrida=c.id and ep.saiu is null)
      >=(case when c.tipo='autocarro' then 11 else 5 end) then raise exception 'A viatura está lotada.'; end if;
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
    'x',r.x,'z',r.z,'rumo',r.rumo,'lotacao',case when r.tipo='autocarro' then 12 else 6 end,
    'ocupantes',jsonb_build_array(p.state->>'name')||coalesce((
     select jsonb_agg(j.state->>'name' order by ep.entrou,ep.id)
     from luanda_vida.embarques ep join luanda_vida.players j on j.id=ep.passageiro
     where ep.corrida=r.id and ep.saiu is null
    ),'[]'::jsonb),
    'passageiros',coalesce((select jsonb_agg(ep.passageiro) from luanda_vida.embarques ep where ep.corrida=r.id and ep.saiu is null),'[]'::jsonb)) dados
   from luanda_vida.corridas r join luanda_vida.players p on p.id=r.motorista
   where r.fim is null and r.atualizada>limite
   order by r.atualizada desc limit 100
  ) q),'[]'::jsonb)
 );
end
$$;


create function luanda_vida.presenca_veicular(px double precision,pz double precision,rumo double precision,em_pe boolean,viatura jsonb)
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



create function public.luanda_presenca_veicular(px double precision,pz double precision,rumo double precision,em_pe boolean,viatura jsonb default null)
returns jsonb language sql security invoker set search_path='' as $$
 select luanda_vida.presenca_veicular(px,pz,rumo,em_pe,viatura)
$$;
revoke all on function luanda_vida.presenca_veicular(double precision,double precision,double precision,boolean,jsonb),
 public.luanda_presenca_veicular(double precision,double precision,double precision,boolean,jsonb) from public,anon;
grant execute on function luanda_vida.presenca_veicular(double precision,double precision,double precision,boolean,jsonb),
 public.luanda_presenca_veicular(double precision,double precision,double precision,boolean,jsonb) to authenticated;

create or replace function luanda_vida.combate_online(acao text, alvo uuid, pedido uuid, visual jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=auth.uid();
 agora bigint:=floor(extract(epoch from clock_timestamp())*1000);
 perfil jsonb; rival jsonb; meu jsonb; outro jsonb;
 visto timestamptz; visto_rival timestamptz; vida integer; dist2 double precision;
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
  meu:=meu||jsonb_build_object('vida',100,'armado',false,'reapareceEm',null,'emPe',false);
  perfil:=perfil||jsonb_build_object('pos',coalesce(perfil->'home',perfil->'pos'));
 elsif acao in ('empunhar','guardar','golpear') then
  if vida<=0 then raise exception 'A personagem foi derrotada.'; end if;
  if perfil#>>'{sic,estado}'='detido' then raise exception 'O combate está indisponível durante a detenção.'; end if;
  if acao='guardar' then
   if agora-greatest(coalesce((meu->>'ataqueEm')::bigint,0),coalesce((meu->>'feridoEm')::bigint,0))<5000
   then raise exception 'Aguarda cinco segundos após o último golpe para guardar a faca.'; end if;
   meu:=meu||jsonb_build_object('armado',false);
  else
   if (meu->>'emPe') is distinct from 'true' or visto<clock_timestamp()-interval '6 seconds'
   then raise exception 'Só podes usar a faca quando estás a pé.'; end if;
   if acao='empunhar' then
    meu:=meu||jsonb_build_object('armado',true);
   elsif (meu->>'ultimoPedido') is distinct from pedido::text then
    if agora-coalesce((meu->>'feridoEm')::bigint,0)<1000
    then raise exception 'Aguarda até te levantares.'; end if;
    if (meu->>'armado') is distinct from 'true' then raise exception 'Empunha a faca primeiro.'; end if;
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
    outro:=outro||jsonb_build_object('vida',vida,'feridoEm',agora);
    if vida=0 then outro:=outro||jsonb_build_object('armado',false,'reapareceEm',agora+8000); end if;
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


create or replace function luanda_vida.presenca_jogo(px double precision,pz double precision,rumo double precision,em_pe boolean)
returns jsonb language sql security definer set search_path='' as $$
 select luanda_vida.presenca_veicular(px,pz,rumo,em_pe,null)
$$;
