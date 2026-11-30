create function luanda_gestao.contactos_aceites() returns table(nome text)
language sql stable security definer set search_path='' as $$
 select p.state->>'name' from luanda_vida.links l join luanda_vida.players p
 on p.id=case when l.a=(select auth.uid()) then l.b else l.a end
 where (l.a=(select auth.uid()) or l.b=(select auth.uid())) and l.stage in ('amigos','namorados','casados')
 order by lower(p.state->>'name'),p.id
$$;
create function public.luanda_contactos() returns table(nome text)
language sql stable security invoker set search_path='' as $$select * from luanda_gestao.contactos_aceites()$$;

revoke all on function luanda_gestao.contactos_aceites(),public.luanda_contactos() from public,anon,authenticated;
grant execute on function luanda_gestao.contactos_aceites(),public.luanda_contactos() to authenticated;
