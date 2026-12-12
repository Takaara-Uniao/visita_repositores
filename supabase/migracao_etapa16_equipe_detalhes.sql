-- ETAPA 16: a escala da equipe passa a ter os mesmos dados da escala do Eliezer:
-- região, cidade, loja, motivo, acompanhante e observações. Rode UMA vez, DEPOIS da etapa 14.
begin;
alter table public.escala_equipe add column if not exists regiao       text;
alter table public.escala_equipe add column if not exists cidade       text;
alter table public.escala_equipe add column if not exists motivo       text references public.motivos(codigo);
alter table public.escala_equipe add column if not exists acompanhante text;
alter table public.escala_equipe add column if not exists obs          text;
commit;
