create table luanda_vida.chamadas_voz (
 id uuid primary key default gen_random_uuid(),
 remetente uuid not null references luanda_vida.players(id) on delete cascade,
 destinatario uuid not null references luanda_vida.players(id) on delete cascade,
 aceite boolean not null default false,
 oferta text,
 resposta text,
 expira timestamptz not null,
 visto_remetente timestamptz not null,
 visto_destinatario timestamptz not null,
 check(remetente<>destinatario)
);
alter table luanda_vida.chamadas_voz enable row level security;
revoke all on luanda_vida.chamadas_voz from public,anon,authenticated;
create index chamadas_voz_remetente on luanda_vida.chamadas_voz(remetente);
create index chamadas_voz_destinatario on luanda_vida.chamadas_voz(destinatario);
create index chamadas_voz_expira on luanda_vida.chamadas_voz(expira);

create function luanda_vida.voz(acao text, alvo uuid, chamada uuid, descricao text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=auth.uid();
 agora timestamptz:=clock_timestamp();
 c luanda_vida.chamadas_voz;
 outro uuid;
 interlocutor text;
begin
 if uid is null then raise exception 'Sessão necessária.'; end if;
 if acao='convidar' then
  if alvo is null or alvo=uid or not exists(
   select 1 from luanda_vida.links l where l.a=least(uid,alvo) and l.b=greatest(uid,alvo)
    and l.stage in ('amigos','namorados','casados')
  ) then raise exception 'Só podes convidar amigos confirmados.'; end if;
  if not exists(select 1 from luanda_vida.players p where p.id=alvo and p.seen>agora-interval '22 seconds')
  then raise exception 'Este amigo está offline.'; end if;
  -- Serialize invitations so each player can have only one pending or active call.
  perform pg_advisory_xact_lock(527013,1409);
  delete from luanda_vida.chamadas_voz v where v.expira<=agora or
   ((uid in (v.remetente,v.destinatario) or alvo in (v.remetente,v.destinatario)) and v.aceite
    and least(v.visto_remetente,v.visto_destinatario)<=agora-interval '30 seconds');
  if exists(select 1 from luanda_vida.chamadas_voz v where uid in (v.remetente,v.destinatario) or alvo in (v.remetente,v.destinatario))
  then raise exception 'Já há uma chamada em curso.'; end if;
  insert into luanda_vida.chamadas_voz(remetente,destinatario,expira,visto_remetente,visto_destinatario)
   values(uid,alvo,agora+interval '45 seconds',agora,agora) returning * into c;
 else
  if acao not in ('estado','aceitar','oferta','resposta','encerrar') or acao is null
  then raise exception 'Ação de voz indisponível.'; end if;
  if acao<>'estado' and chamada is null then raise exception 'Identifica a chamada.'; end if;

  select v.* into c from luanda_vida.chamadas_voz v
   where uid in (v.remetente,v.destinatario) and (chamada is null or v.id=chamada)
    and v.expira>agora and (not v.aceite or least(v.visto_remetente,v.visto_destinatario)>agora-interval '30 seconds')
   for update;
  if not found then
   if acao in ('estado','encerrar') then return null; end if;
   raise exception 'A chamada já terminou.';
  end if;
  if acao='encerrar' or not exists(
   select 1 from luanda_vida.links l where l.a=least(c.remetente,c.destinatario) and l.b=greatest(c.remetente,c.destinatario)
    and l.stage in ('amigos','namorados','casados')
  ) then
   delete from luanda_vida.chamadas_voz v where v.id=c.id;
   return null;
  end if;
  if acao='aceitar' then
   if uid<>c.destinatario then raise exception 'Só o amigo convidado pode aceitar.'; end if;
   if not c.aceite then
    update luanda_vida.chamadas_voz v set aceite=true,expira=agora+interval '2 hours',
     visto_remetente=agora,visto_destinatario=agora where v.id=c.id returning * into c;
   end if;
  elsif acao in ('oferta','resposta') then
   if not c.aceite or (acao='oferta' and uid<>c.remetente)
    or (acao='resposta' and (uid<>c.destinatario or c.oferta is null))
   then raise exception 'Sinalização de voz indisponível.'; end if;
   if descricao is null or octet_length(descricao)>16384 or descricao !~ '^v=0' or descricao !~ '(^|[\r\n])m=audio '
    or descricao ~ '(^|[\r\n])m=(?!audio )' then raise exception 'A chamada aceita apenas áudio.'; end if;
   if acao='oferta' and c.oferta is null then
    update luanda_vida.chamadas_voz v set oferta=descricao where v.id=c.id returning * into c;
   elsif acao='resposta' and c.resposta is null then
    update luanda_vida.chamadas_voz v set resposta=descricao where v.id=c.id returning * into c;
   end if;
  elsif c.aceite and uid=c.remetente and c.visto_remetente<agora-interval '5 seconds' then
   update luanda_vida.chamadas_voz v set visto_remetente=agora where v.id=c.id returning * into c;
  elsif c.aceite and uid=c.destinatario and c.visto_destinatario<agora-interval '5 seconds' then
   update luanda_vida.chamadas_voz v set visto_destinatario=agora where v.id=c.id returning * into c;
  end if;
 end if;

 outro:=case when uid=c.remetente then c.destinatario else c.remetente end;
 select p.state->>'name' into interlocutor from luanda_vida.players p where p.id=outro;
 return jsonb_build_object('id',c.id,'nome',coalesce(interlocutor,'Amigo'),'iniciei',uid=c.remetente,
  'aceite',c.aceite,'oferta',c.oferta,'resposta',c.resposta);
end
$$;

create function public.luanda_voz(acao text, alvo uuid default null, chamada uuid default null, descricao text default null)
returns jsonb language sql security invoker set search_path='' as $$
 select luanda_vida.voz(acao,alvo,chamada,descricao)
$$;
revoke all on function luanda_vida.voz(text,uuid,uuid,text),public.luanda_voz(text,uuid,uuid,text) from public,anon;
grant execute on function luanda_vida.voz(text,uuid,uuid,text),public.luanda_voz(text,uuid,uuid,text) to authenticated;
