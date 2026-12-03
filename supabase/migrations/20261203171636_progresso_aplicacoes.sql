create table public.luanda_progresso_apps (
 jogador uuid not null default auth.uid() references auth.users(id) on delete cascade,
 modulo text not null,
 chave text not null,
 pontos smallint not null,
 primary key (jogador, modulo, chave),
 check (
  (modulo = 'roteiros' and pontos = 1 and chave in
   ('fortaleza','antropologia','moeda','palacio','oscar-ribas','igreja','coqueiros','mario-santiago','felicio'))
  or
  (modulo = 'penaltis' and pontos between 0 and 5 and chave in ('coqueiros','mario-santiago'))
 )
);

alter table public.luanda_progresso_apps enable row level security;
revoke all on table public.luanda_progresso_apps from public, anon, authenticated;
grant select on table public.luanda_progresso_apps to authenticated;
grant insert (modulo, chave, pontos), update (pontos) on table public.luanda_progresso_apps to authenticated;
create policy progresso_ver on public.luanda_progresso_apps for select to authenticated
 using (jogador = (select auth.uid()));
create policy progresso_inserir on public.luanda_progresso_apps for insert to authenticated
 with check (jogador = (select auth.uid()));
create policy progresso_atualizar on public.luanda_progresso_apps for update to authenticated
 using (jogador = (select auth.uid())) with check (jogador = (select auth.uid()));

create function public.luanda_registar_progresso(grupo text, item text, valor integer)
returns smallint language sql security invoker set search_path = '' as $$
 insert into public.luanda_progresso_apps as p (modulo, chave, pontos)
 values (grupo, item, valor)
 on conflict (jogador, modulo, chave) do update set pontos = greatest(p.pontos, excluded.pontos)
 returning pontos
$$;
revoke all on function public.luanda_registar_progresso(text,text,integer) from public, anon;
grant execute on function public.luanda_registar_progresso(text,text,integer) to authenticated;
