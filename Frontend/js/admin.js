const DOM_JONNYS_CFG = window.DOM_JONNYS_CONFIG || {};
const API_AGENDAMENTOS = DOM_JONNYS_CFG.API_AGENDAMENTOS || 'http://localhost:8080/api/agendamentos';
const API_PROFISSIONAIS = DOM_JONNYS_CFG.API_PROFISSIONAIS || 'http://localhost:8080/api/profissionais';
const API_BASE_URL = (DOM_JONNYS_CFG.API_BASE_URL || API_AGENDAMENTOS.replace(/\/api\/agendamentos\/?$/, '')).replace(/\/+$/, '');
const API_AUTH_LOGIN = DOM_JONNYS_CFG.API_AUTH_LOGIN || `${API_BASE_URL}/api/auth/login`;

const SESSION_AUTH_KEY = 'domjonnys_auth_session';
const SERVICOS_ADMIN_KEY = 'domjonnys_servicos';

const SERVICOS_ADMIN_PADRAO = [
    { id: 'corte', nome: 'Corte de Cabelo', preco: 35, duracaoMin: 30, ativo: true },
    { id: 'barba', nome: 'Barba', preco: 25, duracaoMin: 30, ativo: true },
    { id: 'combo', nome: 'Corte + Barba', preco: 55, duracaoMin: 60, ativo: true },
    { id: 'pezinho', nome: 'Acabamento / Pezinho', preco: 15, duracaoMin: 30, ativo: true }
];

const acoesEmAndamento = new Set();
const acoesProfissionalEmAndamento = new Set();

let todosAgendamentosCache = [];
let todosProfissionaisCache = [];

let filtroDataAtual = '';
let filtroStatusAtual = 'TODOS';
let filtroProfissionalAtual = 'TODOS';
let salvandoProfissional = false;
let salvandoEncaixe = false;
let fazendoLogin = false;

function escapeHtml(valor) {
    return String(valor ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatarDataBR(dataISO) {
    if (!dataISO) return '';
    const partes = String(dataISO).split('-');
    if (partes.length === 3) {
        return `${partes[2]}/${partes[1]}/${partes[0]}`;
    }
    return dataISO;
}

function obterSessaoAuth() {
    try {
        const bruta = sessionStorage.getItem(SESSION_AUTH_KEY);
        if (!bruta) return null;
        const parsed = JSON.parse(bruta);
        if (parsed && parsed.token && parsed.role) {
            return {
                token: String(parsed.token),
                id: parsed.id != null ? Number(parsed.id) : null,
                nome: String(parsed.nome || ''),
                email: String(parsed.email || ''),
                role: String(parsed.role).toUpperCase()
            };
        }
        return null;
    } catch {
        return null;
    }
}

function salvarSessaoAuth(sessao) {
    sessionStorage.setItem(SESSION_AUTH_KEY, JSON.stringify(sessao));
}

function limparSessaoAuth() {
    sessionStorage.removeItem(SESSION_AUTH_KEY);
    todosAgendamentosCache = [];
    todosProfissionaisCache = [];
    filtroProfissionalAtual = 'TODOS';
}

function estaAutenticado() {
    return Boolean(obterSessaoAuth());
}

function ehAdmin() {
    const sessao = obterSessaoAuth();
    return Boolean(sessao && sessao.role === 'ADMIN');
}

function montarHeadersAuth(incluirJson = false) {
    const headers = {};
    if (incluirJson) {
        headers['Content-Type'] = 'application/json';
    }
    const sessao = obterSessaoAuth();
    if (sessao && sessao.token) {
        headers['Authorization'] = `Bearer ${sessao.token}`;
    }
    return headers;
}

function obterTabelaPai() {
    const tabela = document.getElementById('tabelaAgendamentos');
    return tabela ? tabela.closest('table') : null;
}

function obterElementoMensagem() {
    let msgEl = document.getElementById('mensagemAdmin');
    if (msgEl) return msgEl;

    const tabelaPai = obterTabelaPai();
    if (!tabelaPai || !tabelaPai.parentNode) return null;

    msgEl = document.createElement('div');
    msgEl.id = 'mensagemAdmin';
    msgEl.style.marginTop = '12px';
    msgEl.style.fontWeight = 'bold';
    tabelaPai.parentNode.insertBefore(msgEl, tabelaPai);
    return msgEl;
}

function mostrarMensagemAdmin(texto, erro = false) {
    const msgEl = obterElementoMensagem();
    if (!msgEl) return;

    msgEl.textContent = texto;
    msgEl.style.color = erro ? '#dc2626' : '#16a34a';
}

function obterServicosAdmin() {
    try {
        const bruta = localStorage.getItem(SERVICOS_ADMIN_KEY);
        if (!bruta) {
            localStorage.setItem(SERVICOS_ADMIN_KEY, JSON.stringify(SERVICOS_ADMIN_PADRAO));
            return [...SERVICOS_ADMIN_PADRAO];
        }
        const lista = JSON.parse(bruta);
        return Array.isArray(lista) ? lista : [...SERVICOS_ADMIN_PADRAO];
    } catch {
        return [...SERVICOS_ADMIN_PADRAO];
    }
}

function salvarServicosAdmin(lista) {
    localStorage.setItem(SERVICOS_ADMIN_KEY, JSON.stringify(lista));
}

function popularSelectServicosEncaixe() {
    const selectSrv = document.getElementById('servicoEncaixe');
    if (!selectSrv) return;

    const valorAnterior = selectSrv.value;
    const ativos = obterServicosAdmin().filter((s) => s.ativo !== false);
    const lista = ativos.length > 0 ? ativos : SERVICOS_ADMIN_PADRAO;

    selectSrv.innerHTML = '';
    lista.forEach((srv) => {
        const opt = document.createElement('option');
        opt.value = srv.nome;
        const precoFmt = Number(srv.preco || 0).toFixed(2).replace('.', ',');
        opt.textContent = `${srv.nome} (R$ ${precoFmt})`;
        selectSrv.appendChild(opt);
    });

    if (valorAnterior && Array.from(selectSrv.options).some((o) => o.value === valorAnterior)) {
        selectSrv.value = valorAnterior;
    }
}

function popularSelectProfissionaisEncaixe() {
    const sessao = obterSessaoAuth();
    const selectProf = document.getElementById('profissionalEncaixe');
    const labelProf = document.getElementById('labelProfissionalEncaixe');
    if (!selectProf || !sessao) return;

    if (sessao.role === 'ADMIN') {
        if (labelProf) labelProf.style.display = 'inline-block';
        selectProf.style.display = 'inline-block';

        const valorAnterior = selectProf.value;
        selectProf.innerHTML = '';

        todosProfissionaisCache
            .filter((p) => p.ativo !== false)
            .forEach((p) => {
                const opt = document.createElement('option');
                opt.value = String(p.id);
                opt.textContent = p.nome;
                selectProf.appendChild(opt);
            });

        if (valorAnterior && Array.from(selectProf.options).some((o) => o.value === valorAnterior)) {
            selectProf.value = valorAnterior;
        }
    } else {
        if (labelProf) labelProf.style.display = 'none';
        selectProf.style.display = 'none';
        selectProf.innerHTML = sessao.id != null
            ? `<option value="${escapeHtml(sessao.id)}">${escapeHtml(sessao.nome)}</option>`
            : '';
    }
}

function renderizarServicosAdmin() {
    const listaEl = document.getElementById('listaServicosAdmin');
    if (!listaEl) return;

    if (!ehAdmin()) {
        listaEl.innerHTML = '';
        popularSelectServicosEncaixe();
        return;
    }

    const servicos = obterServicosAdmin();
    if (servicos.length === 0) {
        listaEl.innerHTML = '<p style="margin: 0; font-size: 0.95rem; color: #111827;">Nenhum serviço cadastrado ainda.</p>';
        popularSelectServicosEncaixe();
        return;
    }

    listaEl.innerHTML = '';
    servicos.forEach((srv) => {
        const ativo = srv.ativo !== false;
        const precoFmt = Number(srv.preco || 0).toFixed(2).replace('.', ',');
        const duracao = Number(srv.duracaoMin || 30);

        const card = document.createElement('div');
        card.style.backgroundColor = '#ffffff';
        card.style.color = '#111827';
        card.style.border = '1px solid #cbd5e1';
        card.style.borderRadius = '8px';
        card.style.padding = '10px 12px';
        card.style.display = 'flex';
        card.style.flexWrap = 'wrap';
        card.style.justifyContent = 'space-between';
        card.style.alignItems = 'center';
        card.style.gap = '10px';

        const info = document.createElement('div');
        info.style.color = '#111827';
        const statusBadge = ativo
            ? '<span class="status-confirmado">Ativo</span>'
            : '<span class="status-pendente">Inativo</span>';
        info.innerHTML = `<strong style="color: #111827;">${escapeHtml(srv.nome)}</strong> — R$ ${escapeHtml(precoFmt)} (${escapeHtml(duracao)} min) ${statusBadge}`;

        const acoes = document.createElement('div');
        acoes.style.display = 'flex';
        acoes.style.gap = '8px';
        acoes.style.flexWrap = 'wrap';

        const btnStatus = document.createElement('button');
        btnStatus.type = 'button';
        btnStatus.textContent = ativo ? 'Desativar' : 'Ativar';
        btnStatus.style.minHeight = '38px';
        btnStatus.style.padding = '6px 12px';
        btnStatus.style.fontSize = '0.9rem';
        btnStatus.addEventListener('click', () => {
            const atual = obterServicosAdmin().map((s) =>
                String(s.id) === String(srv.id) ? { ...s, ativo: s.ativo === false } : s
            );
            salvarServicosAdmin(atual);
            mostrarMensagemAdmin('Status do serviço atualizado.');
            renderizarServicosAdmin();
        });

        const btnExcluir = document.createElement('button');
        btnExcluir.type = 'button';
        btnExcluir.className = 'btn-cancelar';
        btnExcluir.textContent = 'Excluir';
        btnExcluir.addEventListener('click', () => {
            const filtrada = obterServicosAdmin().filter((s) => String(s.id) !== String(srv.id));
            salvarServicosAdmin(filtrada);
            mostrarMensagemAdmin('Serviço removido.');
            renderizarServicosAdmin();
        });

        acoes.appendChild(btnStatus);
        acoes.appendChild(btnExcluir);
        card.appendChild(info);
        card.appendChild(acoes);
        listaEl.appendChild(card);
    });

    popularSelectServicosEncaixe();
}

async function realizarLogin(email, senha) {
    if (fazendoLogin) return;

    const emailLimpo = String(email || '').trim();
    const senhaLimpa = String(senha || '');

    if (!emailLimpo || !senhaLimpa) {
        mostrarMensagemAdmin('Informe e-mail e senha.', true);
        return;
    }

    const btnEntrar = document.getElementById('btnEntrarAuth');
    fazendoLogin = true;
    if (btnEntrar) btnEntrar.disabled = true;
    mostrarMensagemAdmin('Entrando...');

    try {
        const resp = await fetch(API_AUTH_LOGIN, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: emailLimpo, senha: senhaLimpa })
        });

        if (!resp.ok) {
            const erroTexto = await resp.text();
            mostrarMensagemAdmin(erroTexto || `Falha no login (HTTP ${resp.status}).`, true);
            return;
        }

        const dados = await resp.json();
        if (!dados || !dados.token) {
            mostrarMensagemAdmin('Resposta de autenticação inválida.', true);
            return;
        }

        salvarSessaoAuth({
            token: dados.token,
            id: dados.id,
            nome: dados.nome,
            email: dados.email || emailLimpo,
            role: dados.role || 'BARBEIRO'
        });

        const inputSenha = document.getElementById('inputSenhaAuth');
        if (inputSenha) inputSenha.value = '';

        mostrarMensagemAdmin(`Bem-vindo, ${dados.nome || dados.email}!`);
        atualizarVisibilidadeAuth();
        await carregarProfissionais();
        renderizarServicosAdmin();
        await window.carregarAgendamentos();
    } catch (err) {
        console.error('Erro ao realizar login:', err);
        mostrarMensagemAdmin('Falha de comunicação com o servidor ao entrar.', true);
    } finally {
        fazendoLogin = false;
        if (btnEntrar) btnEntrar.disabled = false;
    }
}

function montarControlesAdmin() {
    const tabelaPai = obterTabelaPai();
    if (!tabelaPai || !tabelaPai.parentNode) return;

    if (!document.getElementById('painelAuthAdmin')) {
        const boxAuth = document.createElement('section');
        boxAuth.id = 'painelAuthAdmin';
        boxAuth.style.backgroundColor = '#f1f5f9';
        boxAuth.style.color = '#111827';
        boxAuth.style.border = '1px solid #e2e8f0';
        boxAuth.style.borderRadius = '10px';
        boxAuth.style.padding = '14px';
        boxAuth.style.margin = '14px 0';
        boxAuth.innerHTML = `
            <form id="formLoginAdmin" autocomplete="on" style="display: flex; flex-wrap: wrap; gap: 10px; align-items: center;">
                <input type="email" id="inputEmailAuth" placeholder="E-mail da conta" required style="background-color: #ffffff; color: #111827; border: 1px solid #cbd5e1; padding: 8px 10px; border-radius: 6px; min-width: 220px;">
                <input type="password" id="inputSenhaAuth" placeholder="Senha" required style="background-color: #ffffff; color: #111827; border: 1px solid #cbd5e1; padding: 8px 10px; border-radius: 6px; min-width: 180px;">
                <button type="submit" id="btnEntrarAuth">Entrar</button>
            </form>
            <div id="infoSessaoAdmin" style="display: none; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
                <span id="textoSessaoAdmin"></span>
                <button type="button" id="btnSairAuth">Sair</button>
            </div>
        `;
        tabelaPai.parentNode.insertBefore(boxAuth, tabelaPai);

        const formLogin = document.getElementById('formLoginAdmin');
        formLogin.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('inputEmailAuth')?.value || '';
            const senha = document.getElementById('inputSenhaAuth')?.value || '';
            await realizarLogin(email, senha);
        });

        const btnSair = document.getElementById('btnSairAuth');
        btnSair.addEventListener('click', () => {
            limparSessaoAuth();
            mostrarMensagemAdmin('Sessão encerrada.');
            atualizarVisibilidadeAuth();
            renderizarProfissionais();
            renderizarServicosAdmin();
            renderizarTabela();
        });
    }

    if (!document.getElementById('painelProfissionaisAdmin')) {
        const boxProf = document.createElement('section');
        boxProf.id = 'painelProfissionaisAdmin';
        boxProf.style.backgroundColor = '#f1f5f9';
        boxProf.style.color = '#111827';
        boxProf.style.border = '1px solid #e2e8f0';
        boxProf.style.borderRadius = '10px';
        boxProf.style.padding = '14px';
        boxProf.style.margin = '14px 0';
        boxProf.innerHTML = `
            <h3 style="margin: 0 0 10px; font-size: 1.05rem; color: #111827;">Profissionais e Contas</h3>
            <form id="formProfissionalAdmin" autocomplete="off" style="display: flex; flex-direction: column; gap: 10px;">
                <input type="text" id="nomeProfissional" placeholder="Nome do profissional (ex: Carlos)" required style="background-color: #ffffff; color: #111827; border: 1px solid #cbd5e1; padding: 8px 10px; border-radius: 6px;">
                <input type="text" id="especialidadeProfissional" placeholder="Especialidade (ex: Corte, Barba, Estética)" style="background-color: #ffffff; color: #111827; border: 1px solid #cbd5e1; padding: 8px 10px; border-radius: 6px;">
                <input type="email" id="emailProfissional" placeholder="E-mail de acesso (ex: carlos@domjonnys.com)" required style="background-color: #ffffff; color: #111827; border: 1px solid #cbd5e1; padding: 8px 10px; border-radius: 6px;">
                <input type="password" id="senhaProfissional" placeholder="Senha inicial (mín. 6 caracteres)" minlength="6" required style="background-color: #ffffff; color: #111827; border: 1px solid #cbd5e1; padding: 8px 10px; border-radius: 6px;">
                <select id="roleProfissional" style="background-color: #ffffff; color: #111827; border: 1px solid #cbd5e1; padding: 8px 10px; border-radius: 6px;">
                    <option value="BARBEIRO">BARBEIRO (agenda própria)</option>
                    <option value="ADMIN">ADMIN (acesso total)</option>
                </select>
                <button type="submit" id="btnSalvarProfissional">Cadastrar profissional</button>
            </form>
            <div id="listaProfissionaisAdmin" style="margin-top: 12px; display: flex; flex-direction: column; gap: 8px;"></div>
        `;
        tabelaPai.parentNode.insertBefore(boxProf, tabelaPai);

        const formProf = document.getElementById('formProfissionalAdmin');
        formProf.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!ehAdmin() || salvandoProfissional) return;

            const nomeInput = document.getElementById('nomeProfissional');
            const espInput = document.getElementById('especialidadeProfissional');
            const emailInput = document.getElementById('emailProfissional');
            const senhaInput = document.getElementById('senhaProfissional');
            const roleInput = document.getElementById('roleProfissional');
            const btnSalvar = document.getElementById('btnSalvarProfissional');

            const nome = nomeInput.value.trim();
            const especialidade = espInput.value.trim();
            const email = emailInput.value.trim().toLowerCase();
            const senha = senhaInput.value;
            const role = (roleInput?.value || 'BARBEIRO').toUpperCase();

            if (!nome || !email || senha.length < 6) {
                mostrarMensagemAdmin('Preencha nome, e-mail e senha com pelo menos 6 caracteres.', true);
                return;
            }

            salvandoProfissional = true;
            if (btnSalvar) btnSalvar.disabled = true;
            mostrarMensagemAdmin('Cadastrando profissional...');

            try {
                const resp = await fetch(API_PROFISSIONAIS, {
                    method: 'POST',
                    headers: montarHeadersAuth(true),
                    body: JSON.stringify({ nome, especialidade, email, senha, role })
                });

                if (resp.status === 401 || resp.status === 403) {
                    tratarSessaoExpirada(resp.status);
                    return;
                }

                if (resp.ok) {
                    nomeInput.value = '';
                    espInput.value = '';
                    emailInput.value = '';
                    senhaInput.value = '';
                    if (roleInput) roleInput.value = 'BARBEIRO';
                    mostrarMensagemAdmin('Profissional e conta cadastrados com sucesso!');
                    await carregarProfissionais();
                } else {
                    const msgErro = await resp.text();
                    mostrarMensagemAdmin(msgErro || `Erro ao cadastrar profissional (HTTP ${resp.status}).`, true);
                }
            } catch (err) {
                console.error('Erro ao cadastrar profissional:', err);
                mostrarMensagemAdmin('Falha de comunicação com o servidor ao cadastrar profissional.', true);
            } finally {
                salvandoProfissional = false;
                if (btnSalvar) btnSalvar.disabled = false;
            }
        });
    }

    if (!document.getElementById('painelServicosAdmin')) {
        const boxSrv = document.createElement('section');
        boxSrv.id = 'painelServicosAdmin';
        boxSrv.style.backgroundColor = '#f1f5f9';
        boxSrv.style.color = '#111827';
        boxSrv.style.border = '1px solid #e2e8f0';
        boxSrv.style.borderRadius = '10px';
        boxSrv.style.padding = '14px';
        boxSrv.style.margin = '14px 0';
        boxSrv.innerHTML = `
            <h3 style="margin: 0 0 10px; font-size: 1.05rem; color: #111827;">Serviços</h3>
            <form id="formServicoAdmin" autocomplete="off" style="display: flex; flex-direction: column; gap: 10px;">
                <input type="text" id="nomeServicoAdmin" placeholder="Nome do serviço (ex: Platinado / Luzes)" required style="background-color: #ffffff; color: #111827; border: 1px solid #cbd5e1; padding: 8px 10px; border-radius: 6px;">
                <input type="number" id="precoServicoAdmin" min="0" step="0.50" placeholder="Preço em R$ (ex: 80)" required style="background-color: #ffffff; color: #111827; border: 1px solid #cbd5e1; padding: 8px 10px; border-radius: 6px;">
                <input type="number" id="duracaoServicoAdmin" min="15" step="15" value="30" placeholder="Duração em min (ex: 30)" required style="background-color: #ffffff; color: #111827; border: 1px solid #cbd5e1; padding: 8px 10px; border-radius: 6px;">
                <button type="submit" id="btnSalvarServico">Adicionar serviço</button>
            </form>
            <div id="listaServicosAdmin" style="margin-top: 12px; display: flex; flex-direction: column; gap: 8px;"></div>
        `;
        tabelaPai.parentNode.insertBefore(boxSrv, tabelaPai);

        const formSrv = document.getElementById('formServicoAdmin');
        formSrv.addEventListener('submit', (e) => {
            e.preventDefault();
            if (!ehAdmin()) return;

            const nomeInput = document.getElementById('nomeServicoAdmin');
            const precoInput = document.getElementById('precoServicoAdmin');
            const duracaoInput = document.getElementById('duracaoServicoAdmin');

            const nome = (nomeInput?.value || '').trim();
            const preco = Number(precoInput?.value || 0);
            const duracaoMin = Number(duracaoInput?.value || 30);

            if (!nome) {
                mostrarMensagemAdmin('Informe o nome do serviço.', true);
                return;
            }

            const lista = obterServicosAdmin();
            lista.push({
                id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                nome,
                preco: Number.isNaN(preco) ? 0 : preco,
                duracaoMin: Number.isNaN(duracaoMin) ? 30 : duracaoMin,
                ativo: true
            });

            salvarServicosAdmin(lista);
            formSrv.reset();
            if (duracaoInput) duracaoInput.value = '30';
            mostrarMensagemAdmin('Serviço adicionado com sucesso!');
            renderizarServicosAdmin();
        });
    }

    if (!document.getElementById('painelEncaixeAdmin')) {
        const boxEncaixe = document.createElement('section');
        boxEncaixe.id = 'painelEncaixeAdmin';
        boxEncaixe.style.backgroundColor = '#f1f5f9';
        boxEncaixe.style.color = '#111827';
        boxEncaixe.style.border = '1px solid #e2e8f0';
        boxEncaixe.style.borderRadius = '10px';
        boxEncaixe.style.padding = '14px';
        boxEncaixe.style.margin = '14px 0';
        boxEncaixe.innerHTML = `
            <h3 style="margin: 0 0 10px; font-size: 1.05rem; color: #111827;">Novo agendamento (cliente sem cadastro / encaixe)</h3>
            <form id="formEncaixeAdmin" autocomplete="off" style="display: flex; flex-wrap: wrap; gap: 10px; align-items: center;">
                <input type="text" id="clienteEncaixe" placeholder="Nome e contato (ex: Marcos - 61 99999-9999)" required style="flex: 1 1 240px; background-color: #ffffff; color: #111827; border: 1px solid #cbd5e1; padding: 8px 10px; border-radius: 6px;">
                <label id="labelProfissionalEncaixe" for="profissionalEncaixe" style="display: none; color: #111827;">Profissional:</label>
                <select id="profissionalEncaixe" style="background-color: #ffffff; color: #111827; border: 1px solid #cbd5e1; padding: 8px 10px; border-radius: 6px;"></select>
                <select id="servicoEncaixe" required style="background-color: #ffffff; color: #111827; border: 1px solid #cbd5e1; padding: 8px 10px; border-radius: 6px;"></select>
                <input type="date" id="dataEncaixe" required style="background-color: #ffffff; color: #111827; border: 1px solid #cbd5e1; padding: 8px 10px; border-radius: 6px;">
                <input type="time" id="horarioEncaixe" required style="background-color: #ffffff; color: #111827; border: 1px solid #cbd5e1; padding: 8px 10px; border-radius: 6px;">
                <button type="submit" id="btnSalvarEncaixe">Agendar encaixe</button>
            </form>
        `;
        tabelaPai.parentNode.insertBefore(boxEncaixe, tabelaPai);

        const formEncaixe = document.getElementById('formEncaixeAdmin');
        formEncaixe.addEventListener('submit', async (e) => {
            e.preventDefault();
            const sessao = obterSessaoAuth();
            if (!sessao || salvandoEncaixe) return;

            const clienteInfo = document.getElementById('clienteEncaixe')?.value.trim() || '';
            const servico = document.getElementById('servicoEncaixe')?.value || '';
            const data = document.getElementById('dataEncaixe')?.value || '';
            const horario = document.getElementById('horarioEncaixe')?.value || '';
            const profissionalId = sessao.role === 'ADMIN'
                ? Number(document.getElementById('profissionalEncaixe')?.value)
                : sessao.id;

            if (!clienteInfo || !servico || !data || !horario || !profissionalId) {
                mostrarMensagemAdmin('Preencha cliente, serviço, data e horário.', true);
                return;
            }

            salvandoEncaixe = true;
            const btnSalvar = document.getElementById('btnSalvarEncaixe');
            if (btnSalvar) btnSalvar.disabled = true;
            mostrarMensagemAdmin('Registrando encaixe...');

            try {
                const resp = await fetch(API_AGENDAMENTOS, {
                    method: 'POST',
                    headers: montarHeadersAuth(true),
                    body: JSON.stringify({
                        clienteInfo,
                        profissionalId,
                        servico,
                        data,
                        horario
                    })
                });

                if (resp.status === 401 || resp.status === 403) {
                    tratarSessaoExpirada(resp.status);
                    return;
                }

                if (resp.ok) {
                    formEncaixe.reset();
                    popularSelectServicosEncaixe();
                    popularSelectProfissionaisEncaixe();
                    mostrarMensagemAdmin('Encaixe agendado com sucesso!');
                    await window.carregarAgendamentos();
                } else {
                    const erroTexto = await resp.text();
                    mostrarMensagemAdmin(erroTexto || `Erro ao agendar encaixe (HTTP ${resp.status}).`, true);
                }
            } catch (err) {
                console.error('Erro ao agendar encaixe:', err);
                mostrarMensagemAdmin('Falha de comunicação ao registrar encaixe.', true);
            } finally {
                salvandoEncaixe = false;
                if (btnSalvar) btnSalvar.disabled = false;
            }
        });
    }

    if (!document.getElementById('filtrosAdmin')) {
        const boxFiltros = document.createElement('div');
        boxFiltros.id = 'filtrosAdmin';
        boxFiltros.innerHTML = `
            <label for="filtroProfissionalAdmin" id="labelFiltroProfissional">Profissional:</label>
            <select id="filtroProfissionalAdmin">
                <option value="TODOS">Todos</option>
            </select>
            <label for="filtroDataAdmin">Data:</label>
            <input type="date" id="filtroDataAdmin">
            <label for="filtroStatusAdmin">Status:</label>
            <select id="filtroStatusAdmin">
                <option value="TODOS">Todos</option>
                <option value="PENDENTE">Pendente</option>
                <option value="CONFIRMADO">Confirmado</option>
            </select>
            <button type="button" id="btnLimparFiltrosAdmin">Limpar filtros</button>
        `;
        tabelaPai.parentNode.insertBefore(boxFiltros, tabelaPai);

        document.getElementById('filtroProfissionalAdmin').addEventListener('change', (e) => {
            filtroProfissionalAtual = e.target.value;
            renderizarTabela();
        });

        document.getElementById('filtroDataAdmin').addEventListener('change', (e) => {
            filtroDataAtual = e.target.value;
            renderizarTabela();
        });

        document.getElementById('filtroStatusAdmin').addEventListener('change', (e) => {
            filtroStatusAtual = e.target.value;
            renderizarTabela();
        });

        document.getElementById('btnLimparFiltrosAdmin').addEventListener('click', () => {
            filtroProfissionalAtual = ehAdmin() ? 'TODOS' : String(obterSessaoAuth()?.id ?? 'TODOS');
            filtroDataAtual = '';
            filtroStatusAtual = 'TODOS';
            const selProf = document.getElementById('filtroProfissionalAdmin');
            if (selProf) selProf.value = filtroProfissionalAtual;
            document.getElementById('filtroDataAdmin').value = '';
            document.getElementById('filtroStatusAdmin').value = 'TODOS';
            renderizarTabela();
        });
    }

    atualizarVisibilidadeAuth();
}

function atualizarVisibilidadeAuth() {
    const sessao = obterSessaoAuth();
    const autenticado = Boolean(sessao);
    const admin = Boolean(sessao && sessao.role === 'ADMIN');

    const formLogin = document.getElementById('formLoginAdmin');
    const infoSessao = document.getElementById('infoSessaoAdmin');
    const textoSessao = document.getElementById('textoSessaoAdmin');
    const boxProf = document.getElementById('painelProfissionaisAdmin');
    const boxSrv = document.getElementById('painelServicosAdmin');
    const boxEncaixe = document.getElementById('painelEncaixeAdmin');
    const boxFiltros = document.getElementById('filtrosAdmin');
    const labelFiltroProf = document.getElementById('labelFiltroProfissional');
    const selFiltroProf = document.getElementById('filtroProfissionalAdmin');

    if (formLogin) formLogin.style.display = autenticado ? 'none' : 'flex';
    if (infoSessao) infoSessao.style.display = autenticado ? 'flex' : 'none';
    if (textoSessao && sessao) {
        textoSessao.innerHTML = `Logado como <strong>${escapeHtml(sessao.nome || sessao.email)}</strong> (${escapeHtml(sessao.role)})`;
    }

    if (boxProf) boxProf.style.display = admin ? 'block' : 'none';
    if (boxSrv) boxSrv.style.display = admin ? 'block' : 'none';
    if (boxEncaixe) boxEncaixe.style.display = autenticado ? 'block' : 'none';
    if (boxFiltros) boxFiltros.style.display = autenticado ? 'flex' : 'none';

    if (labelFiltroProf) labelFiltroProf.style.display = admin ? 'inline-block' : 'none';
    if (selFiltroProf) selFiltroProf.style.display = admin ? 'inline-block' : 'none';

    popularSelectServicosEncaixe();
    popularSelectProfissionaisEncaixe();
}

function tratarSessaoExpirada(status) {
    limparSessaoAuth();
    atualizarVisibilidadeAuth();
    renderizarProfissionais();
    renderizarServicosAdmin();
    renderizarTabela();
    mostrarMensagemAdmin(
        status === 403
            ? 'Acesso negado para este perfil. Entre com uma conta autorizada.'
            : 'Sessão expirada ou inválida. Faça login novamente.',
        true
    );
}

function popularFiltroProfissionais() {
    const selectFiltro = document.getElementById('filtroProfissionalAdmin');
    if (!selectFiltro) return;

    const sessao = obterSessaoAuth();
    if (!sessao || sessao.role !== 'ADMIN') {
        filtroProfissionalAtual = sessao?.id != null ? String(sessao.id) : 'TODOS';
        return;
    }

    const valorAnterior = filtroProfissionalAtual;
    selectFiltro.innerHTML = '<option value="TODOS">Todos</option>';

    todosProfissionaisCache.forEach((prof) => {
        const option = document.createElement('option');
        option.value = String(prof.id);
        option.textContent = prof.ativo ? prof.nome : `${prof.nome} (Inativo)`;
        selectFiltro.appendChild(option);
    });

    const existeAnterior = Array.from(selectFiltro.options).some((opt) => opt.value === valorAnterior);
    filtroProfissionalAtual = existeAnterior ? valorAnterior : 'TODOS';
    selectFiltro.value = filtroProfissionalAtual;
}

function renderizarProfissionais() {
    const listaEl = document.getElementById('listaProfissionaisAdmin');
    if (!listaEl) return;

    if (!ehAdmin()) {
        listaEl.innerHTML = '';
        return;
    }

    if (todosProfissionaisCache.length === 0) {
        listaEl.innerHTML = '<p style="margin: 0; font-size: 0.95rem; color: #111827;">Nenhum profissional cadastrado ainda.</p>';
        return;
    }

    listaEl.innerHTML = '';
    todosProfissionaisCache.forEach((prof) => {
        const idNum = Number(prof.id);
        const ocupado = acoesProfissionalEmAndamento.has(idNum);
        const ativo = Boolean(prof.ativo);
        const roleProf = (prof.role || 'BARBEIRO').toUpperCase();

        const card = document.createElement('div');
        card.style.backgroundColor = '#ffffff';
        card.style.color = '#111827';
        card.style.border = '1px solid #cbd5e1';
        card.style.borderRadius = '8px';
        card.style.padding = '10px 12px';
        card.style.display = 'flex';
        card.style.flexWrap = 'wrap';
        card.style.justifyContent = 'space-between';
        card.style.alignItems = 'center';
        card.style.gap = '10px';

        const info = document.createElement('div');
        info.style.color = '#111827';
        const espTexto = prof.especialidade ? ` — ${escapeHtml(prof.especialidade)}` : '';
        const emailTexto = prof.email ? ` • ${escapeHtml(prof.email)}` : '';
        const roleBadge = ` <small>[${escapeHtml(roleProf)}]</small>`;
        const statusBadge = ativo
            ? '<span class="status-confirmado">Ativo</span>'
            : '<span class="status-pendente">Inativo</span>';
        info.innerHTML = `<strong style="color: #111827;">${escapeHtml(prof.nome)}</strong>${espTexto}${emailTexto}${roleBadge} ${statusBadge}`;

        const acoes = document.createElement('div');
        acoes.style.display = 'flex';
        acoes.style.gap = '8px';
        acoes.style.flexWrap = 'wrap';

        const btnStatus = document.createElement('button');
        btnStatus.type = 'button';
        btnStatus.textContent = ocupado ? 'Aguarde...' : (ativo ? 'Desativar' : 'Ativar');
        btnStatus.disabled = ocupado;
        btnStatus.style.minHeight = '38px';
        btnStatus.style.padding = '6px 12px';
        btnStatus.style.fontSize = '0.9rem';
        btnStatus.addEventListener('click', () => alternarStatusProfissional(idNum));

        const btnExcluir = document.createElement('button');
        btnExcluir.type = 'button';
        btnExcluir.className = 'btn-cancelar';
        btnExcluir.textContent = ocupado ? 'Aguarde...' : 'Excluir';
        btnExcluir.disabled = ocupado;
        btnExcluir.addEventListener('click', () => excluirProfissional(idNum, prof.nome));

        acoes.appendChild(btnStatus);
        acoes.appendChild(btnExcluir);

        card.appendChild(info);
        card.appendChild(acoes);
        listaEl.appendChild(card);
    });
}

async function carregarProfissionais() {
    if (!estaAutenticado()) {
        renderizarProfissionais();
        return;
    }

    try {
        const resp = await fetch(`${API_PROFISSIONAIS}?apenasAtivos=false`, {
            headers: montarHeadersAuth(false)
        });
        if (resp.status === 401) {
            tratarSessaoExpirada(401);
            return;
        }
        if (resp.ok) {
            const dados = await resp.json();
            todosProfissionaisCache = Array.isArray(dados) ? dados : [];
            popularFiltroProfissionais();
            popularSelectProfissionaisEncaixe();
            renderizarProfissionais();
        }
    } catch (err) {
        console.error('Erro ao carregar profissionais:', err);
    }
}

async function alternarStatusProfissional(id) {
    if (!ehAdmin() || acoesProfissionalEmAndamento.has(id)) return;

    acoesProfissionalEmAndamento.add(id);
    renderizarProfissionais();

    try {
        const resp = await fetch(`${API_PROFISSIONAIS}/${id}/status`, {
            method: 'PUT',
            headers: montarHeadersAuth(false)
        });
        if (resp.status === 401 || resp.status === 403) {
            tratarSessaoExpirada(resp.status);
            return;
        }
        if (resp.ok) {
            mostrarMensagemAdmin('Status do profissional atualizado.');
            await carregarProfissionais();
        } else {
            mostrarMensagemAdmin(`Erro ao atualizar profissional (HTTP ${resp.status}).`, true);
        }
    } catch (err) {
        console.error('Erro ao alternar status:', err);
        mostrarMensagemAdmin('Falha de comunicação ao atualizar profissional.', true);
    } finally {
        acoesProfissionalEmAndamento.delete(id);
        renderizarProfissionais();
    }
}

async function excluirProfissional(id, nome) {
    if (!ehAdmin() || acoesProfissionalEmAndamento.has(id)) return;

    if (!confirm(`Deseja realmente excluir o profissional "${nome || `#${id}`}"?`)) {
        return;
    }

    acoesProfissionalEmAndamento.add(id);
    renderizarProfissionais();

    try {
        const resp = await fetch(`${API_PROFISSIONAIS}/${id}`, {
            method: 'DELETE',
            headers: montarHeadersAuth(false)
        });
        if (resp.status === 401 || resp.status === 403) {
            tratarSessaoExpirada(resp.status);
            return;
        }
        if (resp.ok) {
            mostrarMensagemAdmin('Profissional excluído com sucesso.');
            await carregarProfissionais();
            await window.carregarAgendamentos();
        } else {
            mostrarMensagemAdmin(`Erro ao excluir profissional (HTTP ${resp.status}).`, true);
        }
    } catch (err) {
        console.error('Erro ao excluir profissional:', err);
        mostrarMensagemAdmin('Falha de comunicação ao excluir profissional.', true);
    } finally {
        acoesProfissionalEmAndamento.delete(id);
        renderizarProfissionais();
    }
}

function obterNomeProfissionalAgendamento(item) {
    if (item.profissionalNome) return item.profissionalNome;
    if (item.profissionalId != null) {
        const encontrado = todosProfissionaisCache.find((p) => Number(p.id) === Number(item.profissionalId));
        if (encontrado) return encontrado.nome;
    }
    const sessao = obterSessaoAuth();
    if (sessao && item.profissionalId != null && Number(item.profissionalId) === Number(sessao.id)) {
        return sessao.nome || 'Minha agenda';
    }
    return '—';
}

function renderizarTabela() {
    const tabela = document.getElementById('tabelaAgendamentos');
    if (!tabela) return;

    const sessao = obterSessaoAuth();
    if (!sessao) {
        tabela.innerHTML = '<tr><td colspan="8">Faça login com seu e-mail e senha para visualizar e gerenciar os agendamentos.</td></tr>';
        return;
    }

    const isAdmin = sessao.role === 'ADMIN';

    const filtrados = todosAgendamentosCache.filter((item) => {
        const statusItem = item.status || 'PENDENTE';
        const bateData = !filtroDataAtual || item.data === filtroDataAtual;
        const bateStatus = filtroStatusAtual === 'TODOS' || statusItem === filtroStatusAtual;

        if (!isAdmin) {
            const mesmoProf = sessao.id != null && Number(item.profissionalId) === Number(sessao.id);
            return bateData && bateStatus && mesmoProf;
        }

        const bateProf = filtroProfissionalAtual === 'TODOS' ||
            String(item.profissionalId ?? '') === filtroProfissionalAtual;
        return bateData && bateStatus && bateProf;
    });

    tabela.innerHTML = '';

    if (filtrados.length === 0) {
        tabela.innerHTML = '<tr><td colspan="8">Nenhum agendamento encontrado para os filtros selecionados.</td></tr>';
        return;
    }

    filtrados.forEach((item) => {
        const tr = document.createElement('tr');
        const idNum = Number(item.id);
        const ocupado = acoesEmAndamento.has(idNum);
        const statusTexto = item.status || 'PENDENTE';
        const statusClass = statusTexto === 'CONFIRMADO' ? 'status-confirmado' : 'status-pendente';
        const dataFormatada = formatarDataBR(item.data);
        const nomeProfissional = obterNomeProfissionalAgendamento(item);

        const botaoConfirmar = statusTexto !== 'CONFIRMADO'
            ? `<button type="button" class="btn-confirmar" ${ocupado ? 'disabled' : ''} onclick="confirmarAgendamento(${idNum})">${ocupado ? 'Aguarde...' : 'Confirmar'}</button>`
            : '';

        const botaoCancelar = `<button type="button" class="btn-cancelar" ${ocupado ? 'disabled' : ''} onclick="cancelarAgendamento(${idNum})">${ocupado ? 'Aguarde...' : 'Cancelar'}</button>`;

        tr.innerHTML = `
            <td data-label="ID">${escapeHtml(item.id)}</td>
            <td data-label="Cliente / Contato">${escapeHtml(item.clienteInfo)}</td>
            <td data-label="Profissional">${escapeHtml(nomeProfissional)}</td>
            <td data-label="Serviço">${escapeHtml(item.servico)}</td>
            <td data-label="Data">${escapeHtml(dataFormatada)}</td>
            <td data-label="Horário">${escapeHtml(item.horario)}</td>
            <td data-label="Status"><span class="${statusClass}">${escapeHtml(statusTexto)}</span></td>
            <td data-label="Ações">
                ${botaoConfirmar}
                ${botaoCancelar}
            </td>
        `;
        tabela.appendChild(tr);
    });
}

window.carregarAgendamentos = async function() {
    montarControlesAdmin();

    const tabela = document.getElementById('tabelaAgendamentos');
    if (!tabela) return;

    if (!estaAutenticado()) {
        renderizarProfissionais();
        renderizarServicosAdmin();
        renderizarTabela();
        return;
    }

    await carregarProfissionais();
    renderizarServicosAdmin();
    popularSelectProfissionaisEncaixe();
    tabela.innerHTML = '<tr><td colspan="8">A carregar agendamentos...</td></tr>';

    try {
        const response = await fetch(API_AGENDAMENTOS, {
            headers: montarHeadersAuth(false)
        });

        if (response.status === 401 || response.status === 403) {
            tratarSessaoExpirada(response.status);
            return;
        }

        if (response.ok) {
            const agendamentos = await response.json();
            todosAgendamentosCache = Array.isArray(agendamentos) ? [...agendamentos] : [];

            todosAgendamentosCache.sort((a, b) => {
                const chaveA = `${a.data || ''} ${a.horario || ''}`;
                const chaveB = `${b.data || ''} ${b.horario || ''}`;
                return chaveA.localeCompare(chaveB);
            });

            renderizarTabela();
        } else {
            tabela.innerHTML = '<tr><td colspan="8" style="color:red;">Erro ao carregar os agendamentos.</td></tr>';
            mostrarMensagemAdmin(`Erro ao carregar agendamentos (HTTP ${response.status}).`, true);
        }
    } catch (error) {
        console.error('Erro na requisição:', error);
        tabela.innerHTML = '<tr><td colspan="8" style="color:red;">Erro ao conectar com o servidor.</td></tr>';
        mostrarMensagemAdmin(
            `Erro ao conectar com o servidor (${API_BASE_URL || 'API'}).`,
            true
        );
    }
};

window.confirmarAgendamento = async function(id) {
    if (!estaAutenticado()) {
        mostrarMensagemAdmin('Faça login primeiro.', true);
        return;
    }

    const idNum = Number(id);
    if (acoesEmAndamento.has(idNum)) return;

    acoesEmAndamento.add(idNum);
    mostrarMensagemAdmin('Confirmando agendamento...');
    renderizarTabela();

    try {
        const response = await fetch(`${API_AGENDAMENTOS}/${idNum}/confirmar`, {
            method: 'PUT',
            headers: montarHeadersAuth(false)
        });

        if (response.status === 401 || response.status === 403) {
            acoesEmAndamento.delete(idNum);
            tratarSessaoExpirada(response.status);
            return;
        }

        if (response.ok) {
            acoesEmAndamento.delete(idNum);
            await window.carregarAgendamentos();
            mostrarMensagemAdmin(`Agendamento #${idNum} confirmado com sucesso!`);
        } else {
            const erroTexto = await response.text();
            acoesEmAndamento.delete(idNum);
            renderizarTabela();
            mostrarMensagemAdmin(erroTexto || `Erro ao confirmar agendamento (HTTP ${response.status}).`, true);
        }
    } catch (error) {
        console.error('Erro ao confirmar:', error);
        acoesEmAndamento.delete(idNum);
        renderizarTabela();
        mostrarMensagemAdmin('Falha de comunicação com o servidor ao confirmar.', true);
    }
};

window.cancelarAgendamento = async function(id) {
    if (!estaAutenticado()) {
        mostrarMensagemAdmin('Faça login primeiro.', true);
        return;
    }

    const idNum = Number(id);
    if (acoesEmAndamento.has(idNum)) return;

    if (!confirm('Tem a certeza de que deseja cancelar este agendamento?')) {
        return;
    }

    acoesEmAndamento.add(idNum);
    mostrarMensagemAdmin('Cancelando agendamento...');
    renderizarTabela();

    try {
        const response = await fetch(`${API_AGENDAMENTOS}/${idNum}`, {
            method: 'DELETE',
            headers: montarHeadersAuth(false)
        });

        if (response.status === 401 || response.status === 403) {
            acoesEmAndamento.delete(idNum);
            tratarSessaoExpirada(response.status);
            return;
        }

        if (response.ok) {
            acoesEmAndamento.delete(idNum);
            await window.carregarAgendamentos();
            mostrarMensagemAdmin(`Agendamento #${idNum} cancelado com sucesso!`);
        } else {
            const erroTexto = await response.text();
            acoesEmAndamento.delete(idNum);
            renderizarTabela();
            mostrarMensagemAdmin(erroTexto || `Erro ao apagar agendamento (HTTP ${response.status}).`, true);
        }
    } catch (error) {
        console.error('Erro ao cancelar:', error);
        acoesEmAndamento.delete(idNum);
        renderizarTabela();
        mostrarMensagemAdmin('Falha de comunicação com o servidor ao cancelar.', true);
    }
};

document.addEventListener('DOMContentLoaded', window.carregarAgendamentos);