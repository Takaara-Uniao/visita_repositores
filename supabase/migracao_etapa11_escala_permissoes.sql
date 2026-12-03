-- ETAPA 11: quem edita a escala = supervisor, diretoria e administrador. Rode DEPOIS da etapa 10.
alter table public.escala enable row level security;
-- Ver: a própria escala; supervisor, diretoria e administrador veem todas.
-- Editar (planejar/alterar/excluir): só supervisor, diretoria e administrador (is_staff).
drop policy if exists escala_select on public.escala;
create policy escala_select on public.escala for select to authenticated
  using (user_id = auth.uid() or public.is_staff());
drop policy if exists escala_insert on public.escala;
create policy escala_insert on public.escala for insert to authenticated with check (public.is_staff());
drop policy if exists escala_update on public.escala;
create policy escala_update on public.escala for update to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists escala_delete on public.escala;
create policy escala_delete on public.escala for delete to authenticated using (public.is_staff());
