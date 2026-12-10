const API_AGENDAMENTOS = 'http://localhost:8080/api/agendamentos';
const PIN_ADMIN = '1234';
const SESSION_PIN_KEY = 'domjonnys_admin_unlocked';

const acoesEmAndamento = new Set();
let todosAgendamentosCache = [];
let filtroDataAtual = '';
let filtroStatusAtual = 'TODOS';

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

function montarControlesAdmin() {
    const tabelaPai = obterTabelaPai();
    if (!tabelaPai || !tabelaPai.parentNode) return;

    if (!document.getElementById('painelPinAdmin')) {
        const boxPin = document.createElement('div');
        boxPin.id = 'painelPinAdmin';
        boxPin.style.margin = '12px 0';
        boxPin.style.padding = '12px';
        boxPin.style.border = '1px solid #ccc';
        boxPin.innerHTML = `
            <label for="inputPinAdmin"><strong>PIN do Barbeiro:</strong></label>
            <input type="password" id="inputPinAdmin" placeholder="Digite o PIN" style="margin: 0 8px; padding: 6px;">
            <button type="button" id="btnDesbloquearPin" style="padding: 6px 12px;">Desbloquear</button>
            <button type="button" id="btnBloquearPin" style="padding: 6px 12px; display: none;">Bloquear</button>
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
            renderizarTabela();
        });
    }

    if (!document.getElementById('filtrosAdmin')) {
        const boxFiltros = document.createElement('div');
        boxFiltros.id = 'filtrosAdmin';
        boxFiltros.style.margin = '12px 0';
        boxFiltros.style.display = 'flex';
        boxFiltros.style.gap = '10px';
        boxFiltros.style.flexWrap = 'wrap';
        boxFiltros.style.alignItems = 'center';
        boxFiltros.innerHTML = `
            <label for="filtroDataAdmin">Data:</label>
            <input type="date" id="filtroDataAdmin" style="padding: 6px;">
            <label for="filtroStatusAdmin">Status:</label>
            <select id="filtroStatusAdmin" style="padding: 6px;">
                <option value="TODOS">Todos</option>
                <option value="PENDENTE">Pendente</option>
                <option value="CONFIRMADO">Confirmado</option>
            </select>
            <button type="button" id="btnLimparFiltrosAdmin" style="padding: 6px 12px;">Limpar filtros</button>
        `;
        tabelaPai.parentNode.insertBefore(boxFiltros, tabelaPai);

        document.getElementById('filtroDataAdmin').addEventListener('change', (e) => {
            filtroDataAtual = e.target.value;
            renderizarTabela();
        });

        document.getElementById('filtroStatusAdmin').addEventListener('change', (e) => {
            filtroStatusAtual = e.target.value;
            renderizarTabela();
        });

        document.getElementById('btnLimparFiltrosAdmin').addEventListener('click', () => {
            filtroDataAtual = '';
            filtroStatusAtual = 'TODOS';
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
    const boxFiltros = document.getElementById('filtrosAdmin');

    if (inputPin) inputPin.style.display = desbloqueado ? 'none' : 'inline-block';
    if (btnDesbloquear) btnDesbloquear.style.display = desbloqueado ? 'none' : 'inline-block';
    if (btnBloquear) btnBloquear.style.display = desbloqueado ? 'inline-block' : 'none';
    if (boxFiltros) boxFiltros.style.display = desbloqueado ? 'flex' : 'none';
}

function renderizarTabela() {
    const tabela = document.getElementById('tabelaAgendamentos');
    if (!tabela) return;

    if (!estaDesbloqueado()) {
        tabela.innerHTML = '<tr><td colspan="7">Informe o PIN do barbeiro para visualizar e gerenciar os agendamentos.</td></tr>';
        return;
    }

    const filtrados = todosAgendamentosCache.filter((item) => {
        const statusItem = item.status || 'PENDENTE';
        const bateData = !filtroDataAtual || item.data === filtroDataAtual;
        const bateStatus = filtroStatusAtual === 'TODOS' || statusItem === filtroStatusAtual;
        return bateData && bateStatus;
    });

    tabela.innerHTML = '';

    if (filtrados.length === 0) {
        tabela.innerHTML = '<tr><td colspan="7">Nenhum agendamento encontrado para os filtros selecionados.</td></tr>';
        return;
    }

    filtrados.forEach((item) => {
        const tr = document.createElement('tr');
        const idNum = Number(item.id);
        const ocupado = acoesEmAndamento.has(idNum);
        const statusTexto = item.status || 'PENDENTE';
        const statusClass = statusTexto === 'CONFIRMADO' ? 'status-confirmado' : 'status-pendente';
        const dataFormatada = formatarDataBR(item.data);

        const botaoConfirmar = statusTexto !== 'CONFIRMADO'
            ? `<button type="button" class="btn-confirmar" ${ocupado ? 'disabled' : ''} onclick="confirmarAgendamento(${idNum})">${ocupado ? 'Aguarde...' : 'Confirmar'}</button>`
            : '';

        const botaoCancelar = `<button type="button" class="btn-cancelar" ${ocupado ? 'disabled' : ''} onclick="cancelarAgendamento(${idNum})">${ocupado ? 'Aguarde...' : 'Cancelar'}</button>`;

        tr.innerHTML = `
            <td data-label="ID">${escapeHtml(item.id)}</td>
            <td data-label="Cliente / Contato">${escapeHtml(item.clienteInfo)}</td>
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
        renderizarTabela();
        return;
    }

    tabela.innerHTML = '<tr><td colspan="7">A carregar agendamentos...</td></tr>';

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
            tabela.innerHTML = '<tr><td colspan="7" style="color:red;">Erro ao carregar os agendamentos.</td></tr>';
            mostrarMensagemAdmin(`Erro ao carregar agendamentos (HTTP ${response.status}).`, true);
        }
    } catch (error) {
        console.error('Erro na requisição:', error);
        tabela.innerHTML = '<tr><td colspan="7" style="color:red;">Erro ao conectar com o servidor.</td></tr>';
        mostrarMensagemAdmin('Erro ao conectar com o servidor em localhost:8080.', true);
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