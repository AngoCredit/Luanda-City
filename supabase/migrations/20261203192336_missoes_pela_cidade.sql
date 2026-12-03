do $seed$
declare
 lista jsonb;
 novas jsonb;
begin
 select coalesce(mundo->'missoes','[]'::jsonb) into lista
 from public.luanda_config where id=1 for update;
 if lista is null or jsonb_typeof(lista)<>'array' then return; end if;

 select jsonb_agg(missao order by posicao) into novas from (
  select dados.missao,dados.posicao
  from jsonb_array_elements($rotas$[{"id":"ilha-costa","nome":"Percurso pela Ilha de Luanda","tipo":"visita","inicio":{"name":"Coral da Ilha","x":1111,"z":-3201},"fim":{"name":"Piri Piri da Ilha","x":2727,"z":-4518},"ganho":280,"tempo":45,"ativo":true},{"id":"cacuaco-apoio","nome":"Entrega de material em Cacuaco","tipo":"entrega","inicio":{"name":"Administração Municipal de Cacuaco","x":15356,"z":-3533},"fim":{"name":"Hospital de Cacuaco","x":17910,"z":-917},"ganho":480,"tempo":85,"ativo":true},{"id":"maianga-livros","nome":"Material escolar na Maianga","tipo":"entrega","inicio":{"name":"Maxi - Maianga","x":10,"z":1485},"fim":{"name":"Escola de Ensino Geral Nº 2002 Maianga","x":-181,"z":1614},"ganho":170,"tempo":10,"ativo":true},{"id":"benfica-formacao","nome":"Entrega para o pavilhão do Benfica","tipo":"entrega","inicio":{"name":"Administração Comunal do Benfica","x":-8525,"z":16464},"fim":{"name":"Pavilhão de Formação de Artes e Oficios do Benfica","x":-7633,"z":14357},"ganho":390,"tempo":55,"ativo":true},{"id":"camama-escola","nome":"Material para as aulas no Camama","tipo":"entrega","inicio":{"name":"Hamburgaria Camama","x":3584,"z":13960},"fim":{"name":"Colégio Pitruca - Camama","x":2316,"z":14831},"ganho":270,"tempo":30,"ativo":true},{"id":"kilamba-kiaxi-educacao","nome":"Percurso de formação no Kilamba Kiaxi","tipo":"visita","inicio":{"name":"Instituto Médio de Economia do Kilamba Kiaxi","x":3325,"z":4082},"fim":{"name":"Escola do Secundária do 1º Ciclo do Kilamba Kiaxi 625 (Ana Paula)","x":5135,"z":8074},"ganho":420,"tempo":75,"ativo":true},{"id":"rangel-formacao","nome":"Materiais para o centro de formação do Rangel","tipo":"entrega","inicio":{"name":"Centro de Saúde do Rangel","x":4197,"z":2533},"fim":{"name":"Centro Integrado de Formação Tecnológica (CINFOTEC) - Rangel","x":4461,"z":1259},"ganho":260,"tempo":35,"ativo":true},{"id":"coqueiros-fortaleza","nome":"Dos Coqueiros ao Museu de História Militar","tipo":"visita","inicio":{"name":"Estádio Municipal dos Coqueiros","x":-476,"z":652},"fim":{"name":"Museu Nacional de História Militar","x":-781,"z":74},"ganho":210,"tempo":18,"ativo":true}]$rotas$::jsonb)
   with ordinality as dados(missao,posicao)
  where not exists (
   select 1 from jsonb_array_elements(lista) existente where existente->>'id'=dados.missao->>'id'
  )
  order by dados.posicao
  limit greatest(0,36-jsonb_array_length(lista))
 ) a;

 if novas is not null then
  update public.luanda_config
  set mundo=jsonb_set(mundo,'{missoes}',lista||novas), revisao=revisao+1
  where id=1;
 end if;
end
$seed$;
