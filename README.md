# Visitas e Despesas — Takaara/União (etapa 2)

App no GitHub Pages + Supabase. Perfis: **admin** (David), **supervisor** (Eliezer), **colaborador**.

## Abas
- **Lançar / Meus**: visita com motivo e veículo vindos do cadastro; fotos obrigatórias do hodômetro (saída e chegada) quando há KM; foto da nota opcional; trava de valor (aviso acima de R$ 2.000, bloqueio acima de R$ 20.000 por campo).
- **Manutenção**: todos lançam (com foto da nota); painel de status por veículo (Em dia / Atenção / Vencida).
- **Todos** (supervisor e admin): tudo de todos, filtros, fotos, CSV.
- **Cadastros** (só admin): Colaboradores, Motivos, Veículos.
- **Trocar senha**: botão no topo.

## Como atualizar
1. Supabase → SQL Editor → colar e rodar `supabase/migracao_etapa2.sql` (confirmar o aviso de "destructive").
2. Authentication → Users → criar seu usuário (Auto Confirm) e rodar:
   `update public.profiles set role='admin', nome='David' where id=(select id from auth.users where email='SEU_EMAIL');`
3. No GitHub, enviar `index.html`, `app.js`, `style.css`, `README.md` e a pasta `supabase/` para a raiz. **Não sobrescreva o seu `config.js`.**
4. Novos usuários: aba Cadastros → Colaboradores → "Novo usuário" (rodar antes `supabase/migracao_etapa3_usuarios.sql`). Lá também dá para trocar a senha de qualquer um e excluir quem ainda não tem lançamentos.
