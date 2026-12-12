import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

// ---------- utilitários ----------
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = (n) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const milhar = (n) => Number(n || 0).toLocaleString('pt-BR');
const num = (v) => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : 0; };
const intOuNulo = (v) => { const s = String(v).trim(); if (s === '') return null; const n = Number(s); return Number.isFinite(n) ? Math.trunc(n) : NaN; };
const hoje = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const fmtData = (s) => (s ? s.split('-').reverse().join('/') : '');
const msg = (el, tipo, itens) => {
  const lista = [].concat(itens).filter(Boolean);
  el.innerHTML = lista.length ? `<div class="msg ${tipo}">${lista.length > 1 ? '<ul>' + lista.map((i) => `<li>${esc(i)}</li>`).join('') + '</ul>' : esc(lista[0])}</div>` : '';
};
const porCodigo = (a, b) => (num(a.codigo.replace(/\D/g, '')) - num(b.codigo.replace(/\D/g, ''))) || a.codigo.localeCompare(b.codigo);

const TIPOS_MANUT = ['Troca de óleo', 'Pneus', 'Freios', 'Revisão', 'Elétrica', 'Suspensão', 'Funilaria', 'Outro'];
const TIPOS_MOTIVO = ['Corretivo', 'Preventivo', 'RH', 'Desenvolvimento', 'Estratégico', 'Qualidade'];
const OLHO = '<button type="button" class="olho" aria-label="Mostrar senha" data-olho><svg width="22" height="20" viewBox="0 0 24 24" fill="none" stroke="#5b6675" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z"/><circle cx="12" cy="12" r="3"/><line class="risco" x1="3" y1="3" x2="21" y2="21" style="display:none"/></svg></button>';
const PERFIS = { admin: 'Administrador', supervisor: 'Supervisor', colaborador: 'Colaborador', diretoria: 'Diretoria' };
const PROBLEMA = ['M1', 'M2', 'M3']; // visitas por problema: mercadoria, logística, funcionário
const CRITICIDADES = ['Baixo', 'Médio', 'Alto'];
const MAX_KM_DIA = 1000;   // o banco recusa acima disto (maior diária da base: 631 km)
const AVISO_VALOR = 2000;  // acima disto o app pede para conferir
const MAX_VALOR = 20000;   // acima disto o app e o banco recusam
const CUSTOS = { comb: 'Combustível', ped: 'Pedágio', app: 'Carro de aplicativo', onibus: 'Ônibus', alim: 'Alimentação', hosp: 'Hospedagem', outros: 'Outros', ac_alim: 'Acomp. alimentação', ac_hosp: 'Acomp. hospedagem', ac_outros: 'Acomp. outros' };
const ids = { comb: '#f-comb', ped: '#f-ped', app: '#f-app', onibus: '#f-onibus', alim: '#f-alim', hosp: '#f-hosp', outros: '#f-outros', ac_alim: '#f-ac-alim', ac_hosp: '#f-ac-hosp', ac_outros: '#f-ac-outros' };
const SEM_FOTO = ['alim', 'ac_alim']; // alimentação: diária fixa, foto opcional
const pedSemParar = () => num($('#f-ped').value) > 0 && $('#f-ped-forma').value === 'semparar'; // pedágio na tag da empresa: sem comprovante
const semFoto = (k) => SEM_FOTO.includes(k) || (k === 'ped' && pedSemParar());
const FOTOS = [['saida', '#f-foto-saida', '#st-foto-saida', 'foto_km_saida'], ['chegada', '#f-foto-chegada', '#st-foto-chegada', 'foto_km_chegada']];

// ---------- estado ----------
let sb, user = null, perfil = null;
let linhas = [], pessoas = [], motivos = [], veiculos = [], manuts = [], status = [], clientes = [], escala = [], escErro = false;
let escMes = '', escPessoa = '', escRegiao = '', escEditId = null;
let colegas = [], equipe = [], eqErro = false, escModo = 'equipe', eqSemana = '', eqMes = '', eqVista = 'tabela', eqPessoa = '', eqEditId = null;
let acSel = new Set(), acFixos = new Set(), acLegado = null, modoAcomp = false;
const REGIOES = ['São José do Rio Preto-SP', 'Ribeirão Preto-SP', 'Três Lagoas-MS', 'Araçatuba-SP', 'Araraquara-SP', 'Santa Fé do Sul-SP', 'Catanduva-SP', 'Bauru-SP', 'Lins-SP', 'Marilia-SP', 'Frutal-MG', 'Londrina-PR', 'Barretos-SP'];
const DIAS = ['Domingo', 'Segunda - Feira', 'Terça - Feira', 'Quarta - Feira', 'Quinta - Feira', 'Sexta - Feira', 'Sábado'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
let avisoAcomp = '';
let editandoId = null, editFotos = { saida: null, chegada: null, nota: null, custo: {} }, ultimoKm = null, avisosVistos = '';
let editandoAberta = false, usrSenhaId = null, mEditId = null, mFotoAtual = null, cadAba = 'colab';
const isStaff = () => !!perfil && ['admin', 'supervisor', 'diretoria'].includes(perfil.role);
const isDiretoria = () => !!perfil && perfil.role === 'diretoria';
const verRanking = () => !!perfil && (perfil.role === 'diretoria' || perfil.role === 'admin');
const isAdmin = () => !!perfil && perfil.role === 'admin';
const veicInfo = (nome) => veiculos.find((v) => v.nome === nome);
const nomeDe = (id) => pessoas.find((p) => p.id === id)?.nome ?? '—';
const podeLancarOutros = () => !!perfil && ['admin', 'supervisor'].includes(perfil.role); // lança/edita os gastos de um acompanhante no lugar dele
const chaveVisita = (l) => l.data + '|' + String(l.loja || '').trim().replace(/\s+/g, ' ').toUpperCase();
const nVisitas = (rows) => new Set(rows.map(chaveVisita)).size; // a mesma loja no mesmo dia, com acompanhantes, é uma visita só
const fmtIso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const addDias = (isoDia, n) => { const d = new Date(isoDia + 'T12:00:00'); d.setDate(d.getDate() + n); return fmtIso(d); };
const segDe = (isoDia) => addDias(isoDia, -((new Date(isoDia + 'T12:00:00').getDay() + 6) % 7));
const DIA_CURTO = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

// ---------- inicialização ----------
const placeholder = !SUPABASE_URL || SUPABASE_URL.startsWith('COLE_') || !SUPABASE_ANON_KEY || SUPABASE_ANON_KEY.startsWith('COLE_');
if (placeholder) {
  $('#setup').classList.remove('hide');
} else {
  sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  iniciar();
}

async function iniciar() {
  $('#mf-tipo').innerHTML = TIPOS_MANUT.map((t) => `<option>${esc(t)}</option>`).join('');
  ligarEventos();
  const { data } = await sb.auth.getSession();
  await aplicarSessao(data.session);
  sb.auth.onAuthStateChange((_ev, session) => { if ((session?.user?.id ?? null) !== (user?.id ?? null)) aplicarSessao(session); });
}

async function aplicarSessao(session) {
  user = session?.user ?? null;
  if (!user) {
    perfil = null; linhas = []; manuts = [];
    $('#app').classList.add('hide');
    $('#login').classList.remove('hide');
    return;
  }
  const { data: p, error } = await sb.from('profiles').select('id,nome,role,ativo,email').eq('id', user.id).maybeSingle();
  if (error || !p || !p.ativo) {
    await sb.auth.signOut();
    msg($('#l-msg'), 'erro', 'Usuário sem acesso. Fale com o administrador.');
    return;
  }
  perfil = p;
  $('#login').classList.add('hide');
  $('#app').classList.remove('hide');
  $('#h-nome').textContent = perfil.nome;
  $('#h-role').textContent = PERFIS[perfil.role] || perfil.role;
  $('#tab-todos').classList.toggle('hide', !isStaff());
  $('#r-pessoa').parentElement.classList.toggle('hide', !isStaff());
  $('#r-pessoas').closest('.card').classList.toggle('hide', !isStaff());
  $('#tab-cad').classList.toggle('hide', !isAdmin());
  $('#tab-rank').classList.toggle('hide', !verRanking());
  escMes = hoje().slice(0, 7); escPessoa = ''; escModo = 'equipe'; eqSemana = segDe(hoje()); eqMes = hoje().slice(0, 7);
  ['lancar', 'meus', 'manut'].forEach((t) => $('#tab-' + t).classList.toggle('hide', isDiretoria()));
  await carregar();
  novoFormulario();
  novaManutencao();
  abrirAba(isDiretoria() ? 'rank' : 'lancar');
}

async function carregar() {
  const [v, m, ve, mt, st, pe, cl, es, eq, co] = await Promise.all([
    sb.from('visitas').select('*').order('data', { ascending: false }).order('created_at', { ascending: false }).limit(2000),
    sb.from('motivos').select('*'),
    sb.from('veiculos').select('*').order('nome'),
    sb.from('manutencoes').select('*').order('data', { ascending: false }).order('created_at', { ascending: false }).limit(1000),
    sb.rpc('status_manutencao'),
    sb.from('profiles').select('id,nome,role,ativo,email').order('nome'),
    sb.from('clientes').select('*').order('nome').limit(5000),
    sb.from('escala').select('*').order('data').limit(5000),
    sb.from('escala_equipe').select('*').order('data').limit(10000),
    sb.rpc('colegas'),
  ]);
  const falha = [v, m, ve, mt, st, pe, cl].find((r) => r.error);
  if (falha) { alert('Erro ao carregar: ' + falha.error.message); return; }
  linhas = v.data || []; motivos = (m.data || []).sort(porCodigo); veiculos = ve.data || [];
  manuts = mt.data || []; status = st.data || []; pessoas = pe.data || []; clientes = cl.data || [];
  escErro = !!es.error; escala = es.error ? [] : (es.data || []);
  eqErro = !!eq.error; equipe = eq.error ? [] : (eq.data || []);
  colegas = co.error ? [] : (co.data || []);
  preencherSelects();
  montarFiltroPessoas();
  montarFiltrosRel();
  $('#lojas-lista').innerHTML = clientes.filter((c) => c.ativo).map((c) => `<option value="${esc(c.nome)}">`).join('');
  renderMeus(); renderPend(); renderTodos(); renderRank(); renderEsc(); renderEquipe(); renderStatus(); renderManuts(); renderRel();
  if (isAdmin()) renderCad();
}

function preencherSelects(extraMotivo, extraVeiculo) {
  const mAtual = extraMotivo ?? $('#f-motivo').value, vAtual = extraVeiculo ?? $('#f-veiculo').value, mvAtual = $('#mf-veiculo').value;
  $('#f-motivo').innerHTML = '<option value="">Escolha…</option>' + motivos.filter((m) => m.ativo || m.codigo === mAtual).map((m) => `<option value="${esc(m.codigo)}">${esc(m.codigo)} — ${esc(m.nome)}</option>`).join('');
  $('#f-motivo').value = mAtual;
  $('#f-veiculo').innerHTML = '<option value="">Escolha…</option>' + veiculos.filter((v) => v.ativo || v.nome === vAtual).map((v) => `<option>${esc(v.nome)}</option>`).join('');
  $('#f-veiculo').value = vAtual;
  $('#mf-veiculo').innerHTML = '<option value="">Escolha…</option>' + veiculos.filter((v) => !v.terceiro && (v.ativo || v.nome === mvAtual)).map((v) => `<option>${esc(v.nome)}</option>`).join('');
  $('#mf-veiculo').value = mvAtual;
}
function montarFiltroPessoas() {
  const atual = $('#t-pessoa').value;
  $('#t-pessoa').innerHTML = '<option value="">Todos</option>' + pessoas.map((p) => `<option value="${p.id}">${esc(p.nome)}</option>`).join('');
  $('#t-pessoa').value = atual;
}

// ---------- eventos ----------
function ligarEventos() {
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-olho]'); if (!b) return; const i = b.parentNode.querySelector('input'), v = i.type === 'password'; i.type = v ? 'text' : 'password'; b.querySelector('.risco').style.display = v ? 'block' : 'none'; });
  $('#login-form').addEventListener('submit', entrar);
  $('#h-sair').addEventListener('click', () => sb.auth.signOut());
  $('#h-senha').addEventListener('click', () => { $('#senha-form').reset(); $('#s-msg').innerHTML = ''; $('#dlg-senha').classList.remove('hide'); });
  $('#s-cancelar').addEventListener('click', () => $('#dlg-senha').classList.add('hide'));
  $('#senha-form').addEventListener('submit', trocarSenha);
  document.querySelectorAll('#nav button').forEach((b) => b.addEventListener('click', () => abrirAba(b.dataset.tab)));
  $('#lb-fechar').addEventListener('click', () => $('#lightbox').classList.add('hide'));

  $('#f').addEventListener('submit', (e) => salvar(e, false));
  $('#f-parcial').addEventListener('click', () => salvar(null, true));
  $('#f-cancelar').addEventListener('click', () => { novoFormulario(); $('#f-msg').innerHTML = ''; });
  $('#f-veiculo').addEventListener('change', aoTrocarVeiculo);
  document.querySelectorAll('#f input, #f select, #f textarea').forEach((el) => el.addEventListener('input', () => { atualizarTotal(); atualizarHintsFotos(); avisosVistos = ''; $('#f-salvar').textContent = editandoId ? 'Salvar alterações' : 'Salvar visita'; }));

  $('#mf').addEventListener('submit', salvarManut);
  $('#mf-cancelar').addEventListener('click', () => { novaManutencao(); $('#mf-msg').innerHTML = ''; });
  $('#mf-veiculo').addEventListener('change', async () => {
    const v = $('#mf-veiculo').value;
    if (!v || mEditId || $('#mf-km').value) return;
    const { data } = await sb.rpc('ultimo_km', { p_veiculo: v });
    if (data) $('#mf-km').value = data;
  });
  $('#mf-foto').addEventListener('change', () => { $('#st-mf-foto').textContent = $('#mf-foto').files[0] ? 'Anexo selecionado ✓' : (mFotoAtual ? 'Anexo já enviado ✓ (escolha outro para trocar)' : ''); });

  ['#t-de', '#t-ate', '#t-pessoa', '#t-busca'].forEach((s) => $(s).addEventListener('input', renderTodos));
  ['#k-de', '#k-ate', '#k-busca', '#k-ord'].forEach((s) => $(s).addEventListener('input', renderRank));
  $('#k-csv').addEventListener('click', baixarRankCsv);
  $('#esc-modo').addEventListener('click', (e) => { const b = e.target.closest('[data-modo]'); if (b) { escModo = b.dataset.modo; renderEquipe(); } });
  $('#q-ant').addEventListener('click', () => { eqSemana = addDias(eqSemana, -7); renderEquipe(); });
  $('#q-prox').addEventListener('click', () => { eqSemana = addDias(eqSemana, 7); renderEquipe(); });
  $('#q-mant').addEventListener('click', () => mudaMesEq(-1));
  $('#q-mprox').addEventListener('click', () => mudaMesEq(1));
  $('#q-copiar').addEventListener('click', copiarSemanaEq);
  $('#q-print').addEventListener('click', () => window.print());
  $('#q-vista').addEventListener('click', (e) => { const b = e.target.closest('[data-vista]'); if (b) { eqVista = b.dataset.vista; renderEquipe(); } });
  $('#q-pessoa').addEventListener('input', (e) => { eqPessoa = e.target.value; renderEquipe(); });
  $('#q-tab').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || !isStaff()) return;
    if (b.dataset.eqAdd) abrirEq(null, b.dataset.eqAdd);
    else if (b.dataset.eqEd) abrirEq(equipe.find((r) => r.id === b.dataset.eqEd), null);
  });
  $('#q-tabela').addEventListener('click', (e) => {
    const b = e.target.closest('[data-q]'); if (!b || !isStaff()) return;
    const [uid, d] = b.dataset.q.split('|'); eqPessoa = uid; eqMes = d.slice(0, 7); eqVista = 'tabela'; renderEquipe();
    document.querySelector(`#q-tab tr[data-dia="${d}"]`)?.scrollIntoView({ block: 'center' });
  });
  $('#eq-form').addEventListener('submit', salvarEq);
  $('#eq-tipo').addEventListener('input', aplicarTipoEq);
  $('#eq-del').addEventListener('click', excluirEq);
  $('#eq-cancelar').addEventListener('click', () => $('#dlg-eq').classList.add('hide'));
  $('#f-acomp-livre').addEventListener('input', atualizarAcLivre);
  ['#f-ac-alim', '#f-ac-hosp', '#f-ac-outros'].forEach((s) => $(s).addEventListener('input', atualizarAcLivre));
  $('#f-acomp-lista').addEventListener('change', (e) => { const c = e.target.closest('[data-ac]'); if (!c) return; if (c.checked) acSel.add(c.dataset.ac); else acSel.delete(c.dataset.ac); renderAcompLista(); });
  $('#e-ant').addEventListener('click', () => mudaMes(-1));
  $('#e-prox').addEventListener('click', () => mudaMes(1));
  $('#e-pessoa').addEventListener('input', (e) => { escPessoa = e.target.value; renderEsc(); });
  $('#e-regiao').addEventListener('input', (e) => { escRegiao = e.target.value; renderEsc(); });
  $('#e-print').addEventListener('click', () => window.print());
  $('#e-tabela').addEventListener('click', aoClicarEsc);
  $('#esc-form').addEventListener('submit', salvarEsc);
  $('#es-tipo').addEventListener('input', aplicarTipoEsc);
  $('#es-cancelar').addEventListener('click', () => $('#dlg-esc').classList.add('hide'));
  $('#es-del').addEventListener('click', excluirEsc);
  $('#k-print').addEventListener('click', () => window.print());
  $('#t-csv').addEventListener('click', baixarCsv);
  ['#r-de', '#r-ate', '#r-pessoa', '#r-veic', '#r-cat', '#r-motivo'].forEach((s) => $(s).addEventListener('input', renderRel));
  document.querySelectorAll('[data-rp]').forEach((b) => b.addEventListener('click', () => periodoRel(b.dataset.rp)));
  $('#r-print').addEventListener('click', () => window.print());

  for (const c of ['#m-lista', '#t-tabela', '#mt-lista', '#f-pend']) $(c).addEventListener('click', aoClicarLista);
  $('#cad-nav').addEventListener('click', (e) => { const b = e.target.closest('[data-cad]'); if (b) { cadAba = b.dataset.cad; $('#cad-msg').innerHTML = ''; renderCad(); } });
  $('#cad-corpo').addEventListener('click', aoClicarCad);
  $('#us-cancelar').addEventListener('click', () => $('#dlg-usr-senha').classList.add('hide'));
  $('#usr-senha-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const nova = $('#us-nova').value;
    if (nova.length < 8) { msg($('#us-msg'), 'erro', 'A senha precisa ter pelo menos 8 caracteres.'); return; }
    $('#us-ok').disabled = true;
    const { error } = await sb.rpc('admin_trocar_senha', { p_id: usrSenhaId, p_senha: nova });
    $('#us-ok').disabled = false;
    if (error) { msg($('#us-msg'), 'erro', 'Não foi possível trocar: ' + error.message); return; }
    msg($('#us-msg'), 'ok', 'Senha alterada. Informe a nova senha ao usuário.');
    setTimeout(() => $('#dlg-usr-senha').classList.add('hide'), 1500);
  });
}

function abrirAba(nome) {
  for (const t of ['lancar', 'esc', 'meus', 'manut', 'todos', 'rank', 'rel', 'cad']) $('#v-' + t).classList.toggle('hide', t !== nome);
  document.querySelectorAll('#nav button').forEach((b) => b.classList.toggle('on', b.dataset.tab === nome));
  window.scrollTo(0, 0);
}

// ---------- login e senha ----------
async function entrar(e) {
  e.preventDefault();
  const btn = $('#l-btn'); btn.disabled = true; $('#l-msg').innerHTML = '';
  const { error } = await sb.auth.signInWithPassword({ email: $('#l-email').value.trim(), password: $('#l-senha').value });
  btn.disabled = false;
  if (error) msg($('#l-msg'), 'erro', 'E-mail ou senha incorretos.');
}

async function trocarSenha(e) {
  e.preventDefault();
  const nova = $('#s-nova').value;
  if (nova.length < 8) { msg($('#s-msg'), 'erro', 'A senha precisa ter pelo menos 8 caracteres.'); return; }
  if (nova !== $('#s-conf').value) { msg($('#s-msg'), 'erro', 'As duas senhas não são iguais.'); return; }
  $('#s-ok').disabled = true;
  const { error } = await sb.auth.updateUser({ password: nova });
  $('#s-ok').disabled = false;
  if (error) { msg($('#s-msg'), 'erro', 'Não foi possível trocar: ' + error.message); return; }
  msg($('#s-msg'), 'ok', 'Senha alterada.');
  setTimeout(() => $('#dlg-senha').classList.add('hide'), 1200);
}

// ---------- fotos ----------
async function comprimir(file) {
  let img;
  try { img = await createImageBitmap(file); }
  catch { img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Arquivo não é uma imagem válida')); i.src = URL.createObjectURL(file); }); }
  const w = img.width || img.naturalWidth, h = img.height || img.naturalHeight;
  const k = Math.min(1, 1280 / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('Falha ao processar a foto'))), 'image/jpeg', 0.72));
}
const ehPdf = (f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name || '');
async function enviarFoto(file, aceitaPdf = false) {
  let blob, ext = 'jpg', tipo = 'image/jpeg';
  if (ehPdf(file)) {
    if (!aceitaPdf) throw new Error('Este campo aceita só foto.');
    if (file.size > 10 * 1024 * 1024) throw new Error('PDF muito grande (máximo 10 MB).');
    blob = file; ext = 'pdf'; tipo = 'application/pdf';
  } else blob = await comprimir(file);
  const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
  const { error } = await sb.storage.from('fotos').upload(path, blob, { contentType: tipo });
  if (error) throw error;
  return path;
}
async function mostrarFotos(lista) {
  lista = lista.filter((x) => x.path);
  if (!lista.length) return;
  $('#lb-corpo').innerHTML = '<div class="cap">Carregando…</div>';
  $('#lightbox').classList.remove('hide');
  const { data, error } = await sb.storage.from('fotos').createSignedUrls(lista.map((x) => x.path), 600);
  if (error) { $('#lb-corpo').innerHTML = `<div class="cap">Não foi possível abrir: ${esc(error.message)}</div>`; return; }
  $('#lb-corpo').innerHTML = data.map((d, i) => `<div class="cap">${esc(lista[i].rotulo)}</div>` + (d.signedUrl ? (/\.pdf$/i.test(lista[i].path) ? `<a class="btn pdf-abrir" href="${esc(d.signedUrl)}" target="_blank" rel="noopener">Abrir PDF</a>` : `<img src="${esc(d.signedUrl)}" alt="${esc(lista[i].rotulo)}">`) : '<div class="cap">Arquivo indisponível</div>')).join('');
}
const fotosVisita = (l) => [{ rotulo: 'Hodômetro — saída', path: l.foto_km_saida }, { rotulo: 'Hodômetro — chegada', path: l.foto_km_chegada }, { rotulo: 'Nota / comprovante', path: l.foto_nota }, ...Object.keys(CUSTOS).map((k) => ({ rotulo: 'Comprovante — ' + CUSTOS[k], path: l['foto_' + k] }))].filter((x) => x.path);

function aoClicarLista(e) {
  const f = e.target.closest('[data-ft]');
  if (f) { const [tipo, id] = f.dataset.ft.split(':'); const r = tipo === 'v' ? linhas.find((x) => x.id === id) : manuts.find((x) => x.id === id); if (r) mostrarFotos(tipo === 'v' ? fotosVisita(r) : [{ rotulo: 'Nota da manutenção', path: r.foto_nota }]); return; }
  const ed = e.target.closest('[data-ed]'); if (ed) { editar(ed.dataset.ed); return; }
  const ex = e.target.closest('[data-ex]'); if (ex) { excluir(ex.dataset.ex); return; }
  const med = e.target.closest('[data-med]'); if (med) { editarManut(med.dataset.med); return; }
  const mex = e.target.closest('[data-mex]'); if (mex) { excluirManut(mex.dataset.mex); }
}

// ---------- formulário de visita ----------
function atualizarHintsFotos() {
  for (const [k, inp, st] of FOTOS) $(st).textContent = $(inp).files[0] ? 'Foto selecionada ✓' : (editFotos[k] ? 'Foto já enviada ✓ (escolha outra para trocar)' : '');
  for (const [k, sel] of Object.entries(ids)) {
    const tem = num($(sel).value) > 0;
    const sf = k === 'ped' && pedSemParar();
    $('#ff-' + k).classList.toggle('hide', !tem || sf);
    $('#sf-' + k).textContent = !tem ? '' : sf ? 'Sem Parar: não precisa de foto (a diretoria confere na fatura)' : ($('#ff-' + k).files[0] ? ($('#ff-' + k).files[0].name ? 'Anexo: ' + $('#ff-' + k).files[0].name + ' ✓' : 'Anexo selecionado ✓') : (editFotos.custo[k] ? 'Anexo já enviado ✓ (escolha outro para trocar)' : (SEM_FOTO.includes(k) ? 'Anexo opcional (foto ou PDF)' : 'Comprovante obrigatório (foto ou PDF)')));
  }
  $('#f-ped-forma').classList.toggle('hide', !(num($('#f-ped').value) > 0));
  $('#onibus-hint').textContent = num($('#f-onibus').value) > 0 ? 'A passagem é o comprovante. O pedágio do ônibus já está no valor dela: não lance pedágio separado.' : '';
}
function novoFormulario() {
  editandoId = null; editandoAberta = false; ultimoKm = null; avisosVistos = ''; editFotos = { saida: null, chegada: null, nota: null, custo: {} };
  acSel = new Set(); acFixos = new Set(); acLegado = null;
  $('#f').reset();
  preencherSelects('', '');
  $('#f-data').value = hoje();
  $('#f-titulo').textContent = 'Nova visita';
  $('#f-salvar').textContent = 'Salvar visita';
  $('#f-cancelar').classList.add('hide');
  $('#km-hint').textContent = '';
  aplicarModoForm(null); renderAcompLista();
  aplicarVeiculoUI(); atualizarHintsFotos(); atualizarTotal();
}
function aplicarModoForm(l) {
  const comp = !!l?.origem_id; modoAcomp = comp;
  for (const s of ['#bloco-veic', '#cx-comb', '#cx-ped', '#bloco-acomp', '#bloco-crit']) $(s).classList.toggle('hide', comp);
  for (const s of ['#f-data', '#f-motivo', '#f-loja', '#f-cidade']) $(s).disabled = comp;
  atualizarAcLivre();
  const info = $('#f-modo-ac'); info.classList.toggle('hide', !comp);
  info.textContent = comp ? `Visita com ${l.acompanhante || 'um colega'}${l.ac_pendente ? ' — falta lançar os gastos' : ''}. Lance só os gastos de quem acompanhou; data, loja e carro são da visita de quem lançou.${l.user_id !== user.id ? ' (Lançando por ' + nomeDe(l.user_id) + ')' : ''}` : '';
}
function atualizarAcLivre() {
  const tem = !modoAcomp && ($('#f-acomp-livre').value.trim() !== '' || ['#f-ac-alim', '#f-ac-hosp', '#f-ac-outros'].some((s) => num($(s).value) > 0));
  $('#bloco-ac-legado').classList.toggle('hide', !tem);
}
function renderAcompLista() {
  const box = $('#f-acomp-lista');
  box.innerHTML = colegas.length ? colegas.map((c) => `<label class="chk${acSel.has(c.id) ? ' on' : ''}"><input type="checkbox" data-ac="${c.id}"${acSel.has(c.id) ? ' checked' : ''}${acFixos.has(c.id) ? ' disabled' : ''}> ${esc(c.nome)}${acFixos.has(c.id) ? ' (já lançou)' : ''}</label>`).join('') : '<span class="hint">Nenhum colega cadastrado.</span>';
}
function ehTerceiro() { return !!veicInfo($('#f-veiculo').value)?.terceiro; }
function aplicarVeiculoUI() {
  const t = ehTerceiro();
  $('#km-bloco').classList.toggle('hide', t);
  $('#f-parcial').classList.toggle('hide', modoAcomp || t || (!!editandoId && !editandoAberta));
  $('#terceiro-hint').classList.toggle('hide', !t);
}
async function aoTrocarVeiculo() {
  aplicarVeiculoUI();
  ultimoKm = null; $('#km-hint').textContent = '';
  const v = $('#f-veiculo').value;
  if (!v || ehTerceiro()) return;
  const { data } = await sb.rpc('ultimo_km', { p_veiculo: v });
  if (data) {
    ultimoKm = data;
    $('#km-hint').textContent = `Última chegada registrada deste veículo: ${milhar(data)} km`;
    if (!$('#f-kmsaida').value && !editandoId) { $('#f-kmsaida').value = data; atualizarTotal(); }
  }
}
const normN = (t) => (t || '').trim().replace(/\s+/g, ' ').toUpperCase();
function lojaOk(nome) {
  const n = normN(nome);
  if (clientes.some((c) => c.ativo && normN(c.nome) === n)) return true;
  return !!editandoId && normN(linhas.find((l) => l.id === editandoId)?.loja) === n; // edição mantém o nome antigo
}
function lerForm() {
  const p = {
    data: $('#f-data').value,
    loja: clientes.find((c) => normN(c.nome) === normN($('#f-loja').value))?.nome || $('#f-loja').value.trim(),
    cidade: $('#f-cidade').value.trim() || null,
    motivo: $('#f-motivo').value,
    acompanhante: modoAcomp ? (linhas.find((x) => x.id === editandoId)?.acompanhante ?? null) : ([...colegas.filter((c) => acSel.has(c.id)).map((c) => c.nome), $('#f-acomp-livre').value.trim()].filter(Boolean).join(', ') || null),
    acomp_externo: modoAcomp ? null : ($('#f-acomp-livre').value.trim() || null),
    veiculo: $('#f-veiculo').value || null,
    km_saida: intOuNulo($('#f-kmsaida').value),
    km_chegada: intOuNulo($('#f-kmchegada').value),
    obs: $('#f-obs').value.trim() || null,
    criticidade: $('#f-crit').value || null,
  };
  for (const [k, sel] of Object.entries(ids)) p[k] = Math.round(num($(sel).value) * 100) / 100;
  p.ped_forma = p.ped > 0 ? ($('#f-ped-forma').value || 'semparar') : null;
  if (ehTerceiro()) { p.km_saida = null; p.km_chegada = null; }
  if (!p.acomp_externo) { p.ac_alim = 0; p.ac_hosp = 0; p.ac_outros = 0; }
  if (modoAcomp) { p.veiculo = null; p.km_saida = null; p.km_chegada = null; p.comb = 0; p.ped = 0; p.ped_forma = null; p.criticidade = null; p.ac_pendente = false; }
  return p;
}
const somaCustos = (p) => Object.keys(ids).reduce((s, k) => s + p[k], 0);
function atualizarTotal() { $('#f-total').textContent = brl(somaCustos(lerForm())); }

function checar(p, parcial = false) {
  const erros = [], avisos = [];
  const total = somaCustos(p);
  if (!p.data) erros.push('Informe a data.');
  else if (p.data > hoje()) erros.push('A data não pode ser futura.');
  if (!p.loja) erros.push('Informe o cliente.');
  else if (!lojaOk(p.loja)) erros.push('Cliente não encontrado na lista. Escolha um da lista ao digitar (se for novo, peça ao David para cadastrar).');
  if (!p.motivo) erros.push('Escolha o motivo.');
  if (!p.veiculo && !modoAcomp) erros.push('Escolha o veículo.');
  for (const [k, sel] of Object.entries(ids)) {
    const v = num($(sel).value);
    if (v < 0) erros.push(`${CUSTOS[k]}: valor não pode ser negativo.`);
    else if (v > MAX_VALOR) erros.push(`${CUSTOS[k]}: ${brl(v)} passa do limite de ${brl(MAX_VALOR)}. Confira o valor.`);
    else if (v > AVISO_VALOR) avisos.push(`${CUSTOS[k]}: ${brl(v)} está alto. Confira.`);
  }
  const s = p.km_saida, c = p.km_chegada;
  if (Number.isNaN(s) || Number.isNaN(c)) erros.push('KM inválido.');
  else if (!modoAcomp && p.veiculo && !ehTerceiro()) {
    if ((s !== null && (s < 0 || s > 999999)) || (c !== null && (c < 0 || c > 999999))) erros.push('KM fora da faixa (máximo 999.999). Confira se não digitou um dígito a mais.');
    else if (parcial) {
      if (s === null) erros.push('Preencha o KM de saída.');
      else if (c !== null) erros.push('Você já preencheu a chegada: use "Salvar visita".');
      else {
        if (!editandoId && ultimoKm !== null && s !== ultimoKm) avisos.push(`A saída (${milhar(s)}) não bate com a última chegada deste veículo (${milhar(ultimoKm)}).`);
        if (!$('#f-foto-saida').files[0] && !editFotos.saida) erros.push('Tire a foto do hodômetro de saída.');
      }
    }
    else if ((s === null) !== (c === null)) erros.push('Preencha o KM de saída e o de chegada.');
    else if (s !== null) {
      if (c < s) erros.push('A chegada não pode ser menor que a saída.');
      else if (c - s > MAX_KM_DIA) erros.push(`${milhar(c - s)} km em um dia passa do limite de ${milhar(MAX_KM_DIA)}. Confira os dois números.`);
      else if (!editandoId && ultimoKm !== null && s !== ultimoKm) avisos.push(`A saída (${milhar(s)}) não bate com a última chegada deste veículo (${milhar(ultimoKm)}).`);
      if (!$('#f-foto-saida').files[0] && !editFotos.saida) erros.push('Tire a foto do hodômetro de saída.');
      if (!$('#f-foto-chegada').files[0] && !editFotos.chegada) erros.push('Tire a foto do hodômetro de chegada.');
    } else if (total > 0) avisos.push('Há custo lançado sem KM.');
  }
  if (!modoAcomp && !p.acomp_externo && ['#f-ac-alim', '#f-ac-hosp', '#f-ac-outros'].some((s) => num($(s).value) > 0)) erros.push('Há gasto de acompanhante, mas o nome dele está vazio.');
  for (const k of Object.keys(ids)) if (!semFoto(k) && p[k] > 0 && !$('#ff-' + k).files[0] && !editFotos.custo[k]) erros.push(`${CUSTOS[k]}: anexe a foto ou o PDF do comprovante.`);
  return { erros, avisos };
}

async function salvar(e, parcial = false) {
  if (e) e.preventDefault();
  const p = lerForm();
  const { erros, avisos } = checar(p, parcial);
  if (erros.length) { msg($('#f-msg'), 'erro', erros); return; }
  const chave = JSON.stringify(avisos);
  if (avisos.length && avisosVistos !== chave) {
    avisosVistos = chave;
    msg($('#f-msg'), 'aviso', [...avisos, parcial ? 'Se estiver certo, toque de novo em "Salvar só o início".' : 'Se estiver certo, toque em "Salvar mesmo assim".']);
    if (!parcial) $('#f-salvar').textContent = 'Salvar mesmo assim';
    return;
  }
  const btn = $('#f-salvar'); btn.disabled = true;
  msg($('#f-msg'), 'aviso', 'Enviando…');
  try {
    const terc = ehTerceiro();
    const fotos = { foto_km_saida: terc ? null : editFotos.saida, foto_km_chegada: terc ? null : editFotos.chegada, foto_nota: editFotos.nota };
    for (const k of Object.keys(ids)) {
      const f = $('#ff-' + k).files[0];
      fotos['foto_' + k] = p[k] > 0 && !(k === 'ped' && pedSemParar()) ? (f ? await enviarFoto(f, true) : editFotos.custo[k] || null) : null;
    }
    for (const [k, inp, , col] of FOTOS) {
      const f = $(inp).files[0];
      if (f && !(terc && k !== 'nota')) fotos[col] = await enviarFoto(f);
    }
    const payload = { ...p, ...fotos };
    const r = editandoId
      ? await sb.from('visitas').update(payload).eq('id', editandoId).select('id')
      : await sb.from('visitas').insert({ ...payload, user_id: user.id }).select('id');
    if (r.error) throw r.error;
    if (!r.data?.length) throw new Error('nada foi alterado (sem permissão?)');
    if (!modoAcomp) {
      const sinc = await sb.rpc('sincronizar_acompanhantes', { p_visita: r.data[0].id, p_users: [...acSel] });
      if (sinc.error) avisoAcomp = 'A visita foi salva, mas os acompanhantes não foram atualizados: ' + sinc.error.message;
    }
  } catch (err) {
    btn.disabled = false;
    msg($('#f-msg'), 'erro', 'Não salvou: ' + (err.message || err));
    return;
  }
  btn.disabled = false;
  const foiEdicao = !!editandoId, eraAberta = editandoAberta, eraAcomp = modoAcomp, comAc = acSel.size;
  await carregar();
  novoFormulario();
  if (avisoAcomp) { msg($('#f-msg'), 'erro', avisoAcomp); avisoAcomp = ''; return; }
  msg($('#f-msg'), 'ok', eraAcomp ? 'Gastos salvos.' : (!foiEdicao && comAc) ? `Visita salva. ${comAc === 1 ? 'O acompanhante foi avisado' : 'Os acompanhantes foram avisados'} para lançar os gastos.` :  parcial ? 'Início da viagem salvo. Quando chegar, abra "Meus" e toque em Finalizar.' : foiEdicao ? (eraAberta ? 'Viagem finalizada.' : 'Alterações salvas.') : 'Visita salva.');
}

async function editar(id) {
  const l = linhas.find((x) => x.id === id && (x.user_id === user.id || (x.origem_id && podeLancarOutros())));
  if (!l) return;
  let acs = [];
  if (!l.origem_id) { const r = await sb.rpc('acompanhantes_da_visita', { p_visita: id }); acs = r.data || []; }
  editandoId = id; avisosVistos = ''; ultimoKm = null; editandoAberta = !!l.km_saida && l.km_chegada == null && !veicInfo(l.veiculo)?.terceiro;
  editFotos = { saida: l.foto_km_saida, chegada: l.foto_km_chegada, nota: l.foto_nota, custo: Object.fromEntries(Object.keys(ids).map((k) => [k, l['foto_' + k]])) };
  $('#f').reset();
  preencherSelects(l.motivo, l.veiculo ?? '');
  $('#f-data').value = l.data; $('#f-loja').value = l.loja; $('#f-cidade').value = l.cidade ?? '';
  $('#f-motivo').value = l.motivo;
  acSel = new Set(acs.map((a) => a.user_id)); acFixos = new Set(acs.filter((a) => !a.pendente).map((a) => a.user_id)); acLegado = null;
  $('#f-acomp-livre').value = l.origem_id ? '' : (l.acomp_externo ?? (acs.length ? '' : (l.acompanhante || '')));
  $('#f-veiculo').value = l.veiculo ?? ''; $('#f-kmsaida').value = l.km_saida ?? ''; $('#f-kmchegada').value = l.km_chegada ?? '';
  for (const [k, sel] of Object.entries(ids)) $(sel).value = Number(l[k]) ? l[k] : '';
  $('#f-obs').value = l.obs ?? ''; $('#f-crit').value = l.criticidade ?? '';
  $('#f-ped-forma').value = l.ped_forma || (Number(l.ped) > 0 && !l.foto_ped ? 'semparar' : (l.foto_ped ? 'dinheiro' : 'semparar'));
  aplicarModoForm(l); renderAcompLista(); atualizarAcLivre();
  $('#f-titulo').textContent = l.origem_id ? 'Lançar gastos da visita' : editandoAberta ? 'Finalizar viagem' : 'Editar visita';
  $('#f-salvar').textContent = l.origem_id ? 'Salvar gastos' : editandoAberta ? 'Finalizar e salvar' : 'Salvar alterações';
  $('#f-cancelar').classList.remove('hide');
  $('#f-msg').innerHTML = '';
  aplicarVeiculoUI(); atualizarHintsFotos(); atualizarTotal(); abrirAba('lancar');
}

async function excluir(id) {
  if (!window.confirm('Excluir este lançamento?')) return;
  const { error } = await sb.from('visitas').delete().eq('id', id);
  if (error) { alert('Não excluiu: ' + error.message); return; }
  await carregar();
}

// ---------- meus lançamentos ----------
const aberta = (l) => !!l.km_saida && l.km_chegada == null && !veicInfo(l.veiculo)?.terceiro;
function renderPend() {
  const box = $('#f-pend');
  const pend = isDiretoria() ? [] : linhas.filter((l) => l.user_id === user.id && l.ac_pendente);
  box.classList.toggle('hide', !pend.length);
  box.innerHTML = pend.length ? `<h2>Gastos para lançar (${pend.length})</h2>` + pend.map((l) => `<div class="item"><div class="l1"><span>${fmtData(l.data)} · ${esc(l.loja)}</span></div><div class="l2">Visita com ${esc(l.acompanhante || 'um colega')}. Lance só os seus gastos.</div><div class="acts"><button type="button" data-ed="${l.id}">Lançar meus gastos</button></div></div>`).join('') : '';
}
function renderMeus() {
  const meus = linhas.filter((l) => l.user_id === user.id);
  $('#m-vis').textContent = meus.length;
  $('#m-km').textContent = milhar(meus.reduce((s, l) => s + l.km, 0));
  $('#m-tot').textContent = brl(meus.reduce((s, l) => s + Number(l.total), 0));
  const nomeMotivo = (c) => motivos.find((m) => m.codigo === c)?.nome || '';
  $('#m-lista').innerHTML = meus.length ? meus.map((l) => `
    <div class="item">
      <div class="l1"><span>${fmtData(l.data)} · ${esc(l.loja)}</span><span>${brl(l.total)}</span></div>
      <div class="l2">${aberta(l) ? '<span class="badge at">Em andamento</span> ' : ''}${l.ac_pendente ? '<span class="badge at">Falta lançar seus gastos</span> ' : ''}<span class="tag">${esc(l.motivo)}</span> ${esc(nomeMotivo(l.motivo))}${l.km ? ' · ' + milhar(l.km) + ' km' : ''}${l.acompanhante ? ' · com ' + esc(l.acompanhante) : ''}</div>
      <div class="acts">${fotosVisita(l).length ? `<button type="button" data-ft="v:${l.id}">Fotos</button>` : ''}<button type="button" data-ed="${l.id}">${aberta(l) ? 'Finalizar' : l.ac_pendente ? 'Lançar meus gastos' : 'Editar'}</button>${l.ac_pendente ? '' : `<button type="button" class="del" data-ex="${l.id}">Excluir</button>`}</div>
    </div>`).join('') : '<p class="hint">Nenhum lançamento ainda.</p>';
}

// ---------- aba Visitas: escala do mês ----------
const dowDe = (iso) => new Date(iso + 'T12:00:00').getDay();
const mudaMes = (d) => { const [a, m] = escMes.split('-').map(Number); const x = new Date(a, m - 1 + d, 1); escMes = x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0'); renderEsc(); };
const podeEditarEsc = () => isStaff(); // supervisor, diretoria e administrador editam a escala de qualquer pessoa; colaborador só vê a sua
const classeMotivo = (cod) => {
  const t = motivos.find((m) => m.codigo === cod)?.tipo;
  return { Corretivo: 'd', RH: 'd', Preventivo: 'i', Estratégico: 's', Desenvolvimento: 'w', Qualidade: 'p' }[t] || 'n';
};
const classeLoja = (n) => (/^atacad/i.test(n) ? 's' : /^proen/i.test(n) ? 'w' : 'n');
function rotuloDia(iso, folga) {
  const d = dowDe(iso);
  if (!folga) return DIAS[d];
  return d === 0 ? 'Domingo/Folga' : d === 6 ? 'Sábado/Folga' : 'Feriado/Folga';
}
function renderEsc() {
  if (!perfil) return;
  const sel = $('#e-pessoa');
  const lista = pessoas.filter((p) => p.ativo && p.role !== 'diretoria');
  if (isStaff()) {
    if (!escPessoa || !lista.some((p) => p.id === escPessoa)) escPessoa = (isDiretoria() ? (lista.find((p) => p.role === 'supervisor') || lista[0])?.id : perfil.id) || '';
    sel.innerHTML = lista.map((p) => `<option value="${p.id}">${esc(p.nome)}</option>`).join('');
    sel.value = escPessoa; $('#e-pessoa-box').classList.remove('hide');
  } else { escPessoa = perfil.id; $('#e-pessoa-box').classList.add('hide'); }
  const selR = $('#e-regiao');
  selR.innerHTML = '<option value="">Todas as regiões</option>' + REGIOES.map((x) => `<option>${esc(x)}</option>`).join('');
  selR.value = escRegiao;
  const [ano, mes] = escMes.split('-').map(Number);
  $('#e-mes').textContent = `${MESES[mes - 1]} ${ano}`;
  msg($('#e-aviso'), 'aviso', escErro ? 'A escala ainda não está liberada no banco (falta rodar o SQL da etapa 10). Avise o David.' : '');
  const dias = new Date(ano, mes, 0).getDate();
  const doDia = (iso) => escala.filter((r) => r.user_id === escPessoa && r.data === iso && (!escRegiao || (r.tipo !== 'folga' && r.regiao === escRegiao)));
  const edita = podeEditarEsc(), hj = hoje();
  let plan = 0, folgas = 0, html = '<tr><th>Data</th><th>Dia da semana</th><th>Região</th><th>Cidade</th><th>Loja / Cliente</th><th>Motivo</th><th>Acompanhante</th><th>Observações</th><th class="noprint2"></th></tr>';
  for (let d = 1; d <= dias; d++) {
    const iso = `${ano}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const rows = doDia(iso).sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''));
    const cls = (extra) => [extra, iso === hj ? 'hoje' : ''].filter(Boolean).join(' ');
    if (!rows.length) {
      if (escRegiao) continue;
      const dom = dowDe(iso) === 0; if (dom) folgas++;
      html += `<tr class="${cls(dom ? 'folga' : '')}"><td class="dt">${fmtData(iso)}</td><td><span class="chip dia">${esc(rotuloDia(iso, dom))}</span></td><td colspan="6" class="hint">${dom ? '' : 'A definir'}</td><td class="noprint2">${edita ? `<span class="acts2"><button type="button" data-esc-add="${iso}">Planejar</button></span>` : ''}</td></tr>`;
      continue;
    }
    rows.forEach((r, i) => {
      const folga = r.tipo === 'folga'; if (folga) folgas++; else plan++;
      const lancada = !folga && linhas.some((l) => l.user_id === r.user_id && l.data === r.data && normN(l.loja) === normN(r.loja));
      const podeLancar = !folga && !isDiretoria() && r.user_id === perfil.id && iso <= hj && !lancada;
      const acts = (edita ? `<button type="button" data-esc-ed="${r.id}">Editar</button>${i === rows.length - 1 && !folga ? `<button type="button" data-esc-add="${iso}">+ outra</button>` : ''}` : '') + (podeLancar ? `<button type="button" data-esc-lan="${r.id}">Lançar</button>` : '') + (lancada ? '<span class="chip s">✓ lançada</span>' : '');
      html += folga
        ? `<tr class="${cls('folga')}"><td class="dt">${fmtData(iso)}</td><td><span class="chip dia">${esc(rotuloDia(iso, true))}</span></td><td colspan="6">${esc(r.obs || '')}</td><td class="noprint2"><span class="acts2">${acts}</span></td></tr>`
        : `<tr class="${cls('')}"><td>${i ? '' : fmtData(iso)}</td><td>${i ? '' : `<span class="chip dia">${esc(rotuloDia(iso, false))}</span>`}</td><td>${esc(r.regiao || '')}</td><td>${esc(r.cidade || '')}</td><td><span class="chip ${classeLoja(r.loja || '')}">${esc(r.loja || '')}</span></td><td><span class="chip ${classeMotivo(r.motivo)}">${esc(r.motivo || '')}</span></td><td>${r.acompanhante ? 'SIM (' + esc(r.acompanhante) + ')' : 'NÃO'}</td><td class="obs">${esc(r.obs || '')}</td><td class="noprint2"><span class="acts2">${acts}</span></td></tr>`;
    });
  }
  $('#e-tabela').innerHTML = html;
  $('#e-resumo').textContent = `${plan} visita${plan === 1 ? '' : 's'} planejada${plan === 1 ? '' : 's'} · ${folgas} dia${folgas === 1 ? '' : 's'} de folga` + (escRegiao ? ' · ' + escRegiao : '') + (isStaff() ? ' · ' + nomeDe(escPessoa) : '');
  $('#cidades-lista').innerHTML = [...new Set([...escala.map((r) => r.cidade), ...linhas.map((l) => l.cidade)].filter(Boolean))].sort().map((c) => `<option value="${esc(c)}">`).join('');
}
function abrirEsc(iso, r) {
  escEditId = r?.id || null;
  const reg = $('#es-regiao'); reg.innerHTML = '<option value="">—</option>' + REGIOES.map((x) => `<option>${esc(x)}</option>`).join('');
  $('#es-motivo').innerHTML = '<option value="">Escolha…</option>' + motivos.filter((m) => m.ativo || m.codigo === r?.motivo).map((m) => `<option value="${esc(m.codigo)}">${esc(m.codigo)} — ${esc(m.nome)}</option>`).join('');
  $('#es-data').value = r?.data || iso; $('#es-tipo').value = r?.tipo || 'visita';
  reg.value = r?.regiao || ''; $('#es-cidade').value = r?.cidade || ''; $('#es-loja').value = r?.loja || '';
  $('#es-motivo').value = r?.motivo || ''; $('#es-acomp').value = r?.acompanhante || ''; $('#es-obs').value = r?.obs || '';
  $('#esc-titulo').textContent = r ? 'Editar dia' : 'Planejar visita';
  $('#es-del').classList.toggle('hide', !r); $('#es-msg').innerHTML = '';
  aplicarTipoEsc(); $('#dlg-esc').classList.remove('hide');
}
function aplicarTipoEsc() { $('#es-campos').classList.toggle('hide', $('#es-tipo').value === 'folga'); }
function aoClicarEsc(e) {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.escAdd) abrirEsc(b.dataset.escAdd, null);
  else if (b.dataset.escEd) abrirEsc(null, escala.find((r) => r.id === b.dataset.escEd));
  else if (b.dataset.escLan) {
    const r = escala.find((x) => x.id === b.dataset.escLan); if (!r) return;
    novoFormulario();
    $('#f-data').value = r.data; $('#f-loja').value = r.loja || ''; $('#f-cidade').value = r.cidade || '';
    $('#f-motivo').value = r.motivo || '';
    abrirAba('lancar');
  }
}
async function salvarEsc(e) {
  e.preventDefault();
  const out = $('#es-msg'), tipo = $('#es-tipo').value, data = $('#es-data').value;
  const p = { data, tipo, regiao: null, cidade: null, loja: null, motivo: null, acompanhante: null, obs: $('#es-obs').value.trim() || null };
  const erros = [];
  if (!data) erros.push('Informe a data.');
  if (tipo === 'visita') {
    p.regiao = $('#es-regiao').value || null; p.cidade = $('#es-cidade').value.trim() || null;
    const l = $('#es-loja').value, ach = clientes.find((c) => normN(c.nome) === normN(l));
    const antiga = escEditId ? escala.find((r) => r.id === escEditId)?.loja : null;
    if (!l.trim()) erros.push('Escolha a loja / cliente.');
    else if (ach && ach.ativo) p.loja = ach.nome;
    else if (antiga && normN(antiga) === normN(l)) p.loja = antiga;
    else erros.push('Cliente não encontrado na lista. Escolha um da lista ao digitar.');
    p.motivo = $('#es-motivo').value || null; if (!p.motivo) erros.push('Escolha o motivo.');
    p.acompanhante = $('#es-acomp').value.trim() || null;
  }
  if (erros.length) { msg(out, 'erro', erros); return; }
  const btn = $('#es-ok'); btn.disabled = true;
  const r = escEditId ? await sb.from('escala').update(p).eq('id', escEditId).select() : await sb.from('escala').insert({ ...p, user_id: escPessoa }).select();
  btn.disabled = false;
  if (r.error) { msg(out, 'erro', 'Não salvou: ' + r.error.message); return; }
  if (!r.data?.length) { msg(out, 'erro', 'Nada foi alterado (sem permissão?).'); return; }
  $('#dlg-esc').classList.add('hide');
  await carregar();
}
async function excluirEsc() {
  if (!escEditId || !window.confirm('Excluir este dia da escala?')) return;
  const { error } = await sb.from('escala').delete().eq('id', escEditId);
  if (error) { msg($('#es-msg'), 'erro', 'Não excluiu: ' + error.message); return; }
  $('#dlg-esc').classList.add('hide');
  await carregar();
}

// ---------- aba Visitas > Equipe: escala dos colaboradores (mesmo formato da escala do Eliezer) ----------
const TIPO_EQ = { folga: ['Folga', 'fol'], ferias: ['Férias', 'fer'], afastamento: ['Afastamento', 'afa'] };
const chipsEq = (rows) => rows.map((r) => r.tipo === 'trabalho' ? `<span class="chip ${classeLoja(r.loja || '')}">${esc(r.loja)}</span>` : `<span class="chip ${TIPO_EQ[r.tipo][1]}">${TIPO_EQ[r.tipo][0]}</span>`).join('');
const eqPessoas = () => pessoas.filter((p) => p.ativo && p.role === 'colaborador');
function renderEquipe() {
  if (!perfil) return;
  const staff = isStaff();
  if (!staff) { escModo = 'equipe'; eqVista = 'tabela'; }
  $('#esc-modo').classList.toggle('hide', !staff);
  document.querySelectorAll('#esc-modo button').forEach((b) => b.classList.toggle('on', b.dataset.modo === escModo));
  $('#esc-equipe').classList.toggle('hide', escModo !== 'equipe');
  $('#esc-viagens').classList.toggle('hide', escModo !== 'viagens');
  $('#q-vista').classList.toggle('hide', !staff);
  document.querySelectorAll('#q-vista button').forEach((b) => b.classList.toggle('on', b.dataset.vista === eqVista));
  const lista = eqPessoas();
  if (staff) {
    if (!lista.some((p) => p.id === eqPessoa)) eqPessoa = lista[0]?.id || '';
    $('#q-pessoa').innerHTML = lista.map((p) => `<option value="${p.id}">${esc(p.nome)}</option>`).join('');
    $('#q-pessoa').value = eqPessoa;
  } else eqPessoa = perfil.id;
  const grade = staff && eqVista === 'semana';
  $('#q-pessoa-box').classList.toggle('hide', !staff || grade);
  $('#q-nav-mes').classList.toggle('hide', grade); $('#q-nav-sem').classList.toggle('hide', !grade);
  $('#q-card-tab').classList.toggle('hide', grade); $('#q-card-grade').classList.toggle('hide', !grade);
  msg($('#q-aviso'), 'aviso', eqErro ? 'A escala da equipe ainda não está liberada no banco (falta rodar o SQL das etapas 14 e 16). Avise o David.' : '');
  if (grade) renderEqGrade(lista); else renderEqTabela();
}
function renderEqGrade(lista) {
  const hj = hoje(), dias = Array.from({ length: 7 }, (_, i) => addDias(eqSemana, i));
  $('#q-sem').textContent = `${fmtData(dias[0]).slice(0, 5)} a ${fmtData(dias[6])}`;
  $('#q-resumo').textContent = '';
  let h = '<tr><th></th>' + dias.map((d, i) => `<th class="${d === hj ? 'hoje' : ''}">${DIA_CURTO[i]}<small>${fmtData(d).slice(0, 5)}</small></th>`).join('') + '</tr>';
  for (const p of lista) {
    h += `<tr><td class="nm">${esc(p.nome)}</td>` + dias.map((d) => {
      const rows = equipe.filter((r) => r.user_id === p.id && r.data === d);
      return `<td class="${d === hj ? 'hoje' : ''}"><button type="button" class="qc${rows.length ? ' has' : ''}" data-q="${p.id}|${d}">${rows.length ? chipsEq(rows) : '+'}</button></td>`;
    }).join('') + '</tr>';
  }
  if (!lista.length) h += '<tr><td colspan="8" class="hint">Nenhum colaborador ativo cadastrado.</td></tr>';
  h += '<tr><td></td>' + dias.map((d) => `<td class="cnt">${new Set(equipe.filter((r) => r.data === d && r.tipo === 'trabalho').map((r) => r.user_id)).size} na loja</td>`).join('') + '</tr>';
  $('#q-tabela').innerHTML = h;
}
function renderEqTabela() {
  const [ano, mes] = eqMes.split('-').map(Number);
  $('#q-mes-lbl').textContent = `${MESES[mes - 1]} ${ano}`;
  const dias = new Date(ano, mes, 0).getDate(), edita = isStaff(), hj = hoje();
  let plan = 0, folgas = 0, outros = 0;
  let html = '<tr><th>Data</th><th>Dia da semana</th><th>Região</th><th>Cidade</th><th>Loja / Cliente</th><th>Motivo</th><th>Acompanhante</th><th>Observações</th><th class="noprint2"></th></tr>';
  for (let d = 1; d <= dias; d++) {
    const dia = `${ano}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const rows = equipe.filter((r) => r.user_id === eqPessoa && r.data === dia).sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''));
    const cls = (extra) => [extra, dia === hj ? 'hoje' : ''].filter(Boolean).join(' ');
    if (!rows.length) {
      const dom = dowDe(dia) === 0; if (dom) folgas++;
      html += `<tr data-dia="${dia}" class="${cls(dom ? 'folga' : '')}"><td class="dt">${fmtData(dia)}</td><td><span class="chip dia">${esc(rotuloDia(dia, dom))}</span></td><td colspan="6" class="hint">${dom || !edita ? '' : 'A definir'}</td><td class="noprint2">${edita ? `<span class="acts2"><button type="button" data-eq-add="${dia}">Planejar</button></span>` : ''}</td></tr>`;
      continue;
    }
    rows.forEach((r, i) => {
      const trab = r.tipo === 'trabalho'; if (trab) plan++; else if (r.tipo === 'folga') folgas++; else outros++;
      const acts = edita ? `<button type="button" data-eq-ed="${r.id}">Editar</button>${i === rows.length - 1 && trab ? `<button type="button" data-eq-add="${dia}">+ outra</button>` : ''}` : '';
      html += trab
        ? `<tr data-dia="${dia}" class="${cls('')}"><td>${i ? '' : fmtData(dia)}</td><td>${i ? '' : `<span class="chip dia">${esc(rotuloDia(dia, false))}</span>`}</td><td>${esc(r.regiao || '')}</td><td>${esc(r.cidade || '')}</td><td><span class="chip ${classeLoja(r.loja || '')}">${esc(r.loja || '')}</span></td><td><span class="chip ${classeMotivo(r.motivo)}">${esc(r.motivo || '')}</span></td><td>${r.acompanhante ? 'SIM (' + esc(r.acompanhante) + ')' : 'NÃO'}</td><td class="obs">${esc(r.obs || '')}</td><td class="noprint2"><span class="acts2">${acts}</span></td></tr>`
        : `<tr data-dia="${dia}" class="${cls(r.tipo === 'folga' ? 'folga' : r.tipo === 'ferias' ? 'fer' : 'afa')}"><td class="dt">${fmtData(dia)}</td><td><span class="chip ${r.tipo === 'folga' ? 'dia' : TIPO_EQ[r.tipo][1]}">${esc(r.tipo === 'folga' ? rotuloDia(dia, true) : TIPO_EQ[r.tipo][0])}</span></td><td colspan="6">${esc(r.obs || '')}</td><td class="noprint2"><span class="acts2">${acts}</span></td></tr>`;
    });
  }
  $('#q-tab').innerHTML = html;
  $('#q-resumo').textContent = `${plan} visita${plan === 1 ? '' : 's'} planejada${plan === 1 ? '' : 's'} · ${folgas} dia${folgas === 1 ? '' : 's'} de folga` + (outros ? ` · ${outros} de férias/afastamento` : '') + ' · ' + nomeDe(eqPessoa);
  $('#q-leg').textContent = edita ? 'Planeje cada dia com "Planejar" e use "+ outra" para mais de uma loja no mesmo dia. Cada colaborador vê só a escala dele.' : 'A escala é montada pelo Eliezer, pela Diretoria e pelo administrador. Você só visualiza.';
  $('#cidades-lista').innerHTML = [...new Set([...escala.map((r) => r.cidade), ...equipe.map((r) => r.cidade), ...linhas.map((l) => l.cidade)].filter(Boolean))].sort().map((c) => `<option value="${esc(c)}">`).join('');
}
function abrirEq(r, dia) {
  eqEditId = r?.id || null;
  const reg = $('#eq-regiao'); reg.innerHTML = '<option value="">—</option>' + REGIOES.map((x) => `<option>${esc(x)}</option>`).join('');
  $('#eq-motivo').innerHTML = '<option value="">Escolha…</option>' + motivos.filter((m) => m.ativo || m.codigo === r?.motivo).map((m) => `<option value="${esc(m.codigo)}">${esc(m.codigo)} — ${esc(m.nome)}</option>`).join('');
  $('#eq-quem').textContent = nomeDe(eqPessoa);
  $('#eq-data').value = r?.data || dia; $('#eq-ate').value = ''; $('#eq-ate-bloco').classList.toggle('hide', !!r);
  $('#eq-tipo').value = r?.tipo || 'trabalho';
  reg.value = r?.regiao || ''; $('#eq-cidade').value = r?.cidade || ''; $('#eq-loja').value = r?.loja || '';
  $('#eq-motivo').value = r?.motivo || ''; $('#eq-acomp').value = r?.acompanhante || ''; $('#eq-obs').value = r?.obs || '';
  $('#eq-titulo').textContent = r ? 'Editar dia' : 'Planejar visita';
  $('#eq-del').classList.toggle('hide', !r); $('#eq-msg').innerHTML = '';
  aplicarTipoEq(); $('#dlg-eq').classList.remove('hide');
}
function aplicarTipoEq() { $('#eq-campos').classList.toggle('hide', $('#eq-tipo').value !== 'trabalho'); }
function datasEq(d1, d2) { const out = []; for (let d = d1; d <= d2; d = addDias(d, 1)) out.push(d); return out; }
async function gravarEq(uid, dias, p) {
  const ex = equipe.filter((r) => r.user_id === uid && dias.includes(r.data));
  if (p.tipo !== 'trabalho') {
    if (ex.some((r) => r.tipo === 'trabalho') && !window.confirm('Já há lojas planejadas nesses dias. Substituir?')) return 'cancelou';
    const del = await sb.from('escala_equipe').delete().eq('user_id', uid).gte('data', dias[0]).lte('data', dias[dias.length - 1]);
    if (del.error) return del.error;
    return (await sb.from('escala_equipe').insert(dias.map((d) => ({ ...p, user_id: uid, data: d })))).error;
  }
  for (const r of ex.filter((x) => x.tipo !== 'trabalho')) { const del = await sb.from('escala_equipe').delete().eq('id', r.id); if (del.error) return del.error; }
  const novas = dias.filter((d) => !ex.some((r) => r.data === d && r.tipo === 'trabalho' && normN(r.loja) === normN(p.loja))).map((d) => ({ ...p, user_id: uid, data: d }));
  return novas.length ? (await sb.from('escala_equipe').insert(novas)).error : null;
}
async function salvarEq(e) {
  e.preventDefault();
  const out = $('#eq-msg'), tipo = $('#eq-tipo').value, d1 = $('#eq-data').value, d2 = (!eqEditId && $('#eq-ate').value) || d1, uid = eqPessoa;
  const p = { tipo, regiao: null, cidade: null, loja: null, motivo: null, acompanhante: null, obs: $('#eq-obs').value.trim() || null };
  const erros = [];
  if (!d1) erros.push('Informe a data.');
  else if (d2 < d1) erros.push('A data final não pode ser antes da inicial.');
  else if (datasEq(d1, d2).length > 62) erros.push('Período muito grande (máximo 62 dias).');
  const old = eqEditId ? equipe.find((r) => r.id === eqEditId) : null;
  if (tipo === 'trabalho') {
    p.regiao = $('#eq-regiao').value || null; p.cidade = $('#eq-cidade').value.trim() || null;
    const l = $('#eq-loja').value, ach = clientes.find((c) => normN(c.nome) === normN(l));
    if (!l.trim()) erros.push('Escolha a loja / cliente.');
    else if (ach && ach.ativo) p.loja = ach.nome;
    else if (old?.loja && normN(old.loja) === normN(l)) p.loja = old.loja;
    else erros.push('Cliente não encontrado na lista. Escolha um da lista ao digitar.');
    p.motivo = $('#eq-motivo').value || null; if (!p.motivo) erros.push('Escolha o motivo.');
    p.acompanhante = $('#eq-acomp').value.trim() || null;
  }
  if (erros.length) { msg(out, 'erro', erros); return; }
  const btn = $('#eq-ok'); btn.disabled = true;
  let er = null;
  if (old && old.tipo === 'trabalho' && tipo === 'trabalho') {
    const r = await sb.from('escala_equipe').update({ ...p, data: d1 }).eq('id', old.id).select();
    er = r.error || (!r.data?.length ? new Error('Nada foi alterado (sem permissão?).') : null);
  } else {
    if (old) { er = (await sb.from('escala_equipe').delete().eq('id', old.id)).error; }
    if (!er) er = await gravarEq(uid, datasEq(d1, d2), p);
  }
  btn.disabled = false;
  if (er === 'cancelou') { await carregar(); return; }
  if (er) { msg(out, 'erro', 'Não salvou: ' + (er.message || er)); await carregar(); return; }
  $('#dlg-eq').classList.add('hide');
  await carregar();
}
async function excluirEq() {
  if (!eqEditId || !window.confirm('Excluir este item da escala?')) return;
  const { error } = await sb.from('escala_equipe').delete().eq('id', eqEditId);
  if (error) { msg($('#eq-msg'), 'erro', 'Não excluiu: ' + error.message); return; }
  $('#dlg-eq').classList.add('hide');
  await carregar();
}
async function copiarSemanaEq() {
  const ant = Array.from({ length: 7 }, (_, i) => addDias(eqSemana, i - 7)), atu = Array.from({ length: 7 }, (_, i) => addDias(eqSemana, i));
  const novas = [];
  for (const p of eqPessoas()) {
    atu.forEach((d, i) => {
      if (equipe.some((r) => r.user_id === p.id && r.data === d)) return;
      for (const r of equipe.filter((x) => x.user_id === p.id && x.data === ant[i])) novas.push({ user_id: p.id, data: d, tipo: r.tipo, loja: r.loja, regiao: r.regiao, cidade: r.cidade, motivo: r.motivo, acompanhante: r.acompanhante, obs: r.obs });
    });
  }
  if (!novas.length) { msg($('#q-aviso'), 'aviso', 'Nada para copiar: a semana anterior está vazia ou esta semana já está preenchida.'); return; }
  if (!window.confirm(`Copiar ${novas.length} lançamento(s) da semana anterior para os dias vazios desta semana?`)) return;
  const { error } = await sb.from('escala_equipe').insert(novas);
  if (error) { msg($('#q-aviso'), 'erro', 'Não copiou: ' + error.message); return; }
  await carregar();
}
const mudaMesEq = (d) => { const [a, m] = eqMes.split('-').map(Number); eqMes = fmtIso(new Date(a, m - 1 + d, 1)).slice(0, 7); renderEquipe(); };

// ---------- ranking (diretoria e administrador) ----------
let rankLinhas = [];
const CRIT_PESO = { Alto: 3, Médio: 2, Baixo: 1 };
const MOT_CURTO = { M1: 'Mercadoria', M2: 'Logística', M3: 'Funcionário', M4: 'Rotina', M5: 'Treinamento', M6: 'Contratação', M7: 'Ação comercial', M8: 'Especial', M9: 'Auditoria', M10: 'Novos clientes', M11: 'Documentos' };
const MES_CURTO = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
function rankFiltro() {
  const de = $('#k-de').value, ate = $('#k-ate').value, q = $('#k-busca').value.trim().toLowerCase();
  return linhas.filter((x) => (!de || x.data >= de) && (!ate || x.data <= ate) && (!q || x.loja.toLowerCase().includes(q)));
}
function calcRank() {
  const g = new Map();
  const vistas = new Set();
  for (const l of rankFiltro()) {
    const k = normN(l.loja); let a = g.get(k);
    if (!a) { a = { loja: l.loja, cidade: l.cidade || '', vis: 0, prob: 0, custo: 0, mot: new Map(), ult: '', crit: '', obs: '', critData: '' }; g.set(k, a); }
    a.custo += Number(l.total) || 0; // o custo soma todos que foram; a visita conta uma vez (loja + dia)
    if (!vistas.has(chaveVisita(l))) {
      vistas.add(chaveVisita(l));
      a.vis++; if (PROBLEMA.includes(l.motivo)) a.prob++;
      a.mot.set(l.motivo, (a.mot.get(l.motivo) || 0) + 1);
    }
    if (l.data > a.ult) { a.ult = l.data; if (l.cidade) a.cidade = l.cidade; }
    if (l.criticidade && l.data >= a.critData) { a.critData = l.data; a.crit = l.criticidade; a.obs = l.obs || ''; }
  }
  const ord = $('#k-ord').value;
  const lista = [...g.values()].map((a) => ({ ...a, motTop: [...a.mot.entries()].sort((x, y) => y[1] - x[1])[0]?.[0] || '' }));
  lista.sort((x, y) => ord === 'prob' ? y.prob - x.prob || y.vis - x.vis : ord === 'crit' ? (CRIT_PESO[y.crit] || 0) - (CRIT_PESO[x.crit] || 0) || y.vis - x.vis : y.vis - x.vis || x.loja.localeCompare(y.loja));
  return lista;
}
function renderRank() {
  if (!verRanking()) return;
  rankLinhas = calcRank();
  const fl = rankFiltro();
  const nomeM = (c) => (motivos.find((m) => m.codigo === c)?.nome || c);
  const cls = { Alto: 'd', Médio: 'w', Baixo: 's' };
  const flu = [...new Map(fl.map((l) => [chaveVisita(l), l])).values()]; // uma linha por visita (loja + dia)
  const tv = flu.length, tp = flu.filter((l) => PROBLEMA.includes(l.motivo)).length, tc = fl.reduce((s, l) => s + (Number(l.total) || 0), 0);
  const meses = new Map(); for (const l of flu) meses.set(l.data.slice(0, 7), (meses.get(l.data.slice(0, 7)) || 0) + 1);
  const altos = rankLinhas.filter((a) => a.crit === 'Alto').length;
  const kpi = (c, l, v, d) => `<div class="rkpi ${c}"><div class="kl">${l}</div><div class="kv">${v}</div><div class="kd">${d}</div></div>`;
  $('#k-kpis').innerHTML = kpi('g', 'Visitas realizadas', tv, `em ${rankLinhas.length} loja${rankLinhas.length === 1 ? '' : 's'} / clientes`)
    + kpi('', 'Média por mês', meses.size ? (tv / meses.size).toFixed(0) : '0', `visitas (${meses.size} ${meses.size === 1 ? 'mês' : 'meses'})`)
    + kpi('r', 'Visitas por problema', tp, `${tv ? Math.round((tp / tv) * 100) : 0}% do total (M1 + M2 + M3)`)
    + kpi('a', 'Lojas com criticidade alta', altos, 'marcada na visita mais recente')
    + kpi('', 'Custo das visitas', brl(tc), `${brl(tv ? tc / tv : 0)} por visita`);
  const maxV = Math.max(1, ...rankLinhas.map((a) => a.vis));
  $('#k-tabela').innerHTML = '<tr><th>#</th><th>Loja / Cliente</th><th class="kbar">Visitas</th><th class="n">Por problema</th><th>Motivo mais frequente</th><th>Última visita</th><th class="n">Custo/visita</th><th>Criticidade</th><th>Observação</th></tr>' +
    (rankLinhas.map((a, i) => `<tr><td class="mut">${i + 1}</td><td><b>${esc(a.loja)}</b><div class="sub">${esc(a.cidade)}</div></td>
      <td><div class="bw"><div class="rbar"><i style="width:${Math.round((a.vis / maxV) * 100)}%"></i></div><b>${a.vis}</b></div></td>
      <td class="n ${a.prob ? '' : 'mut'}">${a.prob}</td><td><span class="chip i">${esc(a.motTop)}</span> ${esc(MOT_CURTO[a.motTop] || nomeM(a.motTop))}</td><td>${fmtData(a.ult)}</td>
      <td class="n">${brl(a.vis ? a.custo / a.vis : 0)}</td><td>${a.crit ? `<span class="chip ${cls[a.crit]}">${esc(a.crit)}</span>` : '<span class="mut">—</span>'}</td><td class="obsr">${esc(a.obs)}</td></tr>`).join('') || '<tr><td colspan="9" class="hint">Nenhuma visita no período.</td></tr>');
  const pm = new Map(); for (const l of flu) pm.set(l.motivo, (pm.get(l.motivo) || 0) + 1);
  const ordm = [...pm.entries()].sort((x, y) => y[1] - x[1]); const mx = ordm[0]?.[1] || 1;
  $('#k-motivos').innerHTML = ordm.map(([m, c]) => `<div class="hb"><span class="hl"><b>${esc(m)}</b> ${esc(nomeM(m))}</span><div class="ht"><i class="${PROBLEMA.includes(m) ? 'pr' : ''}" style="width:${Math.round((c / mx) * 100)}%"></i></div><span class="hv">${c}</span></div>`).join('') || '<p class="hint">Sem dados.</p>';
  $('#k-prob-aviso').textContent = `Em vermelho: motivos de problema (M1, M2, M3) — ${tp} visita${tp === 1 ? '' : 's'}.`;
  const ks = [...meses.keys()].sort(); const mm = Math.max(1, ...meses.values());
  $('#k-meses').innerHTML = ks.map((k) => `<div class="col"><span class="cv">${meses.get(k)}</span><i style="height:${Math.round((meses.get(k) / mm) * 100)}%"></i><span class="cl">${MES_CURTO[Number(k.slice(5)) - 1]}</span></div>`).join('') || '<p class="hint">Sem dados.</p>';
  const per = $('#k-de').value || $('#k-ate').value ? ' · período filtrado' : '';
  $('#k-total').textContent = rankLinhas.length + ' lojas · ' + tv + ' visitas' + per;
}
function baixarRankCsv() {
  const dec = (n) => String(Number(n || 0).toFixed(2)).replace('.', ',');
  const cel = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const cab = ['Posição', 'Loja / Cliente', 'Cidade', 'Total de visitas', 'Visitas por problema (M1+M2+M3)', 'Motivo mais frequente', 'Última visita', 'Custo por visita', 'Criticidade', 'Observação'];
  const rows = rankLinhas.map((a, i) => [i + 1, a.loja, a.cidade, a.vis, a.prob, a.motTop, fmtData(a.ult), dec(a.vis ? a.custo / a.vis : 0), a.crit, a.obs].map(cel).join(';'));
  const blob = new Blob(['﻿' + [cab.map(cel).join(';'), ...rows].join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'ranking-lojas.csv'; a.click(); URL.revokeObjectURL(a.href);
}

// ---------- supervisor / admin ----------
function filtrados() {
  const de = $('#t-de').value, ate = $('#t-ate').value, pes = $('#t-pessoa').value, q = $('#t-busca').value.trim().toLowerCase();
  return linhas.filter((l) => (!de || l.data >= de) && (!ate || l.data <= ate) && (!pes || l.user_id === pes) && (!q || l.loja.toLowerCase().includes(q)));
}
function renderTodos() {
  if (!isStaff()) return;
  const f = filtrados();
  $('#t-vis').textContent = nVisitas(f);
  $('#t-km').textContent = milhar(f.reduce((s, l) => s + l.km, 0));
  $('#t-tot').textContent = brl(f.reduce((s, l) => s + Number(l.total), 0));
  const por = new Map();
  for (const l of f) {
    const a = por.get(l.user_id) || { v: 0, km: 0, t: 0 };
    a.v++; a.km += l.km; a.t += Number(l.total); por.set(l.user_id, a);
  }
  $('#t-resumo').innerHTML = '<tr><th>Pessoa</th><th class="n">Visitas</th><th class="n">KM</th><th class="n">Total</th></tr>' +
    ([...por.entries()].map(([id, a]) => `<tr><td>${esc(nomeDe(id))}</td><td class="n">${a.v}</td><td class="n">${milhar(a.km)}</td><td class="n">${brl(a.t)}</td></tr>`).join('') || '<tr><td colspan="4" class="hint">Sem lançamentos no filtro.</td></tr>');
  $('#t-tabela').innerHTML = '<tr><th>Data</th><th>Pessoa</th><th>Loja</th><th>Motivo</th><th class="n">KM</th><th class="n">Acomp.</th><th class="n">Total</th><th>Fotos</th></tr>' +
    f.map((l) => `<tr><td>${fmtData(l.data)}</td><td>${esc(nomeDe(l.user_id))}</td><td>${esc(l.loja)}${l.origem_id || l.ac_pendente ? `<div class="sub">${l.ac_pendente ? '<span class="badge at">acomp. pendente</span>' : 'acompanhante'}${l.origem_id && podeLancarOutros() ? ` <button type="button" class="linkbtn" data-ed="${l.id}">${l.ac_pendente ? 'Lançar' : 'Editar'}</button>` : ''}</div>` : ''}</td><td><span class="tag">${esc(l.motivo)}</span></td><td class="n">${aberta(l) ? 'em andamento' : l.km ? milhar(l.km) : '—'}</td><td class="n">${brl(Number(l.ac_alim) + Number(l.ac_hosp) + Number(l.ac_outros))}</td><td class="n">${brl(l.total)}</td><td>${fotosVisita(l).length ? `<button type="button" class="linkbtn" data-ft="v:${l.id}">Ver</button>` : '—'}</td></tr>`).join('');
}
function baixarCsv() {
  const cab = ['Data', 'Pessoa', 'Cidade', 'Loja', 'Motivo', 'Acompanhante', 'Veiculo', 'KM saida', 'KM chegada', 'KM', 'Combustivel', 'Pedagio', 'Forma do pedagio', 'Carro de aplicativo', 'Onibus', 'Alimentacao', 'Hospedagem', 'Outros', 'Acomp alimentacao', 'Acomp hospedagem', 'Acomp outros', 'Total', 'Obs', 'Linha de acompanhante', 'Gastos pendentes'];
  const cel = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const dec = (n) => String(Number(n || 0).toFixed(2)).replace('.', ',');
  const linhasCsv = filtrados().map((l) => [fmtData(l.data), nomeDe(l.user_id), l.cidade, l.loja, l.motivo, l.acompanhante, l.veiculo, l.km_saida, l.km_chegada, l.km, dec(l.comb), dec(l.ped), l.ped_forma === 'semparar' ? 'Sem Parar' : l.ped_forma === 'dinheiro' ? 'Dinheiro/cartão' : '', dec(l.app), dec(l.onibus), dec(l.alim), dec(l.hosp), dec(l.outros), dec(l.ac_alim), dec(l.ac_hosp), dec(l.ac_outros), dec(l.total), l.obs, l.origem_id ? 'sim' : '', l.ac_pendente ? 'sim' : ''].map(cel).join(';'));
  const blob = new Blob(['﻿' + [cab.map(cel).join(';'), ...linhasCsv].join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `visitas_${hoje()}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---------- manutenção ----------
function situacao(r) {
  if (!r.tipo) return null;
  let nivel = 0; const partes = [];
  if (r.proxima_km != null) {
    if (r.km_atual != null) {
      const falta = r.proxima_km - r.km_atual;
      if (falta <= 0) { nivel = 2; partes.push(`passou ${milhar(-falta)} km (era ${milhar(r.proxima_km)})`); }
      else { if (falta <= 500) nivel = Math.max(nivel, 1); partes.push(`faltam ${milhar(falta)} km (${milhar(r.proxima_km)})`); }
    } else partes.push(`próxima aos ${milhar(r.proxima_km)} km`);
  }
  if (r.proxima_data) {
    const dias = Math.round((new Date(r.proxima_data) - new Date(hoje())) / 864e5);
    if (dias < 0) { nivel = 2; partes.push(`venceu há ${-dias} dia(s) (${fmtData(r.proxima_data)})`); }
    else { if (dias <= 15) nivel = Math.max(nivel, 1); partes.push(`em ${dias} dia(s) (${fmtData(r.proxima_data)})`); }
  }
  if (!partes.length) return { nivel: -1, txt: 'sem previsão' };
  return { nivel, txt: partes.join(' · ') };
}
function renderStatus() {
  const por = new Map();
  for (const r of status) { if (!por.has(r.veiculo)) por.set(r.veiculo, []); por.get(r.veiculo).push(r); }
  const css = { '-1': 'nd', 0: 'ok', 1: 'at', 2: 've' }, rot = { '-1': 'Sem previsão', 0: 'Em dia', 1: 'Atenção', 2: 'Vencida' };
  $('#mt-status').innerHTML = por.size ? [...por.entries()].map(([nome, rs]) => {
    const placa = rs[0].placa ? ` · ${esc(rs[0].placa)}` : '';
    const km = rs[0].km_atual != null ? ` · ${milhar(rs[0].km_atual)} km` : '';
    const linhasV = rs.filter((r) => r.tipo).map((r) => {
      const s = situacao(r);
      return `<div class="vl"><span>${esc(r.tipo)} <span class="hint">(último: ${fmtData(r.ultima_data)})</span><br><span class="hint">${esc(s.txt)}</span></span><span class="badge ${css[s.nivel]}">${rot[s.nivel]}</span></div>`;
    }).join('') || '<div class="hint">Nenhuma manutenção registrada.</div>';
    return `<div class="veic"><div class="vt">${esc(nome)}${placa}${km}</div>${linhasV}</div>`;
  }).join('') : '<p class="hint">Nenhum veículo cadastrado.</p>';
}

function novaManutencao() {
  mEditId = null; mFotoAtual = null;
  $('#mf').reset();
  preencherSelects();
  $('#mf-data').value = hoje();
  $('#mf-titulo').textContent = 'Registrar manutenção';
  $('#mf-salvar').textContent = 'Salvar manutenção';
  $('#mf-cancelar').classList.add('hide');
  $('#st-mf-foto').textContent = '';
}
async function salvarManut(e) {
  e.preventDefault();
  const p = {
    veiculo: $('#mf-veiculo').value, data: $('#mf-data').value, tipo: $('#mf-tipo').value,
    descricao: $('#mf-desc').value.trim() || null, km: intOuNulo($('#mf-km').value),
    valor: Math.round(num($('#mf-valor').value) * 100) / 100, oficina: $('#mf-oficina').value.trim() || null,
    proxima_km: intOuNulo($('#mf-prox-km').value), proxima_data: $('#mf-prox-data').value || null,
  };
  const erros = [];
  if (!p.veiculo) erros.push('Escolha o veículo.');
  if (!p.data) erros.push('Informe a data.'); else if (p.data > hoje()) erros.push('A data não pode ser futura.');
  if ([p.km, p.proxima_km].some((v) => Number.isNaN(v) || (v !== null && (v < 0 || v > 999999)))) erros.push('KM inválido (máximo 999.999).');
  if (p.valor < 0 || p.valor > 50000) erros.push('Valor fora da faixa (máximo R$ 50.000,00).');
  if (p.km !== null && p.proxima_km !== null && p.proxima_km <= p.km) erros.push('A próxima manutenção em KM precisa ser maior que o KM atual.');
  if (p.proxima_data && p.proxima_data < p.data) erros.push('A próxima data não pode ser antes da data do serviço.');
  if (erros.length) { msg($('#mf-msg'), 'erro', erros); return; }
  const btn = $('#mf-salvar'); btn.disabled = true;
  try {
    let foto = mFotoAtual;
    const f = $('#mf-foto').files[0];
    if (f) foto = await enviarFoto(f, true);
    const payload = { ...p, foto_nota: foto };
    const r = mEditId
      ? await sb.from('manutencoes').update(payload).eq('id', mEditId)
      : await sb.from('manutencoes').insert({ ...payload, user_id: user.id });
    if (r.error) throw r.error;
  } catch (err) {
    btn.disabled = false; msg($('#mf-msg'), 'erro', 'Não salvou: ' + (err.message || err)); return;
  }
  btn.disabled = false;
  const ed = !!mEditId;
  await carregar();
  novaManutencao();
  msg($('#mf-msg'), 'ok', ed ? 'Alterações salvas.' : 'Manutenção registrada.');
}
function renderManuts() {
  $('#mt-lista').innerHTML = manuts.length ? manuts.map((m) => `
    <div class="item">
      <div class="l1"><span>${fmtData(m.data)} · ${esc(m.veiculo)}</span><span>${brl(m.valor)}</span></div>
      <div class="l2"><span class="tag">${esc(m.tipo)}</span>${m.km ? ' · ' + milhar(m.km) + ' km' : ''}${m.oficina ? ' · ' + esc(m.oficina) : ''}${isStaff() ? ' · ' + esc(nomeDe(m.user_id)) : ''}${m.descricao ? '<br>' + esc(m.descricao) : ''}</div>
      <div class="acts">${m.foto_nota ? `<button type="button" data-ft="m:${m.id}">Foto</button>` : ''}${m.user_id === user.id ? `<button type="button" data-med="${m.id}">Editar</button><button type="button" class="del" data-mex="${m.id}">Excluir</button>` : ''}</div>
    </div>`).join('') : '<p class="hint">Nenhuma manutenção registrada.</p>';
}
function editarManut(id) {
  const m = manuts.find((x) => x.id === id && x.user_id === user.id);
  if (!m) return;
  mEditId = id; mFotoAtual = m.foto_nota;
  $('#mf').reset();
  preencherSelects();
  $('#mf-veiculo').value = m.veiculo; $('#mf-data').value = m.data; $('#mf-tipo').value = m.tipo;
  $('#mf-desc').value = m.descricao ?? ''; $('#mf-km').value = m.km ?? ''; $('#mf-valor').value = Number(m.valor) || '';
  $('#mf-oficina').value = m.oficina ?? ''; $('#mf-prox-km').value = m.proxima_km ?? ''; $('#mf-prox-data').value = m.proxima_data ?? '';
  $('#st-mf-foto').textContent = mFotoAtual ? 'Foto já enviada ✓ (escolha outra para trocar)' : '';
  $('#mf-titulo').textContent = 'Editar manutenção';
  $('#mf-salvar').textContent = 'Salvar alterações';
  $('#mf-cancelar').classList.remove('hide');
  $('#mf-msg').innerHTML = '';
  abrirAba('manut'); $('#mf').scrollIntoView();
}
async function excluirManut(id) {
  if (!window.confirm('Excluir esta manutenção?')) return;
  const { error } = await sb.from('manutencoes').delete().eq('id', id);
  if (error) { alert('Não excluiu: ' + error.message); return; }
  await carregar();
}

// ---------- cadastros (admin) ----------
function renderCad() {
  document.querySelectorAll('#cad-nav button').forEach((b) => b.classList.toggle('on', b.dataset.cad === cadAba));
  const c = $('#cad-corpo');
  if (cadAba === 'colab') {
    c.innerHTML = `<div class="scroll"><table><tr><th>Nome</th><th>E-mail</th><th>Perfil</th><th>Ativo</th><th></th></tr>` +
      pessoas.map((p) => { const eu = p.id === user.id; return `<tr data-id="${p.id}"><td><input class="c-nome" value="${esc(p.nome)}"></td><td>${esc(p.email || '')}</td>
        <td><select class="c-role" ${eu ? 'disabled' : ''}>${Object.entries(PERFIS).map(([k, v]) => `<option value="${k}" ${p.role === k ? 'selected' : ''}>${v}</option>`).join('')}</select></td>
        <td><input type="checkbox" class="c-ativo" ${p.ativo ? 'checked' : ''} ${eu ? 'disabled' : ''}></td>
        <td class="nw"><button type="button" class="linkbtn" data-act="salvar-colab">Salvar</button> <button type="button" class="linkbtn" data-act="senha-colab">Senha</button>${eu ? '' : ' <button type="button" class="linkbtn" data-act="excluir-colab" style="color:#b3261e">Excluir</button>'}</td></tr>`; }).join('') + `</table></div>
      <p class="hint">Para quem já tem lançamentos, não use Excluir: desmarque "Ativo" e salve (o histórico fica guardado).</p>
      <h3>Novo usuário</h3>
      <div class="addrow"><div><label for="nu-nome">Nome</label><input id="nu-nome"></div>
        <div><label for="nu-email">E-mail (será o login)</label><input id="nu-email" type="email" autocomplete="off"></div>
        <div><label for="nu-senha">Senha (mín. 8)</label><div class="campo"><input id="nu-senha" type="password" autocomplete="new-password">${OLHO}</div></div>
        <div><label for="nu-role">Perfil</label><select id="nu-role">${Object.entries(PERFIS).map(([k, v]) => `<option value="${k}" ${k === 'colaborador' ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
        <button type="button" class="btn" data-act="add-colab">Criar usuário</button></div>`;
  } else if (cadAba === 'clientes') {
    const q = ($('#cl-busca')?.value || '').trim().toUpperCase();
    const lista = clientes.filter((x) => !q || x.nome.toUpperCase().includes(q));
    c.innerHTML = `<label for="cl-busca">Buscar cliente</label><input id="cl-busca" value="${esc(q)}" placeholder="Digite parte do nome" autocomplete="off">
      <p class="hint">${clientes.length} clientes cadastrados${q ? ' · ' + lista.length + ' encontrados' : ''}${lista.length > 100 ? ' · mostrando os 100 primeiros' : ''}.</p>
      <div class="scroll"><table><tr><th>Cliente</th><th>Ativo</th><th></th></tr>` +
      lista.slice(0, 100).map((x) => `<tr data-id="${esc(x.nome)}"><td>${esc(x.nome)}</td><td><input type="checkbox" class="c-ativo" ${x.ativo ? 'checked' : ''}></td>
        <td><button type="button" class="linkbtn" data-act="salvar-cli">Salvar</button></td></tr>`).join('') + `</table></div>
      <h3>Novo cliente</h3>
      <div class="addrow"><div><label for="n-cli">Nome do cliente</label><input id="n-cli"></div>
        <button type="button" class="btn" data-act="add-cli">Adicionar</button></div>
      <p class="hint">Só os clientes ativos aparecem para escolha no lançamento. O nome não pode ser alterado depois (ele liga o cliente às visitas).</p>`;
    const bi = $('#cl-busca'); bi.addEventListener('input', () => { renderCad(); const b2 = $('#cl-busca'); b2.focus(); b2.setSelectionRange(b2.value.length, b2.value.length); });
  } else if (cadAba === 'motivos') {
    c.innerHTML = `<div class="scroll"><table><tr><th>Código</th><th>Nome</th><th>Tipo</th><th>Ativo</th><th></th></tr>` +
      motivos.map((m) => `<tr data-id="${esc(m.codigo)}"><td><b>${esc(m.codigo)}</b></td><td><input class="c-nome" value="${esc(m.nome)}"></td>
        <td><select class="c-tipo">${[...new Set([...TIPOS_MOTIVO, m.tipo])].map((t) => `<option ${t === m.tipo ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></td>
        <td><input type="checkbox" class="c-ativo" ${m.ativo ? 'checked' : ''}></td>
        <td><button type="button" class="linkbtn" data-act="salvar-motivo">Salvar</button></td></tr>`).join('') + `</table></div>
      <h3>Novo motivo</h3>
      <div class="addrow"><div><label for="n-cod">Código (ex.: M12)</label><input id="n-cod" maxlength="10"></div>
        <div><label for="n-nome">Nome</label><input id="n-nome"></div>
        <div><label for="n-tipo">Tipo</label><select id="n-tipo">${TIPOS_MOTIVO.map((t) => `<option>${esc(t)}</option>`).join('')}</select></div>
        <button type="button" class="btn" data-act="add-motivo">Adicionar</button></div>
      <p class="hint">O código não pode ser alterado depois. Para tirar um motivo de uso, desmarque "Ativo".</p>`;
  } else {
    c.innerHTML = `<div class="scroll"><table><tr><th>Veículo</th><th>Placa</th><th>Tipo</th><th>Ativo</th><th></th></tr>` +
      veiculos.map((v) => `<tr data-id="${esc(v.nome)}"><td><b>${esc(v.nome)}</b></td><td><input class="c-placa" value="${esc(v.placa || '')}" maxlength="10"></td>
        <td>${v.terceiro ? 'Terceiro' : 'Próprio'}</td><td><input type="checkbox" class="c-ativo" ${v.ativo ? 'checked' : ''}></td>
        <td><button type="button" class="linkbtn" data-act="salvar-veic">Salvar</button></td></tr>`).join('') + `</table></div>
      <h3>Novo veículo</h3>
      <div class="addrow"><div><label for="n-vnome">Nome</label><input id="n-vnome"></div>
        <div><label for="n-vplaca">Placa</label><input id="n-vplaca" maxlength="10"></div>
        <div><label><input type="checkbox" id="n-vterc" style="width:auto"> É de terceiro</label></div>
        <button type="button" class="btn" data-act="add-veic">Adicionar</button></div>
      <p class="hint">O nome não pode ser alterado depois (ele liga o veículo aos lançamentos). Para tirar de uso, desmarque "Ativo".</p>`;
  }
}

async function aoClicarCad(e) {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const act = b.dataset.act, tr = b.closest('tr'), id = tr?.dataset.id;
  const saida = $('#cad-msg'); saida.innerHTML = '';
  let r, ok = 'Salvo.';
  b.disabled = true;
  if (act === 'salvar-colab') {
    const nome = tr.querySelector('.c-nome').value.trim();
    if (!nome) { msg(saida, 'erro', 'O nome não pode ficar vazio.'); b.disabled = false; return; }
    const upd = { nome };
    if (id !== user.id) { upd.role = tr.querySelector('.c-role').value; upd.ativo = tr.querySelector('.c-ativo').checked; }
    r = await sb.from('profiles').update(upd).eq('id', id).select();
  } else if (act === 'add-colab') {
    const nome = $('#nu-nome').value.trim(), email = $('#nu-email').value.trim(), senha = $('#nu-senha').value;
    if (!nome || !email) { msg(saida, 'erro', 'Informe o nome e o e-mail.'); b.disabled = false; return; }
    if (senha.length < 8) { msg(saida, 'erro', 'A senha precisa ter pelo menos 8 caracteres.'); b.disabled = false; return; }
    r = await sb.rpc('admin_criar_usuario', { p_email: email, p_senha: senha, p_nome: nome, p_role: $('#nu-role').value });
    if (!r.error) r.data = [1];
    ok = 'Usuário criado. Ele já pode entrar com o e-mail e a senha informados.';
  } else if (act === 'senha-colab') {
    usrSenhaId = id; $('#us-nome').textContent = pessoas.find((p) => p.id === id)?.nome || '';
    $('#usr-senha-form').reset(); $('#us-msg').innerHTML = ''; $('#dlg-usr-senha').classList.remove('hide');
    b.disabled = false; return;
  } else if (act === 'excluir-colab') {
    const p = pessoas.find((x) => x.id === id);
    if (!window.confirm(`Excluir o usuário ${p?.nome} (${p?.email})? Isso não pode ser desfeito.`)) { b.disabled = false; return; }
    r = await sb.rpc('admin_excluir_usuario', { p_id: id });
    if (!r.error) r.data = [1];
    ok = 'Usuário excluído.';
  } else if (act === 'salvar-motivo') {
    const nome = tr.querySelector('.c-nome').value.trim();
    if (!nome) { msg(saida, 'erro', 'O nome não pode ficar vazio.'); b.disabled = false; return; }
    r = await sb.from('motivos').update({ nome, tipo: tr.querySelector('.c-tipo').value, ativo: tr.querySelector('.c-ativo').checked }).eq('codigo', id).select();
  } else if (act === 'add-motivo') {
    const codigo = $('#n-cod').value.trim().toUpperCase(), nome = $('#n-nome').value.trim();
    if (!/^[A-Z0-9]{1,10}$/.test(codigo) || !nome) { msg(saida, 'erro', 'Informe um código (letras e números, ex.: M12) e o nome.'); b.disabled = false; return; }
    r = await sb.from('motivos').insert({ codigo, nome, tipo: $('#n-tipo').value }).select(); ok = 'Motivo adicionado.';
  } else if (act === 'salvar-cli') {
    r = await sb.from('clientes').update({ ativo: tr.querySelector('.c-ativo').checked }).eq('nome', id).select();
  } else if (act === 'add-cli') {
    const nome = $('#n-cli').value.trim().replace(/\s+/g, ' ');
    if (!nome) { msg(saida, 'erro', 'Informe o nome do cliente.'); b.disabled = false; return; }
    if (clientes.some((x) => normN(x.nome) === normN(nome))) { msg(saida, 'erro', 'Esse cliente já está cadastrado.'); b.disabled = false; return; }
    r = await sb.from('clientes').insert({ nome }).select(); ok = 'Cliente adicionado.';
  } else if (act === 'salvar-veic') {
    r = await sb.from('veiculos').update({ placa: tr.querySelector('.c-placa').value.trim().toUpperCase() || null, ativo: tr.querySelector('.c-ativo').checked }).eq('nome', id).select();
  } else if (act === 'add-veic') {
    const nome = $('#n-vnome').value.trim();
    if (!nome) { msg(saida, 'erro', 'Informe o nome do veículo.'); b.disabled = false; return; }
    r = await sb.from('veiculos').insert({ nome, placa: $('#n-vplaca').value.trim().toUpperCase() || null, terceiro: $('#n-vterc').checked }).select(); ok = 'Veículo adicionado.';
  }
  b.disabled = false;
  if (!r) return;
  if (r.error) { msg(saida, 'erro', 'Não salvou: ' + r.error.message); return; }
  if (!r.data?.length) { msg(saida, 'erro', 'Nada foi alterado (sem permissão?).'); return; }
  await carregar();
  msg(saida, 'ok', ok);
}

// ---------- relatório (supervisor / admin) ----------
const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
function periodoRel(tipo) {
  const h = new Date(); let de, ate = iso(h);
  if (tipo === 'mes') de = iso(new Date(h.getFullYear(), h.getMonth(), 1));
  else if (tipo === 'ant') { de = iso(new Date(h.getFullYear(), h.getMonth() - 1, 1)); ate = iso(new Date(h.getFullYear(), h.getMonth(), 0)); }
  else if (tipo === '30') de = iso(new Date(h.getFullYear(), h.getMonth(), h.getDate() - 29));
  else de = iso(new Date(h.getFullYear(), 0, 1));
  $('#r-de').value = de; $('#r-ate').value = ate; renderRel();
}
function montarFiltrosRel() {
  const p = $('#r-pessoa').value, v = $('#r-veic').value;
  $('#r-pessoa').innerHTML = '<option value="">Todos</option>' + pessoas.map((x) => `<option value="${x.id}">${esc(x.nome)}</option>`).join('');
  $('#r-veic').innerHTML = '<option value="">Todos</option>' + veiculos.map((x) => `<option>${esc(x.nome)}</option>`).join('');
  $('#r-pessoa').value = p; $('#r-veic').value = v;
  const c = $('#r-cat').value, mo = $('#r-motivo').value;
  $('#r-cat').innerHTML = '<option value="">Geral (todas as categorias)</option>' + Object.entries(CUSTOS).map(([k, n]) => `<option value="${k}">${esc(n)}</option>`).join('') + '<option value="manut">Manutenção de veículo</option>';
  $('#r-motivo').innerHTML = '<option value="">Todos</option>' + motivos.map((m) => `<option value="${esc(m.codigo)}">${esc(m.codigo)} — ${esc(m.nome)}</option>`).join('');
  $('#r-cat').value = c; $('#r-motivo').value = mo;
  if (!$('#r-de').value) { const h = new Date(); $('#r-de').value = iso(new Date(h.getFullYear(), h.getMonth(), 1)); $('#r-ate').value = iso(h); }
}
function renderRel() {
  const de = $('#r-de').value, ate = $('#r-ate').value, pes = $('#r-pessoa').value, vei = $('#r-veic').value, cat = $('#r-cat').value, mot = $('#r-motivo').value;
  const isManut = cat === 'manut', isCusto = !!cat && !isManut;
  const noPer = (x) => (!de || x.data >= de) && (!ate || x.data <= ate) && (!pes || x.user_id === pes) && (!vei || x.veiculo === vei);
  let vs = linhas.filter((l) => noPer(l) && (!mot || l.motivo === mot));
  let ms = manuts.filter(noPer);
  const T = (l) => Number(l.total), soma = (arr, f) => arr.reduce((s, x) => s + f(x), 0);
  const totGeral = soma(vs, T);
  if (isManut) vs = [];
  if (isCusto) { vs = vs.filter((l) => Number(l[cat]) > 0); ms = []; }
  if (mot) ms = [];
  const V = (l) => (isCusto ? Number(l[cat]) : T(l));
  const totV = soma(vs, V), kmT = soma(vs, (l) => l.km), totM = soma(ms, (m) => Number(m.valor));
  const row = (cells, cls = '') => `<tr class="${cls}">${cells.map((c, i) => `<td${i ? ' class="n"' : ''}>${c}</td>`).join('')}</tr>`;
  const head = (cols) => `<tr>${cols.map((c, i) => `<th${i ? ' class="n"' : ''}>${c}</th>`).join('')}</tr>`;
  const semDados = (n) => `<tr><td colspan="${n}" class="hint">Sem dados no filtro.</td></tr>`;
  const catNome = isManut ? 'Manutenção de veículo' : isCusto ? CUSTOS[cat] : '';
  const moNome = mot ? `${mot} ${motivos.find((m) => m.codigo === mot)?.nome || ''}` : '';
  const filtroTxt = [de || ate ? `Período: ${fmtData(de) || 'início'} a ${fmtData(ate) || 'hoje'}` : 'Todo o período', isStaff() ? (pes ? 'Pessoa: ' + nomeDe(pes) : '') : 'Colaborador: ' + perfil.nome, vei ? 'Veículo: ' + vei : '', catNome ? 'Categoria: ' + catNome : 'Relatório geral', moNome ? 'Motivo: ' + moNome : ''].filter(Boolean).join(' · ');
  $('#r-titulo').textContent = filtroTxt + ' · emitido em ' + fmtData(hoje());

  const card = (id) => $(id).closest('.card');
  card('#r-graf').classList.toggle('hide', isManut);
  card('#r-pessoas').classList.toggle('hide', isManut || !isStaff());
  card('#r-motivos').classList.toggle('hide', isManut);
  card('#r-custos').classList.toggle('hide', isManut || isCusto);
  card('#r-manut').classList.toggle('hide', isCusto || !!mot);

  const kp = isManut ? [['Serviços', ms.length], ['Total de manutenção', brl(totM)], ['Média por serviço', brl(ms.length ? totM / ms.length : 0)]]
    : isCusto ? [['Lançamentos', vs.length], ['Total — ' + catNome, brl(totV)], ['Média por lançamento', brl(vs.length ? totV / vs.length : 0)], ['% do custo das visitas', totGeral ? Math.round((totV / totGeral) * 100) + '%' : '—'], ['KM dessas visitas', milhar(kmT)]]
    : [['Visitas', nVisitas(vs)], ['KM rodados', milhar(kmT)], ['Custo das visitas', brl(totV)], ['Manutenção', brl(totM)], ['Custo por visita', brl(vs.length ? totV / nVisitas(vs) : 0)], ['Custo por KM', kmT ? brl(totV / kmT) : '—']];
  $('#r-kpis').innerHTML = kp.map(([t, v]) => `<div class="kpi"><span>${t}</span><b>${v}</b></div>`).join('');

  const dias = de && ate ? Math.round((new Date(ate) - new Date(de)) / 864e5) + 1 : 999;
  const porDia = dias <= 62, grupos = new Map();
  for (const l of vs) { const k = porDia ? l.data : l.data.slice(0, 7); grupos.set(k, (grupos.get(k) || 0) + V(l)); }
  const ks = [...grupos.keys()].sort(), mx = Math.max(1, ...grupos.values());
  $('#r-graf').innerHTML = ks.length ? ks.map((k) => `<div class="bar"><span class="bl">${porDia ? fmtData(k).slice(0, 5) : k.split('-').reverse().join('/')}</span><div class="bt"><i style="width:${Math.max(2, (grupos.get(k) / mx) * 100)}%"></i></div><span class="bv">${brl(grupos.get(k))}</span></div>`).join('') : '<p class="hint">Sem dados no filtro.</p>';

  const gp = new Map();
  for (const l of vs) { const a = gp.get(l.user_id) || { v: 0, km: 0, p: 0, ac: 0, t: 0 }; const ac = Number(l.ac_alim) + Number(l.ac_hosp) + Number(l.ac_outros); a.v++; a.km += l.km; a.ac += ac; a.p += T(l) - ac; a.t += V(l); gp.set(l.user_id, a); }
  const ordP = [...gp.entries()].sort((x, y) => y[1].t - x[1].t);
  $('#r-pessoas').innerHTML = isCusto
    ? head(['Colaborador', 'Lançamentos', 'Total']) + (ordP.map(([id, a]) => row([esc(nomeDe(id)), a.v, brl(a.t)])).join('') || semDados(3))
    : head(['Colaborador', 'Visitas', 'KM', 'Próprios', 'Acomp.', 'Total', 'R$/KM']) + (ordP.map(([id, a]) => row([esc(nomeDe(id)), a.v, milhar(a.km), brl(a.p), brl(a.ac), brl(a.t), a.km ? brl(a.t / a.km) : '—'])).join('') || semDados(7));

  const gm = new Map();
  for (const l of vs) { const a = gm.get(l.motivo) || { v: 0, t: 0 }; a.v++; a.t += V(l); gm.set(l.motivo, a); }
  $('#r-motivos').innerHTML = head(['Motivo', isCusto ? 'Lançamentos' : 'Visitas', '%', 'Total']) + ([...gm.entries()].sort((x, y) => y[1].v - x[1].v).map(([c, a]) => { const mo = motivos.find((m) => m.codigo === c); return row([`<b>${esc(c)}</b> ${esc(mo?.nome || '')}${mo ? ` <span class="hint">(${esc(mo.tipo)})</span>` : ''}`, a.v, Math.round((a.v / vs.length) * 100) + '%', brl(a.t)]); }).join('') || semDados(4));

  const tipos = Object.entries(CUSTOS).map(([k, nome]) => [nome, soma(vs, (l) => Number(l[k]))]).filter(([, v]) => v > 0).sort((x, y) => y[1] - x[1]);
  $('#r-custos').innerHTML = head(['Tipo de custo', '%', 'Total']) + (tipos.map(([n, v]) => row([esc(n), Math.round((v / (totV || 1)) * 100) + '%', brl(v)])).join('') + (tipos.length ? row(['<b>Total</b>', '', `<b>${brl(totV)}</b>`], 'tot') : semDados(3)));

  const gv = new Map();
  const novo = () => ({ v: 0, km: 0, comb: 0, t: 0, m: 0, nm: 0 });
  for (const l of vs) { const k = l.veiculo || '—'; const a = gv.get(k) || novo(); a.v++; a.km += l.km; a.comb += Number(l.comb); a.t += V(l); gv.set(k, a); }
  for (const m of ms) { const a = gv.get(m.veiculo) || novo(); a.m += Number(m.valor); a.nm++; gv.set(m.veiculo, a); }
  $('#r-veic-tab').innerHTML = isManut
    ? head(['Veículo', 'Serviços', 'Total manutenção']) + ([...gv.entries()].sort((x, y) => y[1].m - x[1].m).map(([n, a]) => row([esc(n), a.nm, brl(a.m)])).join('') || semDados(3))
    : isCusto
      ? head(['Veículo', 'Lançamentos', 'KM', 'Total']) + ([...gv.entries()].sort((x, y) => y[1].t - x[1].t).map(([n, a]) => row([esc(n), a.v, milhar(a.km), brl(a.t)])).join('') || semDados(4))
      : head(['Veículo', 'Visitas', 'KM', 'Combustível', 'Manutenção', 'Total visitas']) + ([...gv.entries()].sort((x, y) => y[1].km - x[1].km).map(([n, a]) => row([esc(n), a.v, milhar(a.km), brl(a.comb), brl(a.m), brl(a.t)])).join('') || semDados(6));

  $('#r-manut').innerHTML = head(['Data', 'Veículo', 'Serviço', 'Oficina', 'Valor']) + (ms.map((m) => row([fmtData(m.data), esc(m.veiculo), esc(m.tipo), esc(m.oficina || ''), brl(m.valor)])).join('') + (ms.length ? row(['<b>Total</b>', '', '', '', `<b>${brl(totM)}</b>`], 'tot') : semDados(5)));
}
