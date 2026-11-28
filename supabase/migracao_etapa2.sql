-- ============================================================
-- Etapa 2 — cadastros, manutenção de veículos, fotos, perfil admin
-- Rodar UMA vez em: Supabase > SQL Editor > New query > Run
-- (depois do schema.sql da etapa 1, que já foi rodado)
-- Pode aparecer o aviso de "operação destrutiva": confirme (Run query).
-- ============================================================

-- 1) Perfis: papel admin e e-mail ---------------------------
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('admin','supervisor','colaborador'));

alter table public.profiles add column if not exists email text;
update public.profiles p set email = u.email from auth.users u where u.id = p.id and p.email is null;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, nome, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'nome', split_part(new.email,'@',1)), new.email);
  return new;
end $$;

-- Quem é admin / quem é "staff" (admin ou supervisor: enxerga tudo)
create or replace function public.is_admin()
returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and ativo);
$$;
create or replace function public.is_staff()
returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','supervisor') and ativo);
$$;

-- 2) Cadastro de motivos -------------------------------------
create table if not exists public.motivos (
  codigo text primary key check (codigo ~ '^[A-Z0-9]{1,10}$'),
  nome   text not null,
  tipo   text not null,
  ativo  boolean not null default true
);
insert into public.motivos (codigo, nome, tipo) values
  ('M1','Mercadoria','Corretivo'),
  ('M2','Logística','Corretivo'),
  ('M3','Problema com funcionário','RH'),
  ('M4','Rotina','Preventivo'),
  ('M5','Treinamento','Desenvolvimento'),
  ('M6','Contratação','RH'),
  ('M7','Ação comercial','Estratégico'),
  ('M8','Visita de diretoria','Estratégico'),
  ('M9','Auditoria de padrão','Qualidade'),
  ('M10','Abertura de cliente','Estratégico'),
  ('M11','Documentação / administrativo','RH')
on conflict (codigo) do nothing;

-- a lista fixa M1..M11 sai; passa a valer o cadastro
alter table public.visitas drop constraint if exists visitas_motivo_check;
alter table public.visitas drop constraint if exists visitas_motivo_fk;
alter table public.visitas add constraint visitas_motivo_fk
  foreign key (motivo) references public.motivos(codigo);

-- 3) Cadastro de veículos ------------------------------------
create table if not exists public.veiculos (
  nome     text primary key,
  placa    text,
  terceiro boolean not null default false,
  ativo    boolean not null default true
);
insert into public.veiculos (nome, placa, terceiro) values
  ('VW Saveiro GIC4C43','GIC4C43',false),
  ('Fiat Strada',null,false),
  ('Terceiro (viagem dividida)',null,true)
on conflict (nome) do nothing;

-- 4) Manutenção de veículos ----------------------------------
create table if not exists public.manutencoes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles(id),
  veiculo     text not null references public.veiculos(nome),
  data        date not null,
  tipo        text not null,
  descricao   text,
  km          integer check (km between 0 and 999999),
  valor       numeric(12,2) not null default 0 check (valor between 0 and 50000),
  oficina     text,
  proxima_km  integer check (proxima_km between 0 and 999999),
  proxima_data date,
  foto_nota   text,
  created_at  timestamptz not null default now()
);
create index if not exists manutencoes_veiculo_idx on public.manutencoes (veiculo, data desc);
create index if not exists manutencoes_user_idx    on public.manutencoes (user_id, data desc);

-- 5) Fotos nas visitas + travas de valor ---------------------
alter table public.visitas add column if not exists foto_km_saida   text;
alter table public.visitas add column if not exists foto_km_chegada text;
alter table public.visitas add column if not exists foto_nota       text;

-- NOT VALID: vale para lançamentos novos e editados, não reprova o que já existe
alter table public.visitas drop constraint if exists visitas_foto_hodometro;
alter table public.visitas add constraint visitas_foto_hodometro
  check (km_saida is null or (foto_km_saida is not null and foto_km_chegada is not null)) not valid;

alter table public.visitas drop constraint if exists visitas_valor_maximo;
alter table public.visitas add constraint visitas_valor_maximo
  check (comb <= 20000 and ped <= 20000 and alim <= 20000 and hosp <= 20000 and outros <= 20000
     and ac_alim <= 20000 and ac_hosp <= 20000 and ac_outros <= 20000) not valid;

-- 6) Regras de acesso (RLS) ----------------------------------
alter table public.motivos     enable row level security;
alter table public.veiculos    enable row level security;
alter table public.manutencoes enable row level security;

-- Perfis: cada um lê o seu; staff lê todos; só admin altera
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_staff());
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Visitas: colaborador só o seu; staff vê tudo; só altera o próprio
drop policy if exists visitas_select on public.visitas;
create policy visitas_select on public.visitas
  for select to authenticated using (user_id = auth.uid() or public.is_staff());

-- Motivos e veículos: todos leem (para os seletores); só admin cadastra
drop policy if exists motivos_select on public.motivos;
create policy motivos_select on public.motivos for select to authenticated using (true);
drop policy if exists motivos_insert on public.motivos;
create policy motivos_insert on public.motivos for insert to authenticated with check (public.is_admin());
drop policy if exists motivos_update on public.motivos;
create policy motivos_update on public.motivos for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists veiculos_select on public.veiculos;
create policy veiculos_select on public.veiculos for select to authenticated using (true);
drop policy if exists veiculos_insert on public.veiculos;
create policy veiculos_insert on public.veiculos for insert to authenticated with check (public.is_admin());
drop policy if exists veiculos_update on public.veiculos;
create policy veiculos_update on public.veiculos for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Manutenção: colaborador vê/lança o seu; staff vê tudo e também lança
drop policy if exists manutencoes_select on public.manutencoes;
create policy manutencoes_select on public.manutencoes
  for select to authenticated using (user_id = auth.uid() or public.is_staff());
drop policy if exists manutencoes_insert on public.manutencoes;
create policy manutencoes_insert on public.manutencoes
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists manutencoes_update on public.manutencoes;
create policy manutencoes_update on public.manutencoes
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists manutencoes_delete on public.manutencoes;
create policy manutencoes_delete on public.manutencoes
  for delete to authenticated using (user_id = auth.uid());

-- 7) Situação das manutenções por veículo (todos veem os alertas)
-- Uma linha por veículo + tipo de serviço (a última de cada tipo).
create or replace function public.status_manutencao()
returns table (veiculo text, placa text, km_atual integer, tipo text, ultima_data date,
               proxima_km integer, proxima_data date)
language sql security definer stable set search_path = public as $$
  select v.nome, v.placa,
    nullif(greatest(
      coalesce((select x.km_chegada from public.visitas x
                where x.veiculo = v.nome and x.km_chegada > 0
                order by x.data desc, x.created_at desc limit 1), 0),
      coalesce((select y.km from public.manutencoes y
                where y.veiculo = v.nome and y.km > 0
                order by y.data desc, y.created_at desc limit 1), 0)
    ), 0),
    m.tipo, m.data, m.proxima_km, m.proxima_data
  from public.veiculos v
  left join (
    select distinct on (mm.veiculo, mm.tipo) mm.veiculo, mm.tipo, mm.data, mm.proxima_km, mm.proxima_data
    from public.manutencoes mm
    order by mm.veiculo, mm.tipo, mm.data desc, mm.created_at desc
  ) m on m.veiculo = v.nome
  where v.ativo and not v.terceiro
  order by v.nome, m.tipo;
$$;
revoke all on function public.status_manutencao() from public;
grant execute on function public.status_manutencao() to authenticated;

-- 8) Fotos (Storage): bucket privado, uma pasta por usuário --
insert into storage.buckets (id, name, public)
values ('fotos', 'fotos', false)
on conflict (id) do nothing;

drop policy if exists fotos_insert on storage.objects;
create policy fotos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists fotos_select on storage.objects;
create policy fotos_select on storage.objects for select to authenticated
  using (bucket_id = 'fotos' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_staff()));
drop policy if exists fotos_delete on storage.objects;
create policy fotos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = auth.uid()::text);

-- 9) A is_supervisor() da etapa 1 não é mais usada ------------
drop function if exists public.is_supervisor();

-- ============================================================
-- DEPOIS: tornar VOCÊ (administrador) admin — troque o e-mail:
--
--   update public.profiles set role = 'admin', nome = 'David'
--   where id = (select id from auth.users where email = 'SEU_EMAIL');
--
-- O Eliezer continua como supervisor (já está).
-- ============================================================
