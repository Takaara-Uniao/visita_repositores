-- ETAPA 4: visita com custo exige foto da nota (vale só para lançamentos novos/editados).
alter table public.visitas drop constraint if exists visitas_foto_nota_custo;
alter table public.visitas add constraint visitas_foto_nota_custo
  check (total = 0 or foto_nota is not null) not valid;
