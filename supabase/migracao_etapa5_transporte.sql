-- ETAPA 5: novos custos "Carro de aplicativo" e "Ônibus" nas visitas.
alter table public.visitas
  add column if not exists app    numeric(12,2) not null default 0 check (app    >= 0),
  add column if not exists onibus numeric(12,2) not null default 0 check (onibus >= 0),
  add column if not exists foto_app    text,
  add column if not exists foto_onibus text;

-- o total passa a incluir os dois novos custos (recalcula os lançamentos antigos sem mudar o valor deles)
alter table public.visitas drop column if exists total;
alter table public.visitas add column total numeric(12,2) generated always as (
  comb + ped + alim + hosp + outros + app + onibus + ac_alim + ac_hosp + ac_outros
) stored;

-- mesmas travas dos outros custos: máximo por campo e foto obrigatória
alter table public.visitas drop constraint if exists visitas_valor_maximo;
alter table public.visitas add constraint visitas_valor_maximo
  check (comb <= 20000 and ped <= 20000 and alim <= 20000 and hosp <= 20000 and outros <= 20000
     and app <= 20000 and onibus <= 20000
     and ac_alim <= 20000 and ac_hosp <= 20000 and ac_outros <= 20000) not valid;

alter table public.visitas drop constraint if exists visitas_foto_app;
alter table public.visitas add constraint visitas_foto_app check (app = 0 or foto_app is not null) not valid;
alter table public.visitas drop constraint if exists visitas_foto_onibus;
alter table public.visitas add constraint visitas_foto_onibus check (onibus = 0 or foto_onibus is not null) not valid;
