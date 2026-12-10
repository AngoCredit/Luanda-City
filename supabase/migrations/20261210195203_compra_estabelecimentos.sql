begin;

create table luanda_vida.catalogo_estabelecimentos (
 id text primary key,
 nome text not null,
 tipo text not null check (tipo in ('supermercado','cafe','hamburgueria')),
 x integer not null,
 z integer not null,
 preco integer not null check (preco > 0),
 proprietario uuid references luanda_vida.players(id) on delete set null
);
alter table luanda_vida.catalogo_estabelecimentos enable row level security;
revoke all on luanda_vida.catalogo_estabelecimentos from public, anon, authenticated;

create function luanda_vida.loja_estabelecimentos(acao text, estabelecimento text, preco_esperado integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid := auth.uid();
 carteira integer;
 negocio luanda_vida.catalogo_estabelecimentos;
begin
 if uid is null then raise exception 'Sessão necessária.'; end if;
 if acao = 'estado' then
  select coalesce((p.state->>'balance')::integer,0) into carteira
   from luanda_vida.players p where p.id=uid;
  if not found then raise exception 'Cria a personagem primeiro.'; end if;
  return jsonb_build_object('saldo',carteira,'catalogo',coalesce((
   select jsonb_agg(jsonb_build_object('id',c.id,'nome',c.nome,'tipo',c.tipo,
    'x',c.x,'z',c.z,'preco',c.preco,'disponivel',c.proprietario is null,
    'meu',coalesce(c.proprietario=uid,false)) order by c.tipo,c.nome,c.id)
   from luanda_vida.catalogo_estabelecimentos c),'[]'::jsonb));
 end if;
 if acao is distinct from 'comprar' then raise exception 'Ação indisponível.'; end if;

 -- Bloqueia a carteira e o estabelecimento durante o mesmo débito.
 select coalesce((p.state->>'balance')::integer,0) into carteira
  from luanda_vida.players p where p.id=uid for update;
 if not found then raise exception 'Cria a personagem primeiro.'; end if;
 select c.* into negocio from luanda_vida.catalogo_estabelecimentos c
  where c.id=estabelecimento for update;
 if not found then raise exception 'Estabelecimento indisponível.'; end if;
 if negocio.proprietario=uid then return jsonb_build_object('saldo',carteira,'id',negocio.id); end if;
 if negocio.proprietario is not null then raise exception 'Este estabelecimento já tem proprietário.'; end if;
 if preco_esperado is distinct from negocio.preco then raise exception 'O preço mudou. Reabre o catálogo antes de comprar.'; end if;
 if carteira < negocio.preco then raise exception 'Saldo insuficiente.'; end if;

 carteira := carteira-negocio.preco;
 update luanda_vida.players set state=jsonb_set(state,'{balance}',to_jsonb(carteira)) where id=uid;
 update luanda_vida.catalogo_estabelecimentos set proprietario=uid where id=negocio.id;
 return jsonb_build_object('saldo',carteira,'id',negocio.id);
end
$$;

create function public.luanda_estabelecimentos(acao text default 'estado',
 estabelecimento text default null, preco_esperado integer default null)
returns jsonb language sql security invoker set search_path=''
as $$ select luanda_vida.loja_estabelecimentos(acao,estabelecimento,preco_esperado) $$;

revoke all on function luanda_vida.loja_estabelecimentos(text,text,integer),
 public.luanda_estabelecimentos(text,text,integer) from public, anon, authenticated;
grant execute on function luanda_vida.loja_estabelecimentos(text,text,integer),
 public.luanda_estabelecimentos(text,text,integer) to authenticated;

-- Estabelecimentos nomeados do catálogo OpenStreetMap em docs/estabelecimentos.json.
insert into luanda_vida.catalogo_estabelecimentos(id,nome,tipo,x,z,preco) values
 ('n2024632578','Cafe del Mar','cafe',3044,-4876,40000),
 ('n2344637489','Shoprite','supermercado',-8715,17151,120000),
 ('n3152619792','Kibabo','supermercado',5964,4680,120000),
 ('n3633386612','Hamburgaria Ayane','hamburgueria',-3130,11677,65000),
 ('n3694307688','Hamburger do Miramar','hamburgueria',1870,244,65000),
 ('n3741852994','Kero Gika','supermercado',460,3012,120000),
 ('n3761407241','Kero','supermercado',-3840,9386,120000),
 ('n3804078577','Shoprite','supermercado',190,10375,120000),
 ('n4189227409','Pastelaria Mimos','cafe',9313,6629,40000),
 ('n4214650383','Kero - Nova Vida','supermercado',-613,9843,120000),
 ('n4362127689','Pastelaria Patriota','cafe',-3209,16041,40000),
 ('n4362620764','Amarelinha Hamburgers','hamburgueria',2177,2410,65000),
 ('n4370923623','Le Petit Bistrot Café','cafe',-650,10676,40000),
 ('n4635127579','Meu Supermercado','supermercado',-6294,14396,120000),
 ('n4635858767','Burger Ranch','hamburgueria',-4642,15697,65000),
 ('n4734552522','Café Paris','cafe',676,2754,40000),
 ('n4738193600','Casa das Fajitas - Fajita, Hambúrguer, Pissa, Prato do Dia','hamburgueria',-1994,4200,65000),
 ('n4786527049','Reeb Café','cafe',589,745,40000),
 ('n4792601929','Chiowa Hamburgaria','hamburgueria',-4659,7726,65000),
 ('n4855544504','EZA Comércio e Industria - Pastelaria e Hamburgaria','hamburgueria',-2071,6969,65000),
 ('n5004232115','H3 Hamburger Gourmet','hamburgueria',-4999,12926,65000),
 ('n5166833965','Hamburgaria','hamburgueria',-6871,11932,65000),
 ('n5168357095','Hamburgária Linda & Filhos, Lda','hamburgueria',-7581,13951,65000),
 ('n5168357634','Hamburgária Saandango, Lda','hamburgueria',-7591,14284,65000),
 ('n5168357637','Hamburgária','hamburgueria',-7588,14277,65000),
 ('n5168357692','Hamburgária','hamburgueria',-7761,14622,65000),
 ('n5171764332','Restaurante Bem Estar - Pastelaria, Padaria, Hamburgaria & Geladaria','hamburgueria',2,3533,65000),
 ('n5172303230','Restaurante e Pastelaria','cafe',-693,4572,40000),
 ('n5172303251','Hamburgaria','hamburgueria',-865,4648,65000),
 ('n5172303362','Hamburgaria Kissama','hamburgueria',-1349,5278,65000),
 ('n5508879991','Cafe e Snack-bar Churrasqueira','cafe',-6437,11945,40000),
 ('n5514238735','Shoprite','supermercado',17811,-4598,120000),
 ('n5536386712','Tropical - Restaurante e Pastelaria','cafe',1510,1181,40000),
 ('n5560706976','Hamburgaria Dàdiva','hamburgueria',-2426,11342,65000),
 ('n5560706982','Supermercado Arreiou','supermercado',-2408,11389,120000),
 ('n5563186107','Burger Ranch','hamburgueria',-4441,10495,65000),
 ('n5579694081','Hamburgaria','hamburgueria',1589,3669,65000),
 ('n5579694103','Hamburgaria','hamburgueria',1864,3541,65000),
 ('n5579694107','Hamburgaria e Faita','hamburgueria',1887,3528,65000),
 ('n5580722317','Hamburgaria','hamburgueria',2067,3448,65000),
 ('n5664433601','Big Hamburgaria','hamburgueria',896,11509,65000),
 ('n5664433602','Hamburgaria Doce','hamburgueria',912,11522,65000),
 ('n5678453256','Supermercado Proximo','supermercado',2894,14725,120000),
 ('n5693759987','Hamburgaria','hamburgueria',969,13935,65000),
 ('n5693764825','Hamburgaria','hamburgueria',1255,13932,65000),
 ('n5693977914','Hamburgaria','hamburgueria',3587,14072,65000),
 ('n5694854246','Hamburgaria','hamburgueria',3349,11435,65000),
 ('n5799621755','Hamburgaria','hamburgueria',958,13414,65000),
 ('n5799621789','Hamburgaria e Cafetaria','hamburgueria',928,12144,65000),
 ('n5891886365','Café Arábica','cafe',287,407,40000),
 ('n5910500485','Al Dar - Restaurante & Pastelaria','cafe',647,1602,40000),
 ('n5977855276','AngoMart','supermercado',10243,-3049,120000),
 ('n5977872613','AngoMart','supermercado',7432,-1039,120000),
 ('n5979373294','Restaurante e Pastelaria Socialite','cafe',861,1266,40000),
 ('n6006316106','Hamburgaria','hamburgueria',-2358,11618,65000),
 ('n6128262032','Pomar belo Supermercados','supermercado',1552,1190,120000),
 ('n6145481573','Burger Ranch','hamburgueria',1863,2008,65000),
 ('n6196834581','Pastelaria e Cantinho Simão (SU)','cafe',-6745,11951,40000),
 ('n6201975234','Hamburgaria','hamburgueria',-1822,4505,65000),
 ('n6201975786','Hamburgaria Big Moi','hamburgueria',-1442,4751,65000),
 ('n6219110229','Hamburgaria','hamburgueria',2610,10317,65000),
 ('n6231160274','Hamburgaria','hamburgueria',-2121,13389,65000),
 ('n6231161313','Hamburgaria','hamburgueria',-2557,13693,65000),
 ('n6235440147','Hamburgaria','hamburgueria',-2984,11020,65000),
 ('n6235440151','Hamburgaria Van & Ri','hamburgueria',-2928,11025,65000),
 ('n6237222533','Hamburgaria Rest Frio','hamburgueria',-3662,14161,65000),
 ('n6237256070','Hamburgaria','hamburgueria',-3282,13773,65000),
 ('n6247988359','Hamburgaria','hamburgueria',19426,24578,65000),
 ('n6320599494','Hamburgaria Camama','hamburgueria',3584,13960,65000),
 ('n6320599506','Hamburgaria','hamburgueria',3570,14014,65000),
 ('n6329924488','Newlys Supermercados','supermercado',18910,23063,120000),
 ('n6858673179','Hamburgaria','hamburgueria',3061,10137,65000),
 ('n6858673180','Hamburgaria','hamburgueria',3086,10181,65000),
 ('n6861505007','Supermercado Yara','supermercado',5553,5370,120000),
 ('n7477705778','Hamburgaria da Vila','hamburgueria',-1659,10013,65000),
 ('n7746572485','Restaurante & Pastelaria Clube Champagne','cafe',-5508,15924,40000),
 ('n8705349220','Hamburgaria','hamburgueria',15537,11422,65000),
 ('n8735062204','Kibabo Galerias - Luanda','supermercado',43,551,120000),
 ('n8849388842','Hamburgaria','hamburgueria',-1788,9988,65000),
 ('n8849491128','Café da Vila','cafe',-1795,9732,40000),
 ('n8849547617','Big Burger','hamburgueria',-2115,9424,65000),
 ('n8852887923','Restaurante e Hamburgaria','hamburgueria',-2557,8758,65000),
 ('n8870864559','Hamburgaria','hamburgueria',-1386,5452,65000),
 ('n8870892474','Hamburgaria','hamburgueria',-1097,4942,65000),
 ('n8873753641','Savissapa - Bar e Hamburgaria','hamburgueria',321,3918,65000),
 ('n8887709781','Casa de Hamburger','hamburgueria',-102,3981,65000),
 ('n9202339357','Kibabo','supermercado',-4766,10196,120000),
 ('n9202853459','Kibabo','supermercado',3302,3699,120000),
 ('n9676288717','AngoMart','supermercado',3417,11041,120000),
 ('n9904399602','8 até 19 Supermercado','supermercado',-162,1133,120000),
 ('n9917977619','Supermercado CB','supermercado',-5926,18911,120000),
 ('n10007410374','Angomart','supermercado',-8569,17047,120000),
 ('n10008575618','Império Supermercado','supermercado',10567,7449,120000),
 ('n10285576886','Bom Hamburger','hamburgueria',18965,28586,65000),
 ('n10285590211','Hamburgaria e Cerveja','hamburgueria',18772,27746,65000),
 ('n10783921405','Shoprite','supermercado',18018,19749,120000),
 ('n10927652133','AngoMart','supermercado',-2417,11843,120000),
 ('n11409714041','La Rosa - Restaurante & Coffee','cafe',-4358,12721,40000),
 ('n13836918201','Hamburgueria Cokylicious','hamburgueria',2507,403,65000),
 ('n13936933526','AngoMart','supermercado',13459,18450,120000),
 ('w37010089','Intermarket','supermercado',1255,-290,120000),
 ('w62646485','Angomart','supermercado',6976,1890,120000),
 ('w257731895','Supermercado Kero','supermercado',26859,6856,120000),
 ('w324971063','Ex Supermercado Viva','supermercado',2412,693,120000),
 ('w384897623','Supermercado Tanilda','supermercado',-8489,16740,120000),
 ('w411668943','Shoprite','supermercado',-4845,12817,120000),
 ('w421012649','Kero','supermercado',19969,13541,120000),
 ('w425225047','Angomart','supermercado',-7507,13533,120000),
 ('w425420117','Pastelaria Nice','cafe',-3987,9591,40000),
 ('w487034269','Go Tango (Supermercado e Cafe)','supermercado',-3042,10220,120000),
 ('w491250687','Shoprite','supermercado',5682,4538,120000),
 ('w491598005','Supermercado Martal - Maianga','supermercado',28,2559,120000),
 ('w506638024','Shoprite Bairro Azul','supermercado',-1084,2159,120000),
 ('w595188773','AngoMart','supermercado',3345,7774,120000),
 ('w607198162','Hamburger de Futungo','hamburgueria',-6435,11983,65000),
 ('w638023484','Angomart','supermercado',26266,17614,120000),
 ('w663897085','Shoprite','supermercado',13922,14229,120000),
 ('w700015578','Shoprite','supermercado',90,10380,120000),
 ('w701216802','Supermercado Mel','supermercado',8393,-612,120000),
 ('w701218880','Kibabo','supermercado',-970,3210,120000),
 ('w701220025','Angomart','supermercado',3604,711,120000),
 ('w701220723','Angomart','supermercado',16341,11104,120000),
 ('w868055703','Kibabo','supermercado',1372,1902,120000),
 ('w1117810200','Kibabo','supermercado',-43,645,120000),
 ('w1163592195','Kibabo','supermercado',-5291,8518,120000),
 ('w1171070284','Fresmart Express Vila de Viana','supermercado',15099,11203,120000),
 ('w1176085107','AngoMart','supermercado',-2356,11852,120000),
 ('w1318532326','Kero Talatona','supermercado',-4871,12324,120000);

commit;
