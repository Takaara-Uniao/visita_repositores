-- ETAPA 10: aba "Visitas" = escala do mês (onde cada pessoa vai em cada dia).
-- Rode UMA vez no SQL Editor do Supabase (depois das etapas 8 e 9).

create table if not exists public.escala (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles(id) on delete cascade,
  data         date not null,
  tipo         text not null default 'visita' check (tipo in ('visita','folga')),
  regiao       text,
  cidade       text,
  loja         text,
  motivo       text references public.motivos(codigo),
  acompanhante text,
  obs          text,
  created_at   timestamptz not null default now(),
  check (tipo = 'folga' or (loja is not null and motivo is not null))
);
create index if not exists escala_user_data on public.escala (user_id, data);

alter table public.escala enable row level security;
drop policy if exists escala_select on public.escala;
create policy escala_select on public.escala for select to authenticated
  using (user_id = auth.uid() or public.is_staff());
drop policy if exists escala_insert on public.escala;
create policy escala_insert on public.escala for insert to authenticated
  with check ((user_id = auth.uid() or public.is_admin()) and not exists (select 1 from public.profiles where id = auth.uid() and role = 'diretoria'));
drop policy if exists escala_update on public.escala;
create policy escala_update on public.escala for update to authenticated
  using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());
drop policy if exists escala_delete on public.escala;
create policy escala_delete on public.escala for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());
