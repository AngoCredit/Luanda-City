create or replace function luanda_vida.presenca_urbana(px double precision,pz double precision,rumo double precision,em_pe boolean,viatura jsonb,altitude double precision)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid:=auth.uid(); horario timestamptz:=now(); perfil jsonb;
begin
 if not coalesce(altitude between 0 and 20000,false) then raise exception 'Altitude inválida.'; end if;
 if altitude>0 then em_pe:=false;viatura:=null; end if;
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
  'viaturaOnline',viatura,
  'altitude',case when p.state#>>'{sic,estado}'='detido' or p.state#>>'{pvp,vida}'='0' then 0 else altitude end,
  'posAtualizadaEm',floor(extract(epoch from horario)*1000),
  'pvp',coalesce(p.state->'pvp','{}'::jsonb)||jsonb_build_object('emPe',coalesce(em_pe,false))),seen=horario
 where p.id=uid returning p.state into perfil;
 if perfil is null then raise exception 'Cria a personagem'; end if;
 return jsonb_build_object('limiteVoo',20000,'self',perfil,'peers',coalesce((
  select jsonb_agg(q.jogador) from (
   select jsonb_build_object('id',p.id,'name',p.state->'name','pos',p.state->'pos','rumo',p.state->'rumo',
    'altitude',coalesce(p.state->'altitude','0'::jsonb),'viatura',p.state->'viaturaOnline','gestureUntil',p.state->'gestureUntil','outfit',p.state->'outfit','visual',p.state->'visual',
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
