-- Match the activity window used by presence and the Online app.
create view luanda_vida.total_online
with (security_barrier = true) as
select count(*) as total
from luanda_vida.players
where seen > now() - interval '22 seconds';

create view public.luanda_online
with (security_invoker = true) as
select total from luanda_vida.total_online;

revoke all on luanda_vida.total_online, public.luanda_online from public, anon, authenticated;
grant select on luanda_vida.total_online, public.luanda_online to anon, authenticated;
