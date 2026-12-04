-- ETAPA 14: (A) escala da equipe  (B) visita com acompanhantes.
-- Rode UMA vez no SQL Editor do Supabase, DEPOIS das etapas 8 a 13.
-- Pode rodar de novo sem problema.

begin;

-- =====================================================================
-- A) ESCALA DA EQUIPE (colaboradores): várias lojas por dia, sem horário
--    tipos: trabalho (com loja), folga, férias, afastamento
--    Ver: a própria; Eliezer (supervisor), Diretoria e Administrador veem todas.
--    Editar: supervisor, diretoria e administrador (is_staff).
-- =====================================================================
create table if not exists public.escala_equipe (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  data       date not null,
  tipo       text not null check (tipo in ('trabalho','folga','ferias','afastamento')),
  loja       text,
  created_at timestamptz not null default now(),
  check ((tipo = 'trabalho' and loja is not null) or (tipo <> 'trabalho' and loja is null))
);
create index if not exists escala_equipe_user_data on public.escala_equipe (user_id, data);
create unique index if not exists escala_equipe_unico on public.escala_equipe (user_id, data, coalesce(loja, ''));

alter table public.escala_equipe enable row level security;
drop policy if exists escala_equipe_select on public.escala_equipe;
create policy escala_equipe_select on public.escala_equipe for select to authenticated
  using (user_id = auth.uid() or public.is_staff());
drop policy if exists escala_equipe_insert on public.escala_equipe;
create policy escala_equipe_insert on public.escala_equipe for insert to authenticated with check (public.is_staff());
drop policy if exists escala_equipe_update on public.escala_equipe;
create policy escala_equipe_update on public.escala_equipe for update to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists escala_equipe_delete on public.escala_equipe;
create policy escala_equipe_delete on public.escala_equipe for delete to authenticated using (public.is_staff());

-- =====================================================================
-- B) VISITA COM ACOMPANHANTES
--    Cada acompanhante tem a SUA linha em "visitas" (origem_id aponta para a
--    visita de quem lançou). Ela nasce "pendente" e o acompanhante lança só os
--    gastos dele. Cada um paga a sua hospedagem e lança a sua.
-- =====================================================================
alter table public.visitas add column if not exists origem_id    uuid references public.visitas(id) on delete set null;
alter table public.visitas add column if not exists ac_pendente  boolean not null default false;
create index if not exists visitas_origem_idx on public.visitas (origem_id);

-- Quem pode lançar/editar a linha de um acompanhante no lugar dele: supervisor e administrador.
create or replace function public.pode_lancar_por_outros()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','supervisor') and ativo);
$$;

drop policy if exists visitas_update on public.visitas;
create policy visitas_update on public.visitas for update to authenticated
  using (user_id = auth.uid() or (origem_id is not null and public.pode_lancar_por_outros()))
  with check (user_id = auth.uid() or (origem_id is not null and public.pode_lancar_por_outros()));
drop policy if exists visitas_delete on public.visitas;
create policy visitas_delete on public.visitas for delete to authenticated
  using (user_id = auth.uid() or (origem_id is not null and public.pode_lancar_por_outros()));

-- Ao excluir a visita de quem lançou: as linhas de acompanhante ainda pendentes (sem gastos) somem;
-- as que já têm gastos continuam, como visita avulsa (origem_id vira nulo pela chave estrangeira).
create or replace function public.visitas_apaga_pendentes()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.visitas where origem_id = old.id and ac_pendente;
  return old;
end $$;
drop trigger if exists visitas_apaga_pendentes on public.visitas;
create trigger visitas_apaga_pendentes before delete on public.visitas
  for each row execute function public.visitas_apaga_pendentes();

-- Lista de pessoas que podem ser marcadas como acompanhante (todos veem só nome).
create or replace function public.colegas()
returns table (id uuid, nome text) language sql stable security definer set search_path = public as $$
  select p.id, p.nome from public.profiles p
  where p.ativo and p.role in ('colaborador','supervisor') and p.id <> auth.uid()
  order by p.nome;
$$;
revoke all on function public.colegas() from public;
grant execute on function public.colegas() to authenticated;

-- Quem já está marcado numa visita (para quem lançou ver/editar) e se já lançou os gastos.
create or replace function public.acompanhantes_da_visita(p_visita uuid)
returns table (user_id uuid, nome text, pendente boolean) language sql stable security definer set search_path = public as $$
  select v.user_id, p.nome, v.ac_pendente
  from public.visitas v join public.profiles p on p.id = v.user_id
  where v.origem_id = p_visita
    and exists (select 1 from public.visitas o where o.id = p_visita and (o.user_id = auth.uid() or public.is_staff()))
  order by p.nome;
$$;
revoke all on function public.acompanhantes_da_visita(uuid) from public;
grant execute on function public.acompanhantes_da_visita(uuid) to authenticated;

-- Cria/atualiza/remove as linhas dos acompanhantes de uma visita. Só quem lançou a visita usa.
create or replace function public.sincronizar_acompanhantes(p_visita uuid, p_users uuid[])
returns void language plpgsql security definer set search_path = public as $$
declare
  v public.visitas%rowtype;
  meu text;
  lista uuid[];
  u uuid;
  nomes text;
  tinha boolean;
begin
  select * into v from public.visitas where id = p_visita and user_id = auth.uid();
  if not found then raise exception 'Visita não encontrada.'; end if;
  if v.origem_id is not null then raise exception 'Esta visita é de acompanhante: ajuste na visita de quem lançou.'; end if;
  select nome into meu from public.profiles where id = auth.uid();

  lista := coalesce(array(select distinct x from unnest(coalesce(p_users, '{}'::uuid[])) x where x <> auth.uid()), '{}'::uuid[]);
  foreach u in array lista loop
    if not exists (select 1 from public.profiles where id = u and ativo and role in ('colaborador','supervisor')) then
      raise exception 'Acompanhante inválido.';
    end if;
  end loop;

  -- remove quem saiu da lista (só se ainda não lançou gastos)
  if exists (select 1 from public.visitas where origem_id = p_visita and not (user_id = any(lista)) and not ac_pendente) then
    raise exception 'Um acompanhante que já lançou os gastos não pode ser removido.';
  end if;
  select exists (select 1 from public.visitas where origem_id = p_visita) into tinha;
  delete from public.visitas where origem_id = p_visita and not (user_id = any(lista));

  -- cria quem entrou
  foreach u in array lista loop
    if not exists (select 1 from public.visitas where origem_id = p_visita and user_id = u) then
      insert into public.visitas (user_id, data, cidade, loja, motivo, acompanhante, origem_id, ac_pendente)
      values (u, v.data, v.cidade, v.loja, v.motivo, meu, p_visita, true);
    end if;
  end loop;

  -- mantém data, loja, cidade e motivo iguais aos da visita principal
  update public.visitas set data = v.data, cidade = v.cidade, loja = v.loja, motivo = v.motivo, acompanhante = meu
  where origem_id = p_visita;

  select string_agg(p.nome, ', ' order by p.nome) into nomes
  from public.visitas x join public.profiles p on p.id = x.user_id where x.origem_id = p_visita;
  -- sem acompanhantes marcados e sem nunca ter tido: não mexe no texto antigo
  if nomes is not null or tinha then update public.visitas set acompanhante = nomes where id = p_visita; end if;
end $$;
revoke all on function public.sincronizar_acompanhantes(uuid, uuid[]) from public;
grant execute on function public.sincronizar_acompanhantes(uuid, uuid[]) to authenticated;

commit;
