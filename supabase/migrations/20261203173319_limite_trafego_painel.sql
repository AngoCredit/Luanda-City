alter table public.luanda_config
 drop constraint luanda_config_veiculos_check,
 add constraint luanda_config_veiculos_check check (veiculos between 0 and 12);
