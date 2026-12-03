-- ETAPA 7: alimentação (própria e do acompanhante) não exige mais foto (diária fixa).
alter table public.visitas drop constraint if exists visitas_foto_alim;
alter table public.visitas drop constraint if exists visitas_foto_ac_alim;
