-- ETAPA 3: criar, excluir e trocar senha de usuários dentro do app (só o administrador).
-- Rode UMA vez no SQL Editor do Supabase (depois da migracao_etapa2.sql).

create or replace function public.admin_criar_usuario(p_email text, p_senha text, p_nome text, p_role text default 'colaborador')
returns uuid
language plpgsql security definer
set search_path = public, auth, extensions
as $$
declare
  v_id uuid := gen_random_uuid();
  v_email text := lower(trim(p_email));
  v_nome text := trim(p_nome);
begin
  if not public.is_admin() then raise exception 'Apenas o administrador pode criar usuários.'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'E-mail inválido.'; end if;
  if coalesce(length(p_senha),0) < 8 then raise exception 'A senha precisa ter pelo menos 8 caracteres.'; end if;
  if v_nome = '' then raise exception 'Informe o nome.'; end if;
  if p_role not in ('admin','supervisor','colaborador') then raise exception 'Perfil inválido.'; end if;
  if exists (select 1 from auth.users where lower(email) = v_email) then raise exception 'Já existe um usuário com este e-mail.'; end if;

  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                          confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
          crypt(p_senha, gen_salt('bf')), now(),
          '{"provider":"email","providers":["email"]}', jsonb_build_object('nome', v_nome), now(), now(),
          '', '', '', '');

  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_id, v_id::text,
          jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true),
          'email', now(), now(), now());

  update public.profiles set role = p_role, nome = v_nome where id = v_id;
  return v_id;
end $$;

create or replace function public.admin_excluir_usuario(p_id uuid)
returns void
language plpgsql security definer
set search_path = public, auth
as $$
begin
  if not public.is_admin() then raise exception 'Apenas o administrador pode excluir usuários.'; end if;
  if p_id = auth.uid() then raise exception 'Você não pode excluir o seu próprio usuário.'; end if;
  if exists (select 1 from public.visitas where user_id = p_id) or exists (select 1 from public.manutencoes where user_id = p_id) then
    raise exception 'Este usuário já tem lançamentos. Para não perder o histórico, use "Ativo" desmarcado (desativar).';
  end if;
  delete from auth.users where id = p_id;
end $$;

create or replace function public.admin_trocar_senha(p_id uuid, p_senha text)
returns void
language plpgsql security definer
set search_path = public, auth, extensions
as $$
begin
  if not public.is_admin() then raise exception 'Apenas o administrador pode trocar senhas.'; end if;
  if coalesce(length(p_senha),0) < 8 then raise exception 'A senha precisa ter pelo menos 8 caracteres.'; end if;
  update auth.users set encrypted_password = crypt(p_senha, gen_salt('bf')), updated_at = now() where id = p_id;
  if not found then raise exception 'Usuário não encontrado.'; end if;
end $$;

revoke all on function public.admin_criar_usuario(text,text,text,text) from public, anon;
revoke all on function public.admin_excluir_usuario(uuid) from public, anon;
revoke all on function public.admin_trocar_senha(uuid,text) from public, anon;
grant execute on function public.admin_criar_usuario(text,text,text,text) to authenticated;
grant execute on function public.admin_excluir_usuario(uuid) to authenticated;
grant execute on function public.admin_trocar_senha(uuid,text) to authenticated;
