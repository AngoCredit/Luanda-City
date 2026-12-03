create or replace function luanda_gestao.painel(versao integer,mudancas jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare resultado jsonb; m jsonb:=mudancas->'mundo'; k text; v jsonb; r integer; tarefa jsonb; ponto jsonb;
begin
 resultado:=luanda_gestao.painel_base(versao,mudancas-'mundo');
 if m is null then return resultado; end if;
 if jsonb_typeof(m)<>'object' or octet_length(m::text)>524288 then raise exception 'Configuração inválida'; end if;
 for k,v in select * from jsonb_each(m) loop
  if k='folego' then
   if jsonb_typeof(v)<>'number' or (v::text)::numeric not between 5 and 120 then raise exception 'Fôlego inválido'; end if;
  elsif k='banners' then
   if jsonb_typeof(v)<>'object' then raise exception 'Banners inválidos'; end if;
  elsif k='som' then
   if jsonb_typeof(v)<>'object' or jsonb_typeof(v->'ativo') is distinct from 'boolean'
    or v-array['ativo','geral','ambiente','motor','efeitos','radio']<>'{}'::jsonb then raise exception 'Áudio inválido'; end if;
   if exists(select 1 from jsonb_each(v) e where e.key<>'ativo' and (jsonb_typeof(e.value)<>'number' or
    e.value::text !~ '^[0-9]{1,3}$' or (e.value::text)::numeric not between 0 and 100))
    then raise exception 'Os volumes devem estar entre 0 e 100'; end if;
  elsif k='missoes' then
   if jsonb_typeof(v)<>'array' then raise exception 'Missões inválidas'; end if;
   if jsonb_array_length(v)>36 then raise exception 'Limite de 36 missões'; end if;
   for tarefa in select value from jsonb_array_elements(v) loop
    if jsonb_typeof(tarefa)<>'object' or coalesce(tarefa->>'id','') !~ '^[a-z0-9-]{3,48}$'
     or coalesce(char_length(tarefa->>'nome'),0) not between 1 and 90
     or jsonb_typeof(tarefa->'ativo') is distinct from 'boolean'
     or coalesce(tarefa->>'ganho','') !~ '^[0-9]{1,5}$' or coalesce(tarefa->>'tempo','') !~ '^[0-9]{1,3}$'
     then raise exception 'Revê o nome, o prémio e a duração da missão'; end if;
    if (tarefa->>'ganho')::int not between 1 and 50000 or (tarefa->>'tempo')::int not between 5 and 900
     then raise exception 'Prémio ou duração fora dos limites'; end if;
    for ponto in select ponto0 from (values(tarefa->'inicio'),(tarefa->'fim')) as locais(ponto0) loop
     if jsonb_typeof(ponto) is distinct from 'object' or coalesce(char_length(ponto->>'name'),0) not between 1 and 140
      or jsonb_typeof(ponto->'x') is distinct from 'number' or jsonb_typeof(ponto->'z') is distinct from 'number'
      then raise exception 'Escolhe dois locais no mapa'; end if;
     if (ponto->>'x')::numeric not between -14000 and 30000 or (ponto->>'z')::numeric not between -10000 and 30000
      then raise exception 'Local fora do mapa'; end if;
    end loop;
    if (tarefa#>>'{inicio,x}')::numeric=(tarefa#>>'{fim,x}')::numeric and
      (tarefa#>>'{inicio,z}')::numeric=(tarefa#>>'{fim,z}')::numeric then raise exception 'Escolhe dois locais diferentes'; end if;
   end loop;
   if (select count(distinct value->>'id') from jsonb_array_elements(v))<>jsonb_array_length(v)
    then raise exception 'Há missões repetidas'; end if;
  elsif k not in ('publicidade','ondas','aves','peixes','mergulho','postes','avioes','helicoptero','fumo','capotar') or jsonb_typeof(v)<>'boolean'
   then raise exception 'Opção inválida'; end if;
 end loop;
 for k,v in select * from jsonb_each(coalesce(m->'banners','{}')) loop
  if length(k)>40 or jsonb_typeof(v)<>'object' or v-array['ativo','texto','cor','imagem']<>'{}' or jsonb_typeof(v->'ativo') is distinct from 'boolean'
   or length(v->>'texto')>120 or (v->>'cor')!~'^#[0-9a-fA-F]{6}$' or length(v->>'imagem')>1500 or coalesce(v->>'imagem','') !~ '^(https://|$)'
   then raise exception 'Banner inválido'; end if;
 end loop;
 update public.luanda_config set mundo=m where id=1 returning revisao into r;
 update luanda_gestao.historico set depois=jsonb_set(depois,'{mundo}',m) where revisao=r;
 return luanda_gestao.painel_base(null,null);
end $$;

update public.luanda_config set revisao=revisao+1,mundo=jsonb_set(mundo,'{missoes}',
 '[{"id":"baixa-cultural","nome":"Percurso cultural na Baixa","inicio":{"name":"Palácio de Ferro","x":567,"z":410},"fim":{"name":"Museu Nacional de Antropologia","x":-297,"z":566},"ganho":160,"tempo":20,"ativo":true},{"id":"cazenga-desporto","nome":"Material desportivo no Cazenga","inicio":{"name":"Mercado do Bairro Popular","x":3035,"z":4158},"fim":{"name":"Campo dos Flaminguinhos","x":4337,"z":3054},"ganho":220,"tempo":35,"ativo":true},{"id":"viana-mercado","nome":"Entrega para o Mercado de Viana","inicio":{"name":"Jardim de Viana","x":15420,"z":10892},"fim":{"name":"Mercado Municipal de Viana","x":14516,"z":13491},"ganho":300,"tempo":55,"ativo":true},{"id":"samba-costa","nome":"Suprimentos para o embarcadouro","inicio":{"name":"Restaurante Paradyse – Painel","x":-3216,"z":9975},"fim":{"name":"Kapossoca – Embarcadouro do Mussulo","x":-5876,"z":8751},"ganho":340,"tempo":65,"ativo":true},{"id":"talatona-kilamba","nome":"Encomenda entre Talatona e Kilamba","inicio":{"name":"Belas Shopping","x":-4997,"z":12895},"fim":{"name":"Kilambar","x":5146,"z":20512},"ganho":950,"tempo":260,"ativo":true},{"id":"sambizanga-rangel","nome":"Material para São Paulo e Rangel","inicio":{"name":"Campo Mário Santiago","x":3978,"z":-23},"fim":{"name":"Discoteca Kilamba","x":3437,"z":2271},"ganho":260,"tempo":55,"ativo":true}]'::jsonb)
 where id=1 and not (mundo ? 'missoes');

create function luanda_vida.missao(acao text,opcao text,px double precision,pz double precision)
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
create function public.luanda_missao(acao text,opcao text,px double precision,pz double precision)
returns jsonb language sql security invoker set search_path='' as $$select luanda_vida.missao(acao,opcao,px,pz)$$;
revoke all on function luanda_vida.missao(text,text,double precision,double precision),
 public.luanda_missao(text,text,double precision,double precision) from public,anon;
grant execute on function luanda_vida.missao(text,text,double precision,double precision),
 public.luanda_missao(text,text,double precision,double precision) to authenticated;
