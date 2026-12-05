create function public.luanda_iniciar_missao(opcao text, px double precision, pz double precision)
returns jsonb language plpgsql security invoker set search_path='' as $$
begin
 perform luanda_vida.missao('aceitar',opcao,px,pz);
 return luanda_vida.missao('recolher',opcao,px,pz);
end;
$$;

revoke all on function public.luanda_iniciar_missao(text,double precision,double precision) from public,anon;
grant execute on function public.luanda_iniciar_missao(text,double precision,double precision) to authenticated;
