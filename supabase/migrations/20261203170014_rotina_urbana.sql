create function luanda_vida.rotina(acao text, opcao text, px double precision, pz double precision)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
 uid uuid := auth.uid();
 estado jsonb;
 r jsonb;
 saldo integer;
 agora bigint := floor(extract(epoch from now()));
 tx double precision;
 tz double precision;
 turno text;
 nivel integer := 0;
 duracao integer;
 pagamento integer;
 custo integer := 0;
 energia integer := 0;
 saciedade integer := 0;
 lotes integer;
 quiosque bigint;
begin
 if uid is null then raise exception 'Sessão necessária.'; end if;
 if px is null or pz is null or not (px between -14000 and 30000 and pz between -10000 and 30000) then
  raise exception 'Posição inválida.';
 end if;
 select p.state into estado from luanda_vida.players p where p.id = uid for update;
 if estado is null then raise exception 'Cria a personagem.'; end if;
 r := '{"saciedade":85,"energia":90,"estudo":0,"poupanca":0,"turnos":0,"cursoAte":0,"quiosqueEm":0,"meta":false,"turno":null}'::jsonb
  || coalesce(estado->'rotina','{}'::jsonb);
 saldo := (estado->>'balance')::integer;

 case acao
 when 'comer' then tx := 158; tz := 3009; custo := 12;
 when 'descansar' then tx := (estado#>>'{home,0}')::float8; tz := (estado#>>'{home,1}')::float8;
 when 'estudar','concluir' then tx := -107; tz := 786;
 when 'depositar','levantar' then tx := -1016; tz := 731;
 when 'abrir','vendas' then tx := 3035; tz := 4158;
 when 'objetivo' then null;
 when 'trabalhar','receber' then
  turno := case when acao = 'trabalhar' then opcao else r#>>'{turno,id}' end;
  case turno
  when 'mercado' then tx := 10; tz := 1485; duracao := 35; pagamento := 56;
  when 'logistica' then tx := 3035; tz := 4158; duracao := 50; pagamento := 105; nivel := 1;
  else raise exception 'Turno indisponível.';
  end case;
 else raise exception 'Atividade indisponível.';
 end case;
 if tx is not null and (px-tx)*(px-tx)+(pz-tz)*(pz-tz)>85*85 then
  raise exception 'Chega ao local para realizar esta atividade.';
 end if;

 case acao
 when 'comer' then
  r := r || jsonb_build_object('saciedade',least(100,(r->>'saciedade')::integer+55));
 when 'descansar' then
  r := r || '{"energia":100}'::jsonb;
 when 'estudar' then
  if (r->>'estudo')::integer > 0 or (r->>'cursoAte')::bigint > 0 then
   raise exception 'Já tens uma formação iniciada ou concluída.';
  end if;
  custo := 38; energia := 12; saciedade := 9;
  r := r || jsonb_build_object('cursoAte',agora+45);
 when 'concluir' then
  if (r->>'cursoAte')::bigint not between 1 and agora then raise exception 'A formação ainda não terminou.'; end if;
  r := r || '{"cursoAte":0,"estudo":1}'::jsonb;
 when 'trabalhar' then
  if r->'turno' <> 'null'::jsonb or (r->>'estudo')::integer < nivel then raise exception 'Turno indisponível.'; end if;
  energia := 15; saciedade := 18;
  r := r || jsonb_build_object('turno',jsonb_build_object('id',turno,'ate',agora+duracao));
 when 'receber' then
  if (r#>>'{turno,ate}')::bigint > agora then raise exception 'O turno ainda não terminou.'; end if;
  saldo := saldo + pagamento;
  r := r || jsonb_build_object('turno',null,'turnos',(r->>'turnos')::integer+1);
 when 'depositar' then
  custo := 25;
  r := r || jsonb_build_object('poupanca',(r->>'poupanca')::integer+25);
 when 'levantar' then
  if (r->>'poupanca')::integer < 25 then raise exception 'Poupança insuficiente.'; end if;
  saldo := saldo + 25;
  r := r || jsonb_build_object('poupanca',(r->>'poupanca')::integer-25);
 when 'abrir' then
  if (r->>'quiosqueEm')::bigint > 0 then raise exception 'Já tens um quiosque.'; end if;
  custo := 220;
  r := r || jsonb_build_object('quiosqueEm',agora);
 when 'vendas' then
  quiosque := (r->>'quiosqueEm')::bigint;
  lotes := least(12,(agora-quiosque)/900);
  if quiosque = 0 or lotes < 1 then raise exception 'As vendas ainda não estão prontas.'; end if;
  saldo := saldo + lotes*14;
  r := r || jsonb_build_object('quiosqueEm',agora-(agora-quiosque)%900);
 when 'objetivo' then
  if (r->>'meta')::boolean or (r->>'turnos')::integer < 2 or (r->>'estudo')::integer < 1 then
   raise exception 'Conclui dois turnos e uma formação primeiro.';
  end if;
  saldo := saldo + 45;
  r := r || '{"meta":true}'::jsonb;
 end case;
 if saldo < custo then raise exception 'Saldo insuficiente.'; end if;
 if (r->>'energia')::integer < energia or (r->>'saciedade')::integer < saciedade then
  raise exception 'Come e descansa antes da próxima atividade.';
 end if;
 r := r || jsonb_build_object('energia',(r->>'energia')::integer-energia,'saciedade',(r->>'saciedade')::integer-saciedade);
 estado := estado || jsonb_build_object('balance',saldo-custo,'rotina',r);
 update luanda_vida.players set state = estado where id = uid;
 return estado;
end
$$;

create function public.luanda_rotina(acao text, opcao text, px double precision, pz double precision)
returns jsonb language sql security invoker set search_path = '' as $$
 select luanda_vida.rotina(acao,opcao,px,pz)
$$;

revoke all on function luanda_vida.rotina(text,text,double precision,double precision),
 public.luanda_rotina(text,text,double precision,double precision) from public, anon;
grant execute on function luanda_vida.rotina(text,text,double precision,double precision),
 public.luanda_rotina(text,text,double precision,double precision) to authenticated;
