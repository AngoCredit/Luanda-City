create function luanda_vida.biscate(acao text, opcao text, px double precision, pz double precision)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
 uid uuid := auth.uid();
 estado jsonb;
 dados jsonb;
 ativo jsonb;
 feitos jsonb;
 contrato text;
 dia text := to_char(statement_timestamp() at time zone 'Africa/Luanda','YYYY-MM-DD');
 agora bigint := floor(extract(epoch from statement_timestamp()));
 desde bigint;
 x_inicio double precision;
 z_inicio double precision;
 x_fim double precision;
 z_fim double precision;
 premio integer;
 minimo integer;
 saldo integer;
begin
 if uid is null then raise exception 'Sessão necessária.'; end if;
 if px is null or pz is null or not (px between -14000 and 30000 and pz between -10000 and 30000) then
  raise exception 'Posição inválida.';
 end if;
 select p.state into estado from luanda_vida.players p where p.id = uid for update;
 if estado is null then raise exception 'Cria a personagem.'; end if;
 dados := coalesce(estado->'biscates','{}'::jsonb);
 ativo := coalesce(dados->'ativo','null'::jsonb);
 saldo := (estado->>'balance')::integer;
 feitos := case when dados->>'dia' = dia then coalesce(dados->'feitos','{}'::jsonb) else '{}'::jsonb end;

 if acao = 'cancelar' then
  ativo := 'null'::jsonb;
 else
  contrato := case when acao = 'aceitar' then opcao else ativo->>'id' end;
  case contrato
  when 'baixa' then x_inicio:=527; z_inicio:=772; x_fim:=320; z_fim:=267; premio:=24; minimo:=20;
  when 'maianga' then x_inicio:=10; z_inicio:=1485; x_fim:=158; z_fim:=3009; premio:=42; minimo:=36;
  when 'campo' then x_inicio:=3035; z_inicio:=4158; x_fim:=4337; z_fim:=3054; premio:=48; minimo:=42;
  else raise exception 'Biscate indisponível.';
  end case;
  desde := (ativo->>'desde')::bigint;
  case acao
  when 'aceitar' then
   if ativo <> 'null'::jsonb then raise exception 'Conclui ou cancela o biscate atual.'; end if;
   if feitos ? contrato then raise exception 'Já concluíste este biscate hoje.'; end if;
   ativo := jsonb_build_object('id',contrato,'desde',null);
  when 'recolher' then
   if desde is not null then raise exception 'Já recolheste a encomenda.'; end if;
   if (px-x_inicio)*(px-x_inicio)+(pz-z_inicio)*(pz-z_inicio)>90*90 then
    raise exception 'Aproxima-te do local indicado no GPS.';
   end if;
   ativo := ativo || jsonb_build_object('desde',agora);
  when 'entregar' then
   if desde is null then raise exception 'Recolhe primeiro a encomenda.'; end if;
   if (px-x_fim)*(px-x_fim)+(pz-z_fim)*(pz-z_fim)>90*90 then
    raise exception 'Aproxima-te do local indicado no GPS.';
   end if;
   if agora-desde<minimo then raise exception 'Aguarda o tempo mínimo do percurso.'; end if;
   feitos := feitos || jsonb_build_object(contrato,true);
   ativo := 'null'::jsonb;
   saldo := saldo+premio;
  else raise exception 'Ação indisponível.';
  end case;
 end if;

 estado := estado || jsonb_build_object('balance',saldo,
  'biscates',jsonb_build_object('dia',dia,'feitos',feitos,'ativo',ativo));
 update luanda_vida.players set state = estado where id = uid;
 return estado;
end
$$;

create function public.luanda_biscate(acao text, opcao text, px double precision, pz double precision)
returns jsonb language sql security invoker set search_path = '' as $$
 select luanda_vida.biscate(acao,opcao,px,pz)
$$;

revoke all on function luanda_vida.biscate(text,text,double precision,double precision),
 public.luanda_biscate(text,text,double precision,double precision) from public, anon;
grant execute on function luanda_vida.biscate(text,text,double precision,double precision),
 public.luanda_biscate(text,text,double precision,double precision) to authenticated;
