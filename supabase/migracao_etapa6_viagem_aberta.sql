-- ETAPA 6: viagem em andamento. O colaborador salva o início (KM e foto de saída)
-- e fecha a viagem depois (KM e foto de chegada). Vale só para lançamentos novos/editados.
alter table public.visitas drop constraint if exists visitas_foto_hodometro;
alter table public.visitas add constraint visitas_foto_hodometro check (
  (km_saida is null or foto_km_saida is not null)
  and (km_chegada is null or foto_km_chegada is not null)
) not valid;
