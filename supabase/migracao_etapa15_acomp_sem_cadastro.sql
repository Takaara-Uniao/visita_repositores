-- ETAPA 15: acompanhante SEM cadastro (sem login): quem lançou a visita lança os gastos dele.
-- Rode UMA vez no SQL Editor do Supabase, DEPOIS da etapa 14. Pode rodar de novo.
-- Acompanhante COM cadastro continua como na etapa 14: cada um lança os seus.

begin;

alter table public.visitas add column if not exists acomp_externo text;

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

  if exists (select 1 from public.visitas where origem_id = p_visita and not (user_id = any(lista)) and not ac_pendente) then
    raise exception 'Um acompanhante que já lançou os gastos não pode ser removido.';
  end if;
  select exists (select 1 from public.visitas where origem_id = p_visita) into tinha;
  delete from public.visitas where origem_id = p_visita and not (user_id = any(lista));

  foreach u in array lista loop
    if not exists (select 1 from public.visitas where origem_id = p_visita and user_id = u) then
      insert into public.visitas (user_id, data, cidade, loja, motivo, acompanhante, origem_id, ac_pendente)
      values (u, v.data, v.cidade, v.loja, v.motivo, meu, p_visita, true);
    end if;
  end loop;

  update public.visitas set data = v.data, cidade = v.cidade, loja = v.loja, motivo = v.motivo, acompanhante = meu
  where origem_id = p_visita;

  select string_agg(p.nome, ', ' order by p.nome) into nomes
  from public.visitas x join public.profiles p on p.id = x.user_id where x.origem_id = p_visita;
  -- nomes com cadastro + o acompanhante sem cadastro (se houver)
  nomes := nullif(concat_ws(', ', nomes, nullif(trim(v.acomp_externo), '')), '');
  if nomes is not null or tinha then update public.visitas set acompanhante = nomes where id = p_visita; end if;
end $$;
revoke all on function public.sincronizar_acompanhantes(uuid, uuid[]) from public;
grant execute on function public.sincronizar_acompanhantes(uuid, uuid[]) to authenticated;

commit;
