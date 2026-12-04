-- ETAPA 12: histórico do Eliezer (maio a dezembro/2026), vindo da planilha dele, com os nomes de cliente do ERP.
-- Rode DEPOIS das etapas 8 a 11. Pode rodar mais de uma vez: não duplica (confere usuário + data + loja).
-- Importa 154 visitas com custos (maio a novembro) e coloca os 4 dias de dezembro (sem custos ainda) na ESCALA para ele lançar pelo app.
begin;

-- clientes novos que o David indicou (ainda sem código do ERP)
insert into public.clientes (nome, empresa, codigo) values
  ('LEVEMAX SUPERATACADO CHAPADAO DO SUL', null, null),
  ('CARREFOUR RIBEIRAO VIA NORTE', null, null)
on conflict (nome) do nothing;

do $$
declare uid uuid; n_ins int; n_esc int; faltam text;
begin
  select id into uid from public.profiles where nome ilike 'eliezer%' order by created_at limit 1;
  if uid is null then raise exception 'Perfil do Eliezer não encontrado (profiles.nome começando com Eliezer).'; end if;

  -- o histórico não tem foto de comprovante: libera as travas de foto só durante a importação
  alter table public.visitas drop constraint if exists visitas_foto_comb;
  alter table public.visitas drop constraint if exists visitas_foto_ped;
  alter table public.visitas drop constraint if exists visitas_foto_hosp;
  alter table public.visitas drop constraint if exists visitas_foto_outros;
  alter table public.visitas drop constraint if exists visitas_foto_app;
  alter table public.visitas drop constraint if exists visitas_foto_hodometro;

  create temp table _hist (data date, cidade text, loja text, motivo text, acompanhante text, veiculo text, km_saida int, km_chegada int,
    comb numeric, ped numeric, alim numeric, hosp numeric, outros numeric, app numeric, obs text) on commit drop;
  insert into _hist values
('2026-05-02'::date,'São José do Rio Preto - SP','ATACADAO RIO PRETO','M4',null,'VW Saveiro GIC4C43',null,null,0.00,0.00,0.00,0.00,0.00,0.00,'status ok, Somente rotina e prevenção'),
('2026-05-04'::date,'São José do Rio Preto - SP','ATACADAO FALAVINIA','M3',null,'VW Saveiro GIC4C43',null,null,0.00,0.00,0.00,0.00,0.00,0.00,'Dificuldsdres com equipe de promotores "João e Felipe", poblema ainda não resolvido, sera nescessario realizar subistituição'),
('2026-05-05'::date,'Mirassol - SP','PROENCA MIRASSOL 22','M9','Fabio Martins','VW Saveiro GIC4C43',null,null,0.00,0.00,50.00,0.00,0.00,0.00,'Vendedor Marcos(tiririca) pediu para realizar esse trabalho especial em Mirassol'),
('2026-05-06'::date,'Araçatuba - SP','ATACADAO ARACATUBA','M1',null,'VW Saveiro GIC4C43',null,null,0.00,41.40,50.00,0.00,0.00,0.00,'Vendedor Roberto, pediu para ver as condiçoes da loja e como estava a questões das mercadorias'),
('2026-05-07'::date,'Araraquara - SP','ATACADAO ARARAQUARA','M4',null,'Terceiro (viagem dividida)',null,null,0.00,0.00,50.00,0.00,0.00,0.00,'status ok, Somente rotina e prevenção | Os Demais custos não foram descritos, porque foi junto com o Ito Frutas'),
('2026-05-08'::date,'Barretos - SP','ATACADAO BARRETOS','M4',null,'Terceiro (viagem dividida)',null,null,0.00,0.00,50.00,0.00,0.00,0.00,'status ok, Somente rotina e prevenção | Os Demais custos não foram descritos, porque foi junto com o Ito Frutas'),
('2026-05-09'::date,'São José do Rio Preto - SP','ATACADAO RIO PRETO','M4',null,'VW Saveiro GIC4C43',null,null,0.00,0.00,0.00,0.00,0.00,0.00,'status ok, Somente rotina e prevenção'),
('2026-05-11'::date,'São José do Rio Preto - SP','ATACADAO FALAVINIA','M3',null,'VW Saveiro GIC4C43',147485,147553,276.16,0.00,50.00,0.00,70.00,0.00,'Problemas com colaborador Felipe, e João, verificar situação para resolver. | 70,00 reais referente a troca de lâmpada da Saveiro, 2 lâmpadas queimadas.'),
('2026-05-12'::date,'Catanduva - SP','PROENCA CATANDUVA 16','M9','Fabio Martins','VW Saveiro GIC4C43',147553,147709,0.00,39.60,50.00,0.00,0.00,0.00,'Vendedor Marcos(Tiririca), pediu para realizar ação especial e estratégica na loja'),
('2026-05-13'::date,'São José do Rio Preto - SP','ATACADAO FALAVINIA','M6',null,'VW Saveiro GIC4C43',147709,147789,0.00,0.00,0.00,0.00,0.00,0.00,'iniciar novo colaborador, e dispensar colaborador Felipe, que não passou da experiencia'),
('2026-05-14'::date,'Ribeirão Preto - SP','ATACADAO RIBEIRAO PRETO','M6',null,'VW Saveiro GIC4C43',147789,148248,183.64,41.40,50.00,0.00,0.00,0.00,'Buscar novo colaborador para contratação.'),
('2026-05-15'::date,'Monte Aprazível - SP','IVONE 4','M7','Leonardo Jorge','VW Saveiro GIC4C43',148248,148385,221.51,0.00,50.00,0.00,50.00,0.00,'Reinauguração da loja | 50,00 referente a refeição do acompanhante Leonardo'),
('2026-05-16'::date,'Monte Aprazível - SP','IVONE 4','M7',null,'VW Saveiro GIC4C43',148385,148486,0.00,0.00,50.00,0.00,0.00,0.00,'Reinauguração de loja'),
('2026-05-18'::date,'São José do Rio Preto - SP','ATACADAO RIO PRETO','M4',null,null,null,null,0.00,0.00,0.00,0.00,0.00,31.72,'status ok, Somente rotina e prevenção | Ultilizou Uber 31,72 pois, a Saveiro estava em Manutenção'),
('2026-05-19'::date,'Mirassol - SP','PROENCA MIRASSOL 22','M9','Fabio Martins','Fiat Strada',235101,235171,0.00,0.00,50.00,0.00,25.92,0.00,'realizar exposição e montagem na loja. | Ultilizou 25,92 de Uber, para buscar a Strada no o Ceasa.'),
('2026-05-20'::date,'Catanduva - SP','ATACADAO CATANDUVA','M4',null,'VW Saveiro GIC4C43',148486,148633,0.00,39.60,50.00,0.00,0.00,0.00,'status ok, Somente rotina e prevenção'),
('2026-05-21'::date,'Ribeirão Preto - SP','ATACADAO RIBEIRAO PRETO','M6',null,'VW Saveiro GIC4C43',148633,148903,134.60,20.70,50.00,220.00,0.00,0.00,'Realizar integração'),
('2026-05-22'::date,'Ribeirão Preto - SP','ATACADAO RIBEIRAO PRETO','M6',null,'VW Saveiro GIC4C43',148903,149183,0.00,20.70,50.00,0.00,0.00,0.00,'Realizar integração'),
('2026-05-25'::date,'Três Lagoas - MS','ATACADAO TRES LAGOAS','M3',null,'VW Saveiro GIC4C43',149183,149358,212.74,0.00,50.00,181.00,0.00,0.00,'Funcionário Carlos foi acusado por um ato grave na loja, irei verificar se as informações procedem,  solucionar.'),
('2026-05-26'::date,'Três Lagoas - MS','ATACADAO TRES LAGOAS','M3',null,'VW Saveiro GIC4C43',149358,149642,215.02,0.00,50.00,0.00,0.00,0.00,'Funcionário Carlos foi acusado por um ato grave na loja, irei verificar se as informações procedem,  solucionar.'),
('2026-05-27'::date,'Ribeirão Preto - SP','CARREFOUR RIBEIRAO VIA NORTE','M3',null,'VW Saveiro GIC4C43',149642,150068,0.00,41.40,50.00,0.00,0.00,0.00,'Acompanhar a perícia técnica do ex-funcionário José Claudio.'),
('2026-05-28'::date,'Barretos - SP','ATACADAO BARRETOS','M7',null,'VW Saveiro GIC4C43',150068,150293,260.17,0.00,50.00,0.00,0.00,0.00,'montar uma barraca de festa junina.'),
('2026-05-29'::date,'São José do Rio Preto - SP','ATACADAO FALAVINIA','M4',null,'VW Saveiro GIC4C43',150293,150351,0.00,0.00,0.00,0.00,0.00,0.00,'status ok, Somente rotina e prevenção'),
('2026-06-01'::date,'São José do Rio Preto-SP','COMPRE MIX','M4',null,'VW Saveiro GIC4C43',150351,150442,133.67,0.00,0.00,0.00,0.00,0.00,'Visita de rotina'),
('2026-06-02'::date,'São José do Rio Preto-SP','ATACADAO FALAVINIA','M4',null,'VW Saveiro GIC4C43',150442,150498,0.00,0.00,0.00,0.00,0.00,0.00,'Visita de rotina'),
('2026-06-03'::date,'Ribeirão Preto-SP','ATACADAO RIBEIRAO PRETO','M6',null,'VW Saveiro GIC4C43',150498,150909,77.74,112.80,50.00,0.00,0.00,0.00,'Realizar busca para contrataçao de promotor'),
('2026-06-05'::date,'Ribeirão Preto-SP','ATACADAO ARARAQUARA','M4',null,'VW Saveiro GIC4C43',150909,151109,200.02,39.60,50.00,0.00,0.00,0.00,'Visita de rotina'),
('2026-06-09'::date,'Ribeirão Preto-SP','ATACADAO RIBEIRAO PRETO','M7',null,'VW Saveiro GIC4C43',151109,151352,115.00,20.70,50.00,0.00,6.00,0.00,'Montagem sazonal de festa junina | 6,00 referente estacionamento, no centro.'),
('2026-06-10'::date,'Ribeirão Preto-SP','ATACADAO RIBEIRAO PRETO','M7',null,'VW Saveiro GIC4C43',151352,151596,0.00,20.70,50.00,184.00,0.00,0.00,'Montagem sazonal de festa junina'),
('2026-06-11'::date,'Araçatuba-SP','ATACADAO ARACATUBA','M7',null,'VW Saveiro GIC4C43',151596,151906,176.41,21.20,50.00,178.69,0.00,0.00,'Montagem sazonal de festa junina'),
('2026-06-12'::date,'Três Lagoas-MS','ATACADAO TRES LAGOAS','M6',null,'VW Saveiro GIC4C43',151906,152195,212.26,28.50,50.00,0.00,0.00,0.00,'Integração de colaborador'),
('2026-06-13'::date,'São José do Rio Preto-SP','ATACADAO RIO PRETO','M4',null,'VW Saveiro GIC4C43',152195,152251,0.00,0.00,0.00,0.00,0.00,0.00,'Visita de rotina'),
('2026-06-15'::date,'São José do Rio Preto-SP','ATACADAO FALAVINIA','M4',null,'VW Saveiro GIC4C43',152251,152315,0.00,0.00,0.00,0.00,0.00,0.00,'Visita de rotina'),
('2026-06-16'::date,'Três Lagoas-MS','ATACADAO TRES LAGOAS','M4',null,'VW Saveiro GIC4C43',152315,152596,131.54,0.00,50.00,188.79,0.00,0.00,'Visita de rotina, acompanhar chegada de mercadoria de outro fornecedor na loja "MAPE"'),
('2026-06-17'::date,'Três Lagoas-MS','ATACADAO TRES LAGOAS','M4',null,'VW Saveiro GIC4C43',152596,152872,0.00,0.00,50.00,0.00,0.00,0.00,'Visita de rotina, acompanhar chegada de mercadoria de outro fornecedor na loja "MAPE"'),
('2026-06-18'::date,'Araraquara-SP','ATACADAO ARARAQUARA','M7',null,'VW Saveiro GIC4C43',152872,153051,249.76,56.40,50.00,220.19,18.00,0.00,'Montagem sazonal de festa junina | 18,00 parafusos para a barraca de Araraquara, loja estava sem prego martelo'),
('2026-06-19'::date,'Araraquara-SP','ATACADAO ARARAQUARA','M7',null,'VW Saveiro GIC4C43',153051,153231,0.00,56.40,50.00,0.00,0.00,0.00,'Montagem sazonal de festa junina'),
('2026-06-20'::date,'São José do Rio Preto-SP','ATACADAO RIO PRETO','M4',null,'VW Saveiro GIC4C43',153231,153326,221.03,0.00,0.00,0.00,0.00,0.00,'Visita de rotina'),
('2026-06-22'::date,'Catanduva-SP','ATACADAO BARRETOS','M4',null,'VW Saveiro GIC4C43',153326,153439,0.00,39.60,50.00,0.00,0.00,0.00,'Visita de rotina'),
('2026-06-23'::date,'São José do Rio Preto-SP','PROENCA MIRASSOL 22','M9','Fabio Martins','VW Saveiro GIC4C43',153439,153519,0.00,0.00,50.00,0.00,0.00,0.00,'Auditoria e montagem'),
('2026-06-24'::date,'São José do Rio Preto-SP','ATACADAO RIO PRETO','M4',null,'VW Saveiro GIC4C43',153519,153554,110.91,0.00,0.00,0.00,0.00,0.00,'Visita de rotina'),
('2026-06-25'::date,'Barretos-SP','ATACADAO BARRETOS','M4',null,'VW Saveiro GIC4C43',153554,153803,0.00,0.00,50.00,0.00,0.00,0.00,'Visita de rotina'),
('2026-06-26'::date,'São José do Rio Preto-SP','ATACADAO FALAVINIA','M6',null,'VW Saveiro GIC4C43',153803,153876,0.00,0.00,0.00,0.00,0.00,0.00,'Integração de colaborador'),
('2026-06-29'::date,'São José do Rio Preto-SP','ATACADAO FALAVINIA','M4',null,'VW Saveiro GIC4C43',153876,153907,0.00,0.00,0.00,0.00,0.00,0.00,'visita de rotina'),
('2026-06-30'::date,'Ribeirão Preto-SP','ATACADAO VIA NORTE','M3',null,'VW Saveiro GIC4C43',153907,154321,179.78,41.40,50.00,0.00,0.00,0.00,'Audiência do ex-colaborador Paulo'),
('2026-07-01'::date,'São José do Rio Preto - SP','ATACADAO RIO PRETO','M4',null,'VW Saveiro GIC4C43',154321,154352,0.00,0.00,0.00,0.00,0.00,0.00,'Visita de rotina'),
('2026-07-02'::date,'Três Lagoas - MS','ATACADAO TRES LAGOAS','M2',null,'VW Saveiro GIC4C43',154352,154639,198.75,0.00,50.00,191.00,0.00,0.00,'Problemas com mercadorias chegando de fora, acompanhando a loja de perto'),
('2026-07-03'::date,'Três Lagoas - MS','ATACADAO TRES LAGOAS','M2',null,'VW Saveiro GIC4C43',154639,154922,235.13,0.00,50.00,0.00,0.00,0.00,'Problemas com mercadorias chegando de fora, acompanhando a loja de perto'),
('2026-07-06'::date,'Ribeirão Preto - SP','ATACADAO RIBEIRAO PRETO','M4',null,'VW Saveiro GIC4C43',154922,155141,0.00,20.70,50.00,0.00,0.00,0.00,'Acompanhamento diário'),
('2026-07-07'::date,'Ribeirão Preto - SP','ATACADAO VIA NORTE','M4',null,'VW Saveiro GIC4C43',155141,155361,0.00,20.70,50.00,184.00,0.00,0.00,'Acompanhamento diário'),
('2026-07-08'::date,'São José do Rio Preto - SP','ATACADAO RIO PRETO','M4',null,'VW Saveiro GIC4C43',155361,155391,228.01,0.00,0.00,0.00,0.00,0.00,'Acompanhamento diário'),
('2026-07-10'::date,'Araçatuba - SP','ATACADAO ARACATUBA','M3',null,'VW Saveiro GIC4C43',155391,155720,0.00,42.40,50.00,0.00,0.00,0.00,'Funcionario vai sair de férias. tentando arrumar alguém para cobrir os dias.'),
('2026-07-11'::date,'São José do Rio Preto - SP','ATACADAO FALAVINIA','M4',null,'VW Saveiro GIC4C43',155720,155760,0.00,0.00,0.00,0.00,0.00,0.00,'Acompanhamento diário'),
('2026-07-13'::date,'Araçatuba - SP','ATACADAO ARACATUBA','M3',null,'VW Saveiro GIC4C43',155760,155947,187.02,21.20,50.00,0.00,0.00,0.00,'Funcionario vai sair de férias. tentando arrumar alguém para cobrir os dias.'),
('2026-07-14'::date,'Araçatuba - SP','ATACADAO ARACATUBA','M3',null,'VW Saveiro GIC4C43',155947,155962,0.00,0.00,50.00,172.50,0.00,0.00,'Funcionario vai sair de férias. tentando arrumar alguém para cobrir os dias.'),
('2026-07-15'::date,'Araçatuba - SP','ATACADAO ARACATUBA','M3',null,'VW Saveiro GIC4C43',155962,156155,0.00,21.20,50.00,172.50,0.00,0.00,'Funcionario vai sair de férias. tentando arrumar alguém para cobrir os dias.'),
('2026-07-16'::date,'São José do Rio Preto - SP','ATACADAO FALAVINIA','M4',null,'VW Saveiro GIC4C43',156155,156232,199.55,0.00,0.00,0.00,0.00,0.00,'Acompanhamento diário'),
('2026-07-17'::date,'Catanduva - SP','ATACADAO CATANDUVA','M4',null,'VW Saveiro GIC4C43',156232,156411,0.00,39.60,50.00,0.00,0.00,0.00,'Acompanhamento diário'),
('2026-07-20'::date,'Araçatuba - SP','ATACADAO ARACATUBA','M4',null,'VW Saveiro GIC4C43',156411,156780,127.19,42.40,50.00,0.00,0.00,0.00,'Acompanhamento diário'),
('2026-07-21'::date,'Ribeirão Preto - SP','ATACADAO VIA NORTE','M4',null,'VW Saveiro GIC4C43',156780,156991,156.37,20.70,50.00,0.00,0.00,0.00,'Acompanhamento diário'),
('2026-07-22'::date,'Ribeirão Preto - SP','ATACADAO RIBEIRAO PRETO','M4',null,'VW Saveiro GIC4C43',156991,157221,0.00,20.70,50.00,226.00,0.00,0.00,'Acompanhamento diário'),
('2026-07-23'::date,'Mirassol - SP','PROENCA MIRASSOL 22','M7','Fabio Martins','VW Saveiro GIC4C43',157221,157305,231.81,0.00,50.00,0.00,0.00,0.00,'Montagem da loja e estratégia com o cliente'),
('2026-07-24'::date,'Barretos - SP','ATACADAO BARRETOS','M4',null,'VW Saveiro GIC4C43',157305,157568,0.00,0.00,50.00,0.00,0.00,0.00,'Acompanhamento diário'),
('2026-07-27'::date,'Araçatuba - SP','ATACADAO ARACATUBA','M4',null,'VW Saveiro GIC4C43',157568,157940,195.59,42.40,50.00,0.00,0.00,0.00,'loja está com diarista, Segunda feira e dia de retirar e remontar o Hortfrut, bico não tem experiência com montagem, objetivo preparar o Hortfrut, para ele dar o seguimento na semana.'),
('2026-07-28'::date,'Franca - SP','ATACADAO FRANCA - NOVO','M4',null,'VW Saveiro GIC4C43',157940,158265,151.46,40.78,50.00,0.00,0.00,0.00,'Acompanhamento diário | pedágios referentes de franca para Araraquara.'),
('2026-07-29'::date,'Araraquara - SP','ATACADAO ARARAQUARA','M4',null,'VW Saveiro GIC4C43',158265,158540,251.66,53.58,50.00,212.50,0.00,0.00,'Acompanhamento diário'),
('2026-07-30'::date,'Catanduva - SP','PROENCA CATANDUVA 16','M7','Fabio Martins','VW Saveiro GIC4C43',158540,158595,0.00,0.00,50.00,0.00,0.00,0.00,'Montagem da loja e estratégia com o cliente'),
('2026-07-31'::date,'São José do Rio Preto - SP','ATACADAO FALAVINIA','M4',null,'VW Saveiro GIC4C43',158595,158681,0.00,0.00,0.00,0.00,0.00,0.00,'Acompanhamento diário'),
('2026-08-03'::date,'São José do Rio Preto - SP','ATACADAO FALAVINIA','M6',null,'VW Saveiro GIC4C43',158681,158743,0.00,0.00,0.00,0.00,0.00,0.00,'Colocar colaborador novo'),
('2026-08-04'::date,'Catanduva - SP','PROENCA CATANDUVA 16','M7','Fabio Martins','VW Saveiro GIC4C43',158743,158896,252.27,37.62,50.00,0.00,0.00,0.00,'Montar, treinar equipe e potencializar vendas da loja.'),
('2026-08-05'::date,'Araçatuba - SP','ATACADAO ARACATUBA','M4',null,'VW Saveiro GIC4C43',158896,159253,0.00,42.40,50.00,0.00,0.00,0.00,'Acompanhar bico, cobrindo colaboradora Miriã'),
('2026-08-06'::date,'Ilha Solteira - SP','ANA MARIA 3','M7','Outros','VW Saveiro GIC4C43',159253,159570,231.77,0.00,50.00,0.00,39.00,0.00,'Inauguração do novo Supermercado Avenida em Ilha Solteiro, vendedor Marquinho. | 39,00 referente palha comprada para inauguração do supermercado avenida em Ilha Solteira'),
('2026-08-07'::date,'Três Lagoas - MS','ATACADAO TRES LAGOAS','M3',null,'VW Saveiro GIC4C43',159570,159964,254.44,50.00,50.00,354.00,50.00,0.00,'Funcionario pediu contas | valor de hospedagem referente a 2 hospedagens. Eliezer Gustavo dos Santos e Lucas Destefani César Silva Lopes.'),
('2026-08-10'::date,'Barretos - SP','ATACADAO BARRETOS','M4',null,'VW Saveiro GIC4C43',159964,160195,0.00,0.00,50.00,0.00,0.00,0.00,'acompanhar preparação da loja para a fresta do peão.'),
('2026-08-11'::date,'São José do Rio Preto - SP','ATACADAO FALAVINIA','M6',null,'VW Saveiro GIC4C43',160195,160239,0.00,0.00,0.00,0.00,0.00,0.00,'acompanhar inclusão do funcionário Wilian na loja.'),
('2026-08-12'::date,'Araçatuba - SP','ATACADAO ARACATUBA','M7',null,'VW Saveiro GIC4C43',160239,160593,283.09,42.40,50.00,0.00,0.00,0.00,'montagem especial'),
('2026-08-13'::date,'Três Lagoas - MS','ATACADAO TRES LAGOAS','M6',null,'VW Saveiro GIC4C43',160593,160898,175.94,5.40,50.00,0.00,0.00,0.00,'integração de novo colocaborador | pedágio de castilho'),
('2026-08-14'::date,'Três Lagoas - MS','ATACADAO TRES LAGOAS','M6',null,'VW Saveiro GIC4C43',160898,161203,283.42,0.00,50.00,278.75,50.00,0.00,'integração de novo colaborador. | 50,00 referente ao pneu furado.'),
('2026-08-17'::date,'Araçatuba - SP','ATACADAO ARACATUBA','M4',null,'VW Saveiro GIC4C43',161203,161554,0.00,42.40,50.00,0.00,0.00,0.00,'pagar e fechar o último dia do diarista, que cobriu as férias da colaboradora mirian'),
('2026-08-18'::date,'Mirassol - SP','PROENCA MIRASSOL 22','M7','Fabio Martins','VW Saveiro GIC4C43',161554,161612,0.00,0.00,50.00,0.00,0.00,0.00,'Montar, treinar equipe e potencializar vendas da loja.'),
('2026-08-19'::date,'Catanduva - SP','ATACADAO CATANDUVA','M4',null,'VW Saveiro GIC4C43',161612,161768,263.67,37.62,50.00,0.00,0.00,0.00,'visita de acompanhamento de rotina'),
('2026-08-20'::date,'Barretos - SP','ATACADAO BARRETOS','M7',null,'VW Saveiro GIC4C43',161768,161966,0.00,0.00,50.00,0.00,0.00,0.00,'Preparação da loja para festa do peão'),
('2026-08-21'::date,'Barretos - SP','ATACADAO BARRETOS','M7',null,'VW Saveiro GIC4C43',161966,162241,161.59,0.00,50.00,0.00,0.00,0.00,'Preparação da loja para festa do peão'),
('2026-08-24'::date,'Barretos - SP','ATACADAO BARRETOS','M7',null,'VW Saveiro GIC4C43',162241,162480,0.00,0.00,50.00,0.00,0.00,0.00,'Preparação da loja para festa do peão'),
('2026-08-25'::date,'Catanduva - SP','ATACADAO CATANDUVA','M1',null,'VW Saveiro GIC4C43',162480,162631,278.29,37.62,5.00,0.00,0.00,0.00,'loja estourou no balanço, gerente pediu para marcar reunião, para controlar avaria e pedidos.'),
('2026-08-26'::date,'Barretos - SP','ATACADAO BARRETOS','M7',null,'VW Saveiro GIC4C43',162631,162845,0.00,0.00,50.00,0.00,0.00,0.00,'Preparação da loja para festa do peão'),
('2026-08-27'::date,'Ribeirão Preto - SP','ATACADAO VIA NORTE','M3',null,'VW Saveiro GIC4C43',162845,163301,171.34,41.42,50.00,0.00,0.00,0.00,'Realizar desligamento do funcionário Carlos Alberto.'),
('2026-08-28'::date,'Barretos - SP','ATACADAO BARRETOS','M7',null,'VW Saveiro GIC4C43',163301,163536,207.03,0.00,50.00,0.00,0.00,0.00,'Preparação da loja para festa do peão'),
('2026-08-31'::date,'São José do Rio Preto - SP','ATACADAO FALAVINIA','M3',null,'VW Saveiro GIC4C43',163536,163598,0.00,0.00,0.00,0.00,0.00,0.00,'dispensar colaborador Lucas'),
('2026-09-01'::date,'Mirassol - SP','PROENCA MIRASSOL 22','M7','Fabio Martins','VW Saveiro GIC4C43',163598,163683,0.00,0.00,50.00,0.00,0.00,0.00,'Montar, treinar equipe e potencializar vendas da loja.'),
('2026-09-02'::date,'Catanduva - SP','ATACADAO CATANDUVA','M7',null,'VW Saveiro GIC4C43',163683,163905,198.53,37.62,50.00,0.00,0.00,0.00,'Montar, treinar equipe e potencializar vendas da loja.'),
('2026-09-03'::date,'Franca - SP','ATACADAO FRANCA - NOVO','M4',null,'Terceiro (viagem dividida)',null,null,0.00,0.00,50.00,0.00,0.00,0.00,'visitar a loja  de modo de rotina'),
('2026-09-04'::date,'Ribeirão Preto - SP','ATACADAO RIBEIRAO PRETO','M7',null,'Terceiro (viagem dividida)',null,null,0.00,0.00,50.00,216.00,0.00,0.00,'Montar, treinar equipe e potencializar vendas da loja.'),
('2026-09-07'::date,'São José do Rio Preto - SP','ATACADAO FALAVINIA','M4',null,'VW Saveiro GIC4C43',163905,163958,0.00,0.00,0.00,0.00,0.00,0.00,'visitar a loja  de modo de rotina'),
('2026-09-08'::date,'Ribeirão Preto - SP','ATACADAO VIA NORTE','M6',null,'VW Saveiro GIC4C43',163958,164187,155.59,20.71,50.00,0.00,0.00,0.00,'Integração colaborador novo'),
('2026-09-09'::date,'Ribeirão Preto - SP','ATACADAO VIA NORTE','M6',null,'VW Saveiro GIC4C43',164187,164418,0.00,20.71,50.00,212.50,0.00,0.00,'integração colaborador novo'),
('2026-09-10'::date,'Mirassol - SP','PROENCA MIRASSOL 22','M7','Fabio Martins','VW Saveiro GIC4C43',164418,164481,327.17,0.00,50.00,0.00,0.00,0.00,'Montar, treinar equipe e potencializar vendas da loja.'),
('2026-09-11'::date,'São José do Rio Preto - SP','ATACADAO FALAVINIA','M6',null,'VW Saveiro GIC4C43',164481,164562,0.00,0.00,0.00,0.00,0.00,0.00,'integração colaborador novo'),
('2026-09-14'::date,'Araraquara - SP','ATACADAO ARARAQUARA','M3',null,'VW Saveiro GIC4C43',164562,164937,0.00,107.16,50.00,0.00,0.00,0.00,'Colaborador Paulo e Luciano estão tendo confronto, solucionar as tensões.'),
('2026-09-15'::date,'Ribeirão Preto - SP','ATACADAO VIA NORTE','M11',null,'VW Saveiro GIC4C43',164937,165399,250.42,41.42,50.00,0.00,0.00,0.00,'Execução de atividades para o rh. Fazer rescisão e pegar uniformes do funcionário Carlos'),
('2026-09-16'::date,'São José do Rio Preto - SP','ATACADAO RIO PRETO','M6',null,'VW Saveiro GIC4C43',165399,165463,0.00,0.00,0.00,0.00,0.00,0.00,'Integração do colaborador novo, Allyffer'),
('2026-09-17'::date,'Três Lagoas - MS','ATACADAO TRES LAGOAS','M3',null,'VW Saveiro GIC4C43',165463,165749,244.55,0.00,50.00,0.00,0.00,0.00,'Colaboradora Kelly pediu para sair, tentar contratar alguém para reposição'),
('2026-09-18'::date,'Três Lagoas - MS','ATACADAO TRES LAGOAS','M3',null,'VW Saveiro GIC4C43',165749,166064,240.54,0.00,50.00,183.00,0.00,0.00,'Colaboradora Kelly pediu para sair, tentar contratar alguém para reposição'),
('2026-09-21'::date,'São José do Rio Preto - SP','ATACADAO FALAVINIA','M4',null,'VW Saveiro GIC4C43',166064,166122,0.00,0.00,0.00,0.00,0.00,0.00,'visitar a loja  de modo de rotina.'),
('2026-09-22'::date,'Catanduva - SP','ATACADAO CATANDUVA','M8',null,'VW Saveiro GIC4C43',166122,166264,0.00,18.81,50.00,0.00,0.00,0.00,'Novo líder no setor, foi pedido para que o supervisor comparecesse a loja .'),
('2026-09-23'::date,'Araçatuba - SP','ATACADAO ARACATUBA','M8',null,'VW Saveiro GIC4C43',166264,166635,186.55,21.20,50.00,0.00,0.00,0.00,'Foi trocado substituído o gerente comercial da loja, ir conhecer novo gerente.'),
('2026-09-24'::date,'Mirassol - SP','PROENCA MIRASSOL 22','M7','Outros','VW Saveiro GIC4C43',166635,166743,0.00,0.00,50.00,0.00,0.00,0.00,'Montar, treinar equipe e potencializar vendas da loja.'),
('2026-09-25'::date,'Barretos - SP','ATACADAO BARRETOS','M4',null,'VW Saveiro GIC4C43',166743,167015,220.57,0.00,50.00,0.00,0.00,0.00,'visitar a loja  de modo de rotina.'),
('2026-09-28'::date,'Santa Mercedes - SP','SAO JOAO SANTA MERCEDES','M4',null,'VW Saveiro GIC4C43',167015,167409,169.49,12.92,50.00,0.00,0.00,0.00,'M4 São joão Santa Mercedes- Visitar e acompanhar a loja/ M6 Atacadão Falavinia- Itegração novo colaborador. | Motivos na planilha: M4, M6 | Planilha: São João Santa Mercedes, Atacadão Falavina'),
('2026-09-29'::date,'Tupi Paulista - SP','SAO JOAO TUPI PAULISTA','M4',null,'VW Saveiro GIC4C43',167409,167775,262.02,0.00,50.00,188.00,0.00,0.00,'visitar a loja  de modo de rotina. Loja a algum tempo sem visita.'),
('2026-09-30'::date,'Ribeirão Preto - SP','ATACADAO VIA NORTE','M8',null,'VW Saveiro GIC4C43',167775,168205,0.00,41.42,50.00,0.00,0.00,0.00,'Foi trocado substituído o gerente comercial da loja, ir conhecer novo gerente.'),
('2026-10-01'::date,'Catanduva - SP','ATACADAO CATANDUVA','M4',null,'VW Saveiro GIC4C43',168205,168377,270.06,37.62,50.00,0.00,0.00,0.00,'visitar a loja  de modo de rotina.'),
('2026-10-02'::date,'Araraquara - SP','ATACADAO ARARAQUARA','M4',null,'VW Saveiro GIC4C43',168377,168748,0.00,107.16,50.00,50.00,50.00,0.00,'visitar a loja de modo de rotina.'),
('2026-10-05'::date,'São José do Rio Preto - SP','ATACADAO FALAVINIA','M4',null,'VW Saveiro GIC4C43',168748,168796,0.00,0.00,0.00,0.00,0.00,0.00,'visitar a loja  de modo de rotina.'),
('2026-10-06'::date,'Catanduva - SP','PROENCA CATANDUVA 16','M7','Fabio Martins','VW Saveiro GIC4C43',168796,168936,206.19,37.62,50.00,0.00,0.00,0.00,'Montar, treinar equipe e potencializar vendas da loja.'),
('2026-10-07'::date,'Barretos - SP','ATACADAO BARRETOS','M4',null,'VW Saveiro GIC4C43',null,null,50.00,0.00,50.00,0.00,0.00,0.00,'visitar a loja  de modo de rotina. | KM da planilha inconsistente (saída 160936, chegada 169179); KM não importado'),
('2026-10-08'::date,'Araçatuba - SP','ATACADAO ARACATUBA','M4',null,'VW Saveiro GIC4C43',169179,169502,194.70,29.70,50.00,0.00,0.00,0.00,'visitar a loja  de modo de rotina.'),
('2026-10-09'::date,'Três Lagoas - MS','ATACADAO TRES LAGOAS','M4',null,'VW Saveiro GIC4C43',169502,169862,256.87,0.00,50.00,187.00,0.00,0.00,'visitar a loja  de modo de rotina.'),
('2026-10-13'::date,'São José do Rio Preto - SP','ATACADAO FALAVINIA','M4',null,'VW Saveiro GIC4C43',169862,169945,0.00,0.00,0.00,0.00,0.00,0.00,'visitar a loja  de modo de rotina.'),
('2026-10-14'::date,'Pereira Barreto - SP','PROENCA AVENIDA BRASIL 4','M10','Outros','Terceiro (viagem dividida)',null,null,0.00,0.00,50.00,0.00,0.00,0.00,'Ir com o vendedor Marcos leiva para conhecer as lojas. para realizar o trabalho de acompanhamento. | Planilha: Proença Av Brasil, Proença Cyro Maia, Proença Matriz, Proença Av Atlântica'),
('2026-10-14'::date,'Pereira Barreto - SP','PROENCA CYRO 3','M10','Outros','Terceiro (viagem dividida)',null,null,0.00,0.00,0.00,0.00,0.00,0.00,'Ir com o vendedor Marcos leiva para conhecer as lojas. para realizar o trabalho de acompanhamento. | Planilha: Proença Av Brasil, Proença Cyro Maia, Proença Matriz, Proença Av Atlântica | Mesma viagem do dia: custos lançados na primeira loja'),
('2026-10-14'::date,'Pereira Barreto - SP','PROENCA MATRIZ 493','M10','Outros','Terceiro (viagem dividida)',null,null,0.00,0.00,0.00,0.00,0.00,0.00,'Ir com o vendedor Marcos leiva para conhecer as lojas. para realizar o trabalho de acompanhamento. | Planilha: Proença Av Brasil, Proença Cyro Maia, Proença Matriz, Proença Av Atlântica | Mesma viagem do dia: custos lançados na primeira loja'),
('2026-10-14'::date,'Pereira Barreto - SP','PROENCA AVENIDA ATLANTICA 7','M10','Outros','Terceiro (viagem dividida)',null,null,0.00,0.00,0.00,0.00,0.00,0.00,'Ir com o vendedor Marcos leiva para conhecer as lojas. para realizar o trabalho de acompanhamento. | Planilha: Proença Av Brasil, Proença Cyro Maia, Proença Matriz, Proença Av Atlântica | Mesma viagem do dia: custos lançados na primeira loja'),
('2026-10-15'::date,'Ribeirão Preto - SP','ATACADAO VIA NORTE','M4',null,'VW Saveiro GIC4C43',169945,170197,134.67,20.71,50.00,0.00,0.00,0.00,'visitar a loja  de modo de rotina.'),
('2026-10-16'::date,'Ribeirão Preto - SP','ATACADAO RIBEIRAO PRETO','M4',null,'VW Saveiro GIC4C43',170197,170436,0.00,20.71,50.00,220.00,0.00,0.00,'visitar a loja  de modo de rotina.'),
('2026-10-19'::date,'Pereira Barreto - SP','PROENCA LJ 20','M7',null,'VW Saveiro GIC4C43',170436,170853,233.11,0.00,50.00,0.00,0.00,0.00,'Montar, treinar equipe e potencializar vendas da loja.'),
('2026-10-20'::date,'Mirassol - SP','PROENCA MIRASSOL 22','M7','Fabio Martins','VW Saveiro GIC4C43',170853,170927,0.00,0.00,50.00,0.00,0.00,0.00,'Montar, treinar equipe e potencializar vendas da loja.'),
('2026-10-21'::date,'Franca - SP','ATACADAO FRANCA - NOVO','M4',null,'VW Saveiro GIC4C43',170927,171430,213.62,0.00,50.00,0.00,0.00,0.00,'visitar a loja  de modo de rotina.'),
('2026-10-22'::date,'Araçatuba - SP','ATACADAO ARACATUBA','M4',null,'VW Saveiro GIC4C43',171430,171749,241.73,29.70,50.00,0.00,0.00,0.00,'visitar a loja  de modo de rotina.'),
('2026-10-23'::date,'Três Lagoas - MS','ATACADAO TRES LAGOAS','M4',null,'VW Saveiro GIC4C43',171749,172100,239.24,0.00,50.00,205.00,0.00,0.00,'visitar a loja  de modo de rotina.'),
('2026-10-26'::date,'Três Lagoas - MS','ATACADAO TRES LAGOAS','M8','Outros','VW Saveiro GIC4C43',172100,172378,73.93,0.00,50.00,0.00,0.00,0.00,'visitada diretor na loja, viagem acompanhado com o Ito | dividir custos com o Ito fruta. colaborador Willian foi junto.'),
('2026-10-27'::date,'Três Lagoas - MS','ATACADAO TRES LAGOAS','M8','Outros','VW Saveiro GIC4C43',172378,172659,0.00,0.00,50.00,187.00,0.00,0.00,'visita diretor na loja, viagem acompanhado com o ito | dividir custos com o Ito fruta. colaborador Willian foi junto.'),
('2026-10-28'::date,'São José do Rio Preto - SP','ATACADAO FALAVINIA','M4',null,'VW Saveiro GIC4C43',172659,172700,80.00,0.00,0.00,0.00,50.00,0.00,'visitar a loja  de modo de rotina. | 50,00 referente ao uso do Uber, pois a Saveiro foi para manutenção.'),
('2026-10-29'::date,'Mirassol - SP','PROENCA MIRASSOL 22','M7','Fabio Martins','Fiat Strada',245414,245480,279.18,0.00,50.00,0.00,0.00,0.00,'visitar a loja  de modo de rotina.'),
('2026-10-30'::date,'Catanduva - SP','ATACADAO CATANDUVA','M4',null,'Fiat Strada',245480,245665,0.00,39.60,50.00,0.00,0.00,0.00,'visitar a loja  de modo de rotina.'),
('2026-11-03'::date,'Araçatuba - SP','ATACADAO ARACATUBA','M4','Outros','Fiat Strada',245665,246057,0.00,0.00,50.00,0.00,39.00,0.00,'visitar a loja  de modo de rotina. | 39,00 R$ referente ao almoço colaborador Natan.'),
('2026-11-04'::date,'Barretos - SP','ATACADAO BARRETOS','M4','Outros','Fiat Strada',246057,246292,295.54,0.00,50.00,0.00,53.98,0.00,'visitar a loja  de modo de rotina. | 53,98 R$ Referente ao almoço, água e café da manhã colaborador Natan.'),
('2026-11-05'::date,'Franca - SP','ATACADAO FRANCA - NOVO','M4','Outros','VW Saveiro GIC4C43',172757,173077,250.81,41.70,50.00,0.00,85.38,0.00,'visitar a loja  de modo de rotina. | 85,38 R$ Referente ao Almoço, janta, café da manhã e águas do colaborador Natãn.'),
('2026-11-06'::date,'Araraquara - SP','ATACADAO ARARAQUARA','M4','Outros','VW Saveiro GIC4C43',173077,173407,224.80,56.40,50.00,200.00,217.00,0.00,'visitar a loja  de modo de rotina. | referente a hospedagem colaborador Natan.'),
('2026-11-09'::date,'São José do Rio Preto - SP','ATACADAO FALAVINIA','M6',null,'VW Saveiro GIC4C43',173407,173506,0.00,0.00,0.00,0.00,0.00,0.00,'integração colaborador novo colaborador'),
('2026-11-10'::date,'São José do Rio Preto - SP','ATACADAO FALAVINIA','M6',null,'VW Saveiro GIC4C43',173506,173593,0.00,0.00,0.00,0.00,0.00,0.00,'integração colaborador novo colaborador'),
('2026-11-11'::date,'Tupi Paulista - SP','SAO JOAO TUPI PAULISTA','M4',null,'VW Saveiro GIC4C43',173593,174224,168.38,0.00,50.00,0.00,0.00,0.00,'visitar a loja  de modo de rotina.'),
('2026-11-12'::date,'Catanduva - SP','PROENCA CATANDUVA 16','M7','Outros','VW Saveiro GIC4C43',174224,174413,226.08,37.62,50.00,0.00,38.00,0.00,'Reinauração da loja. | 38,00 reais referente ao almoço do colaborador Natan.'),
('2026-11-13'::date,'Ribeirão Preto - SP','ATACADAO VIA NORTE','M4',null,'VW Saveiro GIC4C43',174413,174853,160.58,41.42,50.00,0.00,0.00,0.00,'visitar a loja  de modo de rotina.'),
('2026-11-16'::date,'São José do Rio Preto - SP','ATACADAO RIO PRETO','M4',null,'VW Saveiro GIC4C43',174853,174931,230.58,0.00,0.00,0.00,0.00,0.00,'visitar a loja  de modo de rotina.'),
('2026-11-17'::date,'Ribeirão Preto - SP','ATACADAO VIA NORTE','M7','Outros','VW Saveiro GIC4C43',174931,175148,0.00,20.71,96.00,0.00,96.00,0.00,'mudar o layout da loja, a pedido do gerente Samuel | 96,00 Referente a outros é o custo de colaborador Natan.'),
('2026-11-18'::date,'Ribeirão Preto - SP','ATACADAO VIA NORTE','M7','Outros','VW Saveiro GIC4C43',175148,175400,350.85,20.71,38.00,200.00,238.00,0.00,'mudar o layout da loja, a pedido do gerente Samuel | 238,00 referente ao almoço e hospedagem do colaborador Natan. 130,00 reis do combustível foi referente as paletas do parabrisa.'),
('2026-11-19'::date,'Catanduva - SP','ATACADAO CATANDUVA','M4','Outros','VW Saveiro GIC4C43',175400,175590,0.00,37.62,58.00,0.00,58.00,0.00,'visitar a loja  de modo de rotina. | referente aos custos do colaborador Natan.'),
('2026-11-23'::date,'Tupi Paulista - SP','SAO JOAO TUPI PAULISTA','M7','Natan','VW Saveiro GIC4C43',175590,176267,165.88,0.00,96.00,0.00,96.00,0.00,'Mudar layout da loja, loja adiquiriu bancas novas. | outros custos 96,00 referente alimentação colaborador Natan'),
('2026-11-24'::date,'Chapadão do Sul - MS','LEVEMAX SUPERATACADO CHAPADAO DO SUL','M7','Natan','VW Saveiro GIC4C43',176267,176720,268.38,45.37,96.00,0.00,96.00,0.00,'Inauguração Leve Max | outros custos 96,00 referente alimentação colaborador Natan'),
('2026-11-25'::date,'Chapadão do Sul - MS','LEVEMAX SUPERATACADO CHAPADAO DO SUL','M7','Natan','VW Saveiro GIC4C43',176720,176784,0.00,0.00,76.00,172.50,257.50,0.00,'Inauguração Leve Max | outros custos 76,00 referente alimentação e 181,50 de hotel colaborador Natan'),
('2026-11-26'::date,'Chapadão do Sul - MS','LEVEMAX SUPERATACADO CHAPADAO DO SUL','M7','Natan','VW Saveiro GIC4C43',176781,177265,150.00,45.37,58.00,172.50,181.50,0.00,'Inauguração Leve Max | outros custos 58,00 referente alimentação e 181,50 de hotel colaborador Natan'),
('2026-11-27'::date,'São José do Rio Preto - SP','ATACADAO FALAVINIA','M4','Natan','VW Saveiro GIC4C43',177265,177323,258.41,0.00,0.00,0.00,0.00,0.00,'visitar a loja  de modo de rotina.'),
('2026-11-30'::date,'Barretos - SP','ATACADAO BARRETOS','M4','Natan','VW Saveiro GIC4C43',177323,177681,0.00,0.00,58.00,0.00,58.00,0.00,'trocou líder de setor, visitar a loja. | 58,00 referente aos custos colaborador Natan');

  select string_agg(distinct h.loja, ', ') into faltam from _hist h where not exists (select 1 from public.clientes c where c.nome = h.loja);
  if faltam is not null then raise exception 'Cliente(s) fora do cadastro: %', faltam; end if;

  insert into public.visitas (user_id, data, cidade, loja, motivo, acompanhante, veiculo, km_saida, km_chegada, comb, ped, alim, hosp, outros, app, obs)
  select uid, h.data, h.cidade, h.loja, h.motivo, h.acompanhante, h.veiculo, h.km_saida, h.km_chegada, h.comb, h.ped, h.alim, h.hosp, h.outros, h.app, h.obs
  from _hist h
  where not exists (select 1 from public.visitas v where v.user_id = uid and v.data = h.data and v.loja = h.loja);
  get diagnostics n_ins = row_count;

  -- as travas voltam a valer para os lançamentos novos (os importados ficam como estão)
  alter table public.visitas add constraint visitas_foto_comb check (coalesce(comb,0) = 0 or foto_comb is not null) not valid;
  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='visitas' and column_name='ped_forma') then
    alter table public.visitas add constraint visitas_foto_ped check (coalesce(ped,0) = 0 or foto_ped is not null or ped_forma = 'semparar') not valid;
  else
    alter table public.visitas add constraint visitas_foto_ped check (coalesce(ped,0) = 0 or foto_ped is not null) not valid;
  end if;
  alter table public.visitas add constraint visitas_foto_hosp check (coalesce(hosp,0) = 0 or foto_hosp is not null) not valid;
  alter table public.visitas add constraint visitas_foto_outros check (coalesce(outros,0) = 0 or foto_outros is not null) not valid;
  alter table public.visitas add constraint visitas_foto_app check (app = 0 or foto_app is not null) not valid;
  alter table public.visitas add constraint visitas_foto_hodometro check (
    (km_saida is null or foto_km_saida is not null) and (km_chegada is null or foto_km_chegada is not null)) not valid;

  -- dezembro: dias já planejados, ainda sem custos -> vão para a escala
  create temp table _esc (data date, regiao text, cidade text, loja text, motivo text, acompanhante text, obs text) on commit drop;
  insert into _esc values
('2026-12-01'::date,'São José do Rio Preto-SP','São José do Rio Preto - SP','ATACADAO RIO PRETO','M4',null,'visita de modo rotina.'),
('2026-12-02'::date,'São José do Rio Preto-SP','Mirassol - SP','PROENCA MIRASSOL 22','M5','Natan','treinr e montar a loja.'),
('2026-12-03'::date,'Araçatuba-SP','Araçatuba - SP','ATACADAO ARACATUBA','M4','Natan','visita de modo rotina.'),
('2026-12-04'::date,'Três Lagoas-MS','Três Lagoas - MS','ATACADAO TRES LAGOAS','M4','Natan','visita de modo rotina.');
  insert into public.escala (user_id, data, tipo, regiao, cidade, loja, motivo, acompanhante, obs)
  select uid, e.data, 'visita', e.regiao, e.cidade, e.loja, e.motivo, e.acompanhante, e.obs from _esc e
  where not exists (select 1 from public.escala x where x.user_id = uid and x.data = e.data and x.loja = e.loja);
  get diagnostics n_esc = row_count;

  raise notice 'Importadas % visitas e % dias na escala.', n_ins, n_esc;
end $$;

commit;
