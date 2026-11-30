create table luanda_gestao.convites(email text primary key check(email=lower(email)));
alter table luanda_gestao.convites enable row level security;
revoke all on luanda_gestao.convites from public,anon,authenticated;
create function luanda_gestao.ativar_convite() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.email_confirmed_at is not null and new.email is not null then
  delete from luanda_gestao.convites where email=lower(new.email);
  if found then insert into luanda_gestao.administradores(utilizador) values(new.id) on conflict do nothing;end if;
 end if;
 return new;
end $$;
revoke all on function luanda_gestao.ativar_convite() from public,anon,authenticated;
create trigger luanda_ativar_admin after insert or update of email,email_confirmed_at on auth.users
for each row execute function luanda_gestao.ativar_convite();
