-- ETAPA 9: perfil Diretoria (só leitura + Ranking), criticidade da loja no lançamento.
-- Rode UMA vez no SQL Editor do Supabase (depois da etapa 8).

-- 1) Novo perfil "diretoria"
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('admin','supervisor','colaborador','diretoria'));

-- A diretoria enxerga tudo (leitura), como o supervisor; não edita cadastros.
create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','supervisor','diretoria') and ativo);
$$;

-- 2) Criar usuário aceita o perfil "diretoria"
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
  if p_role not in ('admin','supervisor','colaborador','diretoria') then raise exception 'Perfil inválido.'; end if;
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

-- 3) Criticidade da loja, marcada no lançamento da visita (opcional)
alter table public.visitas add column if not exists criticidade text;
alter table public.visitas drop constraint if exists visitas_criticidade_check;
alter table public.visitas add constraint visitas_criticidade_check
  check (criticidade is null or criticidade in ('Baixo','Médio','Alto'));
