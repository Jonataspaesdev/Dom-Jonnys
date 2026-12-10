const DOM_JONNYS_CFG = window.DOM_JONNYS_CONFIG || {};
const API_AGENDAMENTOS = DOM_JONNYS_CFG.API_AGENDAMENTOS || 'http://localhost:8080/api/agendamentos';
const API_PROFISSIONAIS = DOM_JONNYS_CFG.API_PROFISSIONAIS || 'http://localhost:8080/api/profissionais';
const PIN_ADMIN = '1234';
const SESSION_PIN_KEY = 'domjonnys_admin_unlocked';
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

function estaDesbloqueado() {
    return sessionStorage.getItem(SESSION_PIN_KEY) === 'true';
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

function renderizarServicosAdmin() {
    const listaEl = document.getElementById('listaServicosAdmin');
    if (!listaEl) return;

    if (!estaDesbloqueado()) {
        listaEl.innerHTML = '';
        return;
    }

    const servicos = obterServicosAdmin();
    if (servicos.length === 0) {
        listaEl.innerHTML = '<p style="margin: 0; font-size: 0.95rem; color: #111827;">Nenhum serviço cadastrado ainda.</p>';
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
}

function montarControlesAdmin() {
    const tabelaPai = obterTabelaPai();
    if (!tabelaPai || !tabelaPai.parentNode) return;

    if (!document.getElementById('painelPinAdmin')) {
        const boxPin = document.createElement('div');
        boxPin.id = 'painelPinAdmin';
        boxPin.innerHTML = `
            <label for="inputPinAdmin"><strong>PIN do Barbeiro:</strong></label>
            <input type="password" id="inputPinAdmin" placeholder="Digite o PIN">
            <button type="button" id="btnDesbloquearPin">Desbloquear</button>
            <button type="button" id="btnBloquearPin" style="display: none;">Bloquear</button>
        `;
        tabelaPai.parentNode.insertBefore(boxPin, tabelaPai);

        const inputPin = document.getElementById('inputPinAdmin');
        const btnDesbloquear = document.getElementById('btnDesbloquearPin');
        const btnBloquear = document.getElementById('btnBloquearPin');

        const validarPin = () => {
            if (inputPin.value.trim() === PIN_ADMIN) {
                sessionStorage.setItem(SESSION_PIN_KEY, 'true');
                inputPin.value = '';
                mostrarMensagemAdmin('Painel administrativo desbloqueado.');
                atualizarVisibilidadePin();
                carregarProfissionais();
                renderizarServicosAdmin();
                window.carregarAgendamentos();
            } else {
                mostrarMensagemAdmin('PIN incorreto.', true);
            }
        };

        btnDesbloquear.addEventListener('click', validarPin);
        inputPin.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                validarPin();
            }
        });

        btnBloquear.addEventListener('click', () => {
            sessionStorage.removeItem(SESSION_PIN_KEY);
            mostrarMensagemAdmin('Painel bloqueado.');
            atualizarVisibilidadePin();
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
            <h3 style="margin: 0 0 10px; font-size: 1.05rem; color: #111827;">Profissionais</h3>
            <form id="formProfissionalAdmin" autocomplete="off" style="display: flex; flex-direction: column; gap: 10px;">
                <input type="text" id="nomeProfissional" placeholder="Nome do profissional (ex: Carlos)" required style="background-color: #ffffff; color: #111827; border: 1px solid #cbd5e1; padding: 8px 10px; border-radius: 6px;">
                <input type="text" id="especialidadeProfissional" placeholder="Especialidade (ex: Corte, Barba, Estética)" style="background-color: #ffffff; color: #111827; border: 1px solid #cbd5e1; padding: 8px 10px; border-radius: 6px;">
                <button type="submit" id="btnSalvarProfissional">Cadastrar profissional</button>
            </form>
            <div id="listaProfissionaisAdmin" style="margin-top: 12px; display: flex; flex-direction: column; gap: 8px;"></div>
        `;
        tabelaPai.parentNode.insertBefore(boxProf, tabelaPai);

        const formProf = document.getElementById('formProfissionalAdmin');
        formProf.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!estaDesbloqueado() || salvandoProfissional) return;

            const nomeInput = document.getElementById('nomeProfissional');
            const espInput = document.getElementById('especialidadeProfissional');
            const btnSalvar = document.getElementById('btnSalvarProfissional');

            const nome = nomeInput.value.trim();
            const especialidade = espInput.value.trim();

            if (!nome) {
                mostrarMensagemAdmin('Informe o nome do profissional.', true);
                return;
            }

            salvandoProfissional = true;
            if (btnSalvar) btnSalvar.disabled = true;
            mostrarMensagemAdmin('Cadastrando profissional...');

            try {
                const resp = await fetch(API_PROFISSIONAIS, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ nome, especialidade })
                });

                if (resp.ok) {
                    nomeInput.value = '';
                    espInput.value = '';
                    mostrarMensagemAdmin('Profissional cadastrado com sucesso!');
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
            if (!estaDesbloqueado()) return;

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

    if (!document.getElementById('filtrosAdmin')) {
        const boxFiltros = document.createElement('div');
        boxFiltros.id = 'filtrosAdmin';
        boxFiltros.innerHTML = `
            <label for="filtroProfissionalAdmin">Profissional:</label>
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
            filtroProfissionalAtual = 'TODOS';
            filtroDataAtual = '';
            filtroStatusAtual = 'TODOS';
            document.getElementById('filtroProfissionalAdmin').value = 'TODOS';
            document.getElementById('filtroDataAdmin').value = '';
            document.getElementById('filtroStatusAdmin').value = 'TODOS';
            renderizarTabela();
        });
    }

    atualizarVisibilidadePin();
}

function atualizarVisibilidadePin() {
    const desbloqueado = estaDesbloqueado();
    const inputPin = document.getElementById('inputPinAdmin');
    const btnDesbloquear = document.getElementById('btnDesbloquearPin');
    const btnBloquear = document.getElementById('btnBloquearPin');
    const boxProf = document.getElementById('painelProfissionaisAdmin');
    const boxSrv = document.getElementById('painelServicosAdmin');
    const boxFiltros = document.getElementById('filtrosAdmin');

    if (inputPin) inputPin.style.display = desbloqueado ? 'none' : 'inline-block';
    if (btnDesbloquear) btnDesbloquear.style.display = desbloqueado ? 'none' : 'inline-block';
    if (btnBloquear) btnBloquear.style.display = desbloqueado ? 'inline-block' : 'none';
    if (boxProf) boxProf.style.display = desbloqueado ? 'block' : 'none';
    if (boxSrv) boxSrv.style.display = desbloqueado ? 'block' : 'none';
    if (boxFiltros) boxFiltros.style.display = desbloqueado ? 'flex' : 'none';
}

function popularFiltroProfissionais() {
    const selectFiltro = document.getElementById('filtroProfissionalAdmin');
    if (!selectFiltro) return;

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

    if (!estaDesbloqueado()) {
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
        const statusBadge = ativo
            ? '<span class="status-confirmado">Ativo</span>'
            : '<span class="status-pendente">Inativo</span>';
        info.innerHTML = `<strong style="color: #111827;">${escapeHtml(prof.nome)}</strong>${espTexto} ${statusBadge}`;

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
    if (!estaDesbloqueado()) {
        renderizarProfissionais();
        return;
    }

    try {
        const resp = await fetch(`${API_PROFISSIONAIS}?apenasAtivos=false`);
        if (resp.ok) {
            const dados = await resp.json();
            todosProfissionaisCache = Array.isArray(dados) ? dados : [];
            popularFiltroProfissionais();
            renderizarProfissionais();
        }
    } catch (err) {
        console.error('Erro ao carregar profissionais:', err);
    }
}

async function alternarStatusProfissional(id) {
    if (!estaDesbloqueado() || acoesProfissionalEmAndamento.has(id)) return;

    acoesProfissionalEmAndamento.add(id);
    renderizarProfissionais();

    try {
        const resp = await fetch(`${API_PROFISSIONAIS}/${id}/status`, { method: 'PUT' });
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
    if (!estaDesbloqueado() || acoesProfissionalEmAndamento.has(id)) return;

    if (!confirm(`Deseja realmente excluir o profissional "${nome || `#${id}`}"?`)) {
        return;
    }

    acoesProfissionalEmAndamento.add(id);
    renderizarProfissionais();

    try {
        const resp = await fetch(`${API_PROFISSIONAIS}/${id}`, { method: 'DELETE' });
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
    return '—';
}

function renderizarTabela() {
    const tabela = document.getElementById('tabelaAgendamentos');
    if (!tabela) return;

    if (!estaDesbloqueado()) {
        tabela.innerHTML = '<tr><td colspan="8">Informe o PIN do barbeiro para visualizar e gerenciar os agendamentos.</td></tr>';
        return;
    }

    const filtrados = todosAgendamentosCache.filter((item) => {
        const statusItem = item.status || 'PENDENTE';
        const bateData = !filtroDataAtual || item.data === filtroDataAtual;
        const bateStatus = filtroStatusAtual === 'TODOS' || statusItem === filtroStatusAtual;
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

    if (!estaDesbloqueado()) {
        renderizarProfissionais();
        renderizarServicosAdmin();
        renderizarTabela();
        return;
    }

    await carregarProfissionais();
    renderizarServicosAdmin();
    tabela.innerHTML = '<tr><td colspan="8">A carregar agendamentos...</td></tr>';

    try {
        const response = await fetch(API_AGENDAMENTOS);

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
            `Erro ao conectar com o servidor (${DOM_JONNYS_CFG.API_BASE_URL || 'API'}).`,
            true
        );
    }
};

window.confirmarAgendamento = async function(id) {
    if (!estaDesbloqueado()) {
        mostrarMensagemAdmin('Desbloqueie o painel com o PIN primeiro.', true);
        return;
    }

    const idNum = Number(id);
    if (acoesEmAndamento.has(idNum)) return;

    acoesEmAndamento.add(idNum);
    mostrarMensagemAdmin('Confirmando agendamento...');
    renderizarTabela();

    try {
        const response = await fetch(`${API_AGENDAMENTOS}/${idNum}/confirmar`, {
            method: 'PUT'
        });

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
    if (!estaDesbloqueado()) {
        mostrarMensagemAdmin('Desbloqueie o painel com o PIN primeiro.', true);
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
            method: 'DELETE'
        });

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