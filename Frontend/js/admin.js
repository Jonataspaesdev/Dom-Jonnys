const API_AGENDAMENTOS = 'http://localhost:8080/api/agendamentos';
const acoesEmAndamento = new Set();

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

function obterElementoMensagem() {
    let msgEl = document.getElementById('mensagemAdmin');
    if (msgEl) return msgEl;

    const tabela = document.getElementById('tabelaAgendamentos');
    const tabelaPai = tabela ? tabela.closest('table') : null;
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

window.carregarAgendamentos = async function() {
    const tabela = document.getElementById('tabelaAgendamentos');
    if (!tabela) return;

    tabela.innerHTML = '<tr><td colspan="7">A carregar agendamentos...</td></tr>';

    try {
        const response = await fetch(API_AGENDAMENTOS);

        if (response.ok) {
            const agendamentos = await response.json();
            tabela.innerHTML = '';

            if (!Array.isArray(agendamentos) || agendamentos.length === 0) {
                tabela.innerHTML = '<tr><td colspan="7">Nenhum agendamento encontrado.</td></tr>';
                return;
            }

            agendamentos.sort((a, b) => {
                const chaveA = `${a.data || ''} ${a.horario || ''}`;
                const chaveB = `${b.data || ''} ${b.horario || ''}`;
                return chaveA.localeCompare(chaveB);
            });

            agendamentos.forEach(item => {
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
                    <td>${escapeHtml(item.id)}</td>
                    <td>${escapeHtml(item.clienteInfo)}</td>
                    <td>${escapeHtml(item.servico)}</td>
                    <td>${escapeHtml(dataFormatada)}</td>
                    <td>${escapeHtml(item.horario)}</td>
                    <td><span class="${statusClass}">${escapeHtml(statusTexto)}</span></td>
                    <td>
                        ${botaoConfirmar}
                        ${botaoCancelar}
                    </td>
                `;
                tabela.appendChild(tr);
            });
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
    const idNum = Number(id);
    if (acoesEmAndamento.has(idNum)) return;

    acoesEmAndamento.add(idNum);
    mostrarMensagemAdmin('Confirmando agendamento...');
    await window.carregarAgendamentos();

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
            await window.carregarAgendamentos();
            mostrarMensagemAdmin(erroTexto || `Erro ao confirmar agendamento (HTTP ${response.status}).`, true);
        }
    } catch (error) {
        console.error('Erro ao confirmar:', error);
        acoesEmAndamento.delete(idNum);
        await window.carregarAgendamentos();
        mostrarMensagemAdmin('Falha de comunicação com o servidor ao confirmar.', true);
    }
};

window.cancelarAgendamento = async function(id) {
    const idNum = Number(id);
    if (acoesEmAndamento.has(idNum)) return;

    if (!confirm('Tem a certeza de que deseja cancelar este agendamento?')) {
        return;
    }

    acoesEmAndamento.add(idNum);
    mostrarMensagemAdmin('Cancelando agendamento...');
    await window.carregarAgendamentos();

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
            await window.carregarAgendamentos();
            mostrarMensagemAdmin(erroTexto || `Erro ao apagar agendamento (HTTP ${response.status}).`, true);
        }
    } catch (error) {
        console.error('Erro ao cancelar:', error);
        acoesEmAndamento.delete(idNum);
        await window.carregarAgendamentos();
        mostrarMensagemAdmin('Falha de comunicação com o servidor ao cancelar.', true);
    }
};

document.addEventListener('DOMContentLoaded', window.carregarAgendamentos);