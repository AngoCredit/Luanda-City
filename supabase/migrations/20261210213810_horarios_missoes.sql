create function luanda_vida.missao_no_horario(horario jsonb,instante timestamptz)
returns boolean language sql stable set search_path='' as $$
 select case
  when horario is null then true
  when coalesce(horario->>'inicio','') !~ '^(0[0-9]|1[0-9]|2[0-3]):[0-5][0-9]$'
    or coalesce(horario->>'fim','') !~ '^(0[0-9]|1[0-9]|2[0-3]):[0-5][0-9]$'
    or horario->>'inicio'=horario->>'fim' then false
  when horario->>'inicio'<horario->>'fim' then
    h >= horario->>'inicio' and h < horario->>'fim'
  else h >= horario->>'inicio' or h < horario->>'fim'
 end
 from to_char(instante at time zone 'Africa/Luanda','HH24:MI') h
$$;
revoke all on function luanda_vida.missao_no_horario(jsonb,timestamptz) from public,anon,authenticated;

create or replace function luanda_vida.missao(acao text,opcao text,px double precision,pz double precision)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); s jsonb; dados jsonb; ativo jsonb; feitos jsonb; definicao jsonb; ponto jsonb; ident text;
 dia text:=to_char(statement_timestamp() at time zone 'Africa/Luanda','YYYY-MM-DD');
 agora bigint:=floor(extract(epoch from statement_timestamp())); desde bigint; saldo integer; x0 float8; z0 float8;
begin
 if uid is null then raise exception 'Sessão necessária.'; end if;
 if not coalesce(px between -14000 and 30000 and pz between -10000 and 30000,false) then raise exception 'Posição inválida.'; end if;
 select p.state into s from luanda_vida.players p where p.id=uid for update;
 if s is null then raise exception 'Cria a personagem.'; end if;
 dados:=coalesce(s->'missoes','{}'::jsonb);ativo:=coalesce(dados->'ativo','null'::jsonb);
 feitos:=case when dados->>'dia'=dia then coalesce(dados->'feitos','{}'::jsonb) else '{}'::jsonb end;
 saldo:=(s->>'balance')::integer;
 if acao='cancelar' then
  ativo:='null'::jsonb;
 else
  ident:=case when acao='aceitar' then opcao else ativo->>'id' end;
  select item into definicao from public.luanda_config c
  cross join lateral jsonb_array_elements(coalesce(c.mundo->'missoes','[]'::jsonb)) item
  where c.id=1 and item->>'id'=ident and item->>'ativo'='true';
  if definicao is null then raise exception 'A missão está indisponível.'; end if;
  if acao in ('aceitar','recolher') and not luanda_vida.missao_no_horario(definicao->'horario',statement_timestamp()) then
   raise exception 'Início disponível das % às % (hora de Luanda).', definicao#>>'{horario,inicio}',definicao#>>'{horario,fim}';
  end if;
  desde:=(ativo->>'desde')::bigint;
  if acao='aceitar' then
   if ativo<>'null'::jsonb or feitos ? ident then raise exception 'A missão já está atribuída ou concluída hoje.'; end if;
   ativo:=jsonb_build_object('id',ident,'desde',null);
  elsif acao in ('recolher','entregar') then
   ponto:=definicao->(case when acao='recolher' then 'inicio' else 'fim' end);
   x0:=(ponto->>'x')::float8;z0:=(ponto->>'z')::float8;
   if (px-x0)*(px-x0)+(pz-z0)*(pz-z0)>10000 then raise exception 'Aproxima-te do local marcado.'; end if;
   if acao='recolher' then
    if desde is not null then raise exception 'A recolha já foi feita.'; end if;
    ativo:=ativo||jsonb_build_object('desde',agora);
   else
    if desde is null then raise exception 'Passa primeiro pelo local de recolha.'; end if;
    if agora-desde<(definicao->>'tempo')::int then raise exception 'Aguarda o tempo mínimo do percurso.'; end if;
    saldo:=saldo+(definicao->>'ganho')::int;feitos:=feitos||jsonb_build_object(ident,true);ativo:='null'::jsonb;
   end if;
  else
   raise exception 'Ação indisponível.';
  end if;
 end if;
 s:=s||jsonb_build_object('balance',saldo,'missoes',jsonb_build_object('dia',dia,'feitos',feitos,'ativo',ativo));
 update luanda_vida.players set state=s where id=uid;
 return s;
end $$;

update public.luanda_config c
set mundo=jsonb_set(c.mundo,'{missoes}',(
 select jsonb_agg(case when h.id is null or m.item ? 'horario' then m.item
  else m.item||jsonb_build_object('horario',jsonb_build_object('inicio',h.inicio,'fim',h.fim)) end order by m.ordem)
 from jsonb_array_elements(c.mundo->'missoes') with ordinality as m(item,ordem)
 left join (values ('baixa-cultural','08:00','17:00'),('viana-mercado','06:00','12:00')) as h(id,inicio,fim)
 on h.id=m.item->>'id'
)), revisao=revisao+1
where c.id=1 and exists (
 select 1 from jsonb_array_elements(c.mundo->'missoes') m
 where m->>'id' in ('baixa-cultural','viana-mercado') and not (m ? 'horario')
);
