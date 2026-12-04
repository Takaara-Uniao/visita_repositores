-- ETAPA 13: pedágio pelo Sem Parar (carro da empresa) não gera comprovante; dinheiro/cartão continua exigindo foto do recibo.
-- Os lançamentos antigos ficam como estão (forma do pedágio em branco); só vale para os novos/editados.
alter table public.visitas add column if not exists ped_forma text;
alter table public.visitas drop constraint if exists visitas_ped_forma_check;
alter table public.visitas add constraint visitas_ped_forma_check check (ped_forma is null or ped_forma in ('semparar','dinheiro'));

alter table public.visitas drop constraint if exists visitas_foto_ped;
alter table public.visitas add constraint visitas_foto_ped
  check (coalesce(ped,0) = 0 or foto_ped is not null or ped_forma = 'semparar') not valid;
