create schema luanda_vida;
revoke all on schema luanda_vida from public, anon, authenticated;
create table luanda_vida.players(id uuid primary key, state jsonb not null, seen timestamptz not null default now(), last_chat timestamptz);
create table luanda_vida.links(a uuid not null,b uuid not null,stage text not null default '',sender uuid, offer text, primary key(a,b),check(a<b));
create table luanda_vida.chat(id bigint generated always as identity primary key, ts timestamptz not null default now(), name text not null,x float8 not null,z float8 not null,msg text not null);
create index vida_presence on luanda_vida.players(seen);
create index vida_recent_chat on luanda_vida.chat(ts);
alter table luanda_vida.players enable row level security;
alter table luanda_vida.links enable row level security;
alter table luanda_vida.chat enable row level security;
create function luanda_vida.act(action text, data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=auth.uid(); s jsonb; target uuid; name text; pos jsonb; xx float8; zz float8; item text; cost int; job text; pay int; other_state jsonb; l luanda_vida.links; outfit text;
 sec bigint:=floor(extract(epoch from now())); previous_chat timestamptz; response jsonb;
begin
 if uid is null then raise exception 'Sessão necessária'; end if;
 if octet_length(data::text)>4096 then raise exception 'Pedido demasiado longo'; end if;
 if action='entrar' then
  name:=btrim(data->>'name'); if coalesce(length(name),0) not between 1 and 24 then raise exception 'Nome inválido'; end if;
  outfit:=data->>'outfit'; if outfit is null or outfit not in ('vermelho','azul','verde','amarelo','roxo') then outfit:='vermelho'; end if;
  pos:=(array['[-12,2034]'::jsonb,'[-4332,12474]'::jsonb,'[7020,3087]'::jsonb,'[3840,21265]'::jsonb])[1+floor(random()*4)::int];
  insert into luanda_vida.players(id,state) values(uid,jsonb_build_object('id',uid,'name',name,'adult',coalesce((data->>'adult')::boolean,false),'outfit',outfit,'balance',100,'items','[]'::jsonb,'shift',null,'pos',pos,'home',pos,'gestureUntil',0)) on conflict do nothing;
 end if;
 select state,last_chat into s,previous_chat from luanda_vida.players where id=uid for update;
 if s is null then raise exception 'Cria a personagem'; end if;
 if data?'pos' then
  pos:=data->'pos';if jsonb_typeof(pos)!='array' or jsonb_array_length(pos)!=2 or jsonb_typeof(pos->0)!='number' or jsonb_typeof(pos->1)!='number' then raise exception 'Posição inválida';end if;
  xx:=(pos->>0)::float8;zz:=(pos->>1)::float8;
  if xx not between -14000 and 30000 or zz not between -10000 and 30000 then raise exception 'Posição fora do mapa';end if;
  s:=jsonb_set(s,'{pos}',pos);
 end if;
 case action
 when 'entrar','estado' then null;
 when 'gesto' then s:=s||jsonb_build_object('gestureUntil',sec+4);
 when 'casa' then s:=jsonb_set(s,'{pos}',s->'home');
 when 'trabalhar' then
  job:=data->>'job'; if coalesce(job,'') not in ('Jardinagem','Manutenção urbana','Entregas') or s->'shift'!='null'::jsonb then raise exception 'Turno indisponível'; end if;
  s:=s||jsonb_build_object('shift',jsonb_build_object('job',job,'until',sec+30));
 when 'receber' then
  if s->'shift'='null'::jsonb or (s#>>'{shift,until}')::bigint>sec then raise exception 'Turno indisponível';end if;
  pay:=case s#>>'{shift,job}' when 'Jardinagem' then 65 when 'Entregas' then 70 else 80 end;
  s:=s||jsonb_build_object('balance',(s->>'balance')::int+pay,'shift',null);
 when 'comprar' then
  item:=data->>'item';cost:=case item when 'Cadeira' then 35 when 'Mesa' then 55 when 'Planta' then 20 end;
  if cost is null or (s->>'balance')::int<cost or jsonb_array_length(s->'items')>=16 then raise exception 'Compra indisponível';end if;
  s:=s||jsonb_build_object('balance',(s->>'balance')::int-cost,'items',(s->'items')||jsonb_build_array(item));
 when 'falar' then
  item:=btrim(data->>'text'); if coalesce(length(item),0) not between 1 and 160 or previous_chat>now()-interval '1 second' then raise exception 'Mensagem indisponível';end if;
  delete from luanda_vida.chat where ts<now()-interval '2 minutes';
  insert into luanda_vida.chat(name,x,z,msg) values(s->>'name',(s#>>'{pos,0}')::float8,(s#>>'{pos,1}')::float8,item);
  previous_chat:=now();
 when 'convidar','aceitar','recusar' then
  target:=(data->>'other')::uuid;select state into other_state from luanda_vida.players where id=target;
  if target=uid or other_state is null then raise exception 'Jogador inválido';end if;
  insert into luanda_vida.links(a,b) values(least(uid,target),greatest(uid,target)) on conflict do nothing;
  select * into l from luanda_vida.links where a=least(uid,target) and b=greatest(uid,target) for update;
  if action='convidar' then
   if l.offer is not null or l.stage='casados' then raise exception 'Convite indisponível';end if;
   if l.stage!='' and not ((s->>'adult')::boolean and (other_state->>'adult')::boolean) then raise exception 'Romance disponível apenas entre adultos';end if;
   l.offer:=case l.stage when '' then 'amizade' when 'amigos' then 'namoro' else 'casamento' end;l.sender:=uid;
  else
   if l.offer is null or l.sender is distinct from target then raise exception 'Convite indisponível';end if;
   if action='aceitar' then l.stage:=case l.offer when 'amizade' then 'amigos' when 'namoro' then 'namorados' else 'casados' end;end if;
   l.offer:=null;l.sender:=null;
  end if;
  update luanda_vida.links set stage=l.stage,offer=l.offer,sender=l.sender where a=l.a and b=l.b;
 else raise exception 'Ação desconhecida';
 end case;
 update luanda_vida.players set state=s,seen=now(),last_chat=previous_chat where id=uid;
 select jsonb_build_object('self',s,'peers',coalesce((select jsonb_agg(v) from (select jsonb_build_object('id',id,'name',state->'name','pos',state->'pos','gestureUntil',state->'gestureUntil','outfit',state->'outfit') v from luanda_vida.players where id<>uid and seen>now()-interval '15 seconds' order by seen desc limit 100) q),'[]'::jsonb),'links',coalesce((select jsonb_agg(to_jsonb(k)) from luanda_vida.links k where a=uid or b=uid),'[]'::jsonb),'chat',coalesce((select jsonb_agg(v order by id) from (select id,jsonb_build_object('name',m.name,'text',m.msg) v from luanda_vida.chat m where ts>now()-interval '120 seconds' and abs(x-(s#>>'{pos,0}')::float8)<250 and abs(z-(s#>>'{pos,1}')::float8)<250 order by id desc limit 8) q),'[]'::jsonb)) into response;
 return response;
end $$;
create function public.luanda_vida_action(action text,data jsonb default '{}') returns jsonb language sql security invoker set search_path='' as $$select luanda_vida.act(action,data)$$;
revoke all on all tables in schema luanda_vida from public, anon, authenticated;
revoke all on function luanda_vida.act(text,jsonb),public.luanda_vida_action(text,jsonb) from public,anon;
grant usage on schema luanda_vida to authenticated;
grant execute on function luanda_vida.act(text,jsonb),public.luanda_vida_action(text,jsonb) to authenticated;

