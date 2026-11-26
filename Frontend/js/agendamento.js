const API_AGENDAMENTOS = 'http://localhost:8080/api/agendamentos';
const STORAGE_KEY = 'domjonnys_cliente';

const FERIADOS = new Set([
    '2026-01-01',
    '2026-04-21',
    '2026-05-01',
    '2026-09-07',
    '2026-10-12',
    '2026-11-02',
    '2026-11-15',
    '2026-11-20',
    '2026-12-25',
    '2027-01-01',
    '2027-04-21',
    '2027-05-01',
    '2027-09-07',
    '2027-10-12',
    '2027-11-02',
    '2027-11-15',
    '2027-11-20',
    '2027-12-25'
]);

function obterClienteLogado() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;

    try {
        return JSON.parse(raw);
    } catch {
        localStorage.removeItem(STORAGE_KEY);
        return null;
    }
}

function formatarClienteInfo(cliente) {
    if (!cliente) return '';

    const base =
        cliente.nome && cliente.email
            ? `${cliente.nome} (${cliente.email})`
            : cliente.email || cliente.nome || '';

    if (cliente.telefone) {
        return `${base} - ${cliente.telefone}`;
    }

    return base;
}

function preencherClienteLogado(clienteInfoInput) {
    if (!clienteInfoInput) return;
    const cliente = obterClienteLogado();
    if (!cliente) return;

    if (!clienteInfoInput.value.trim()) {
        clienteInfoInput.value = formatarClienteInfo(cliente);
    }
}

function horarioEmIntervalo30Min(horario) {
    const match = /^(\d{2}):(\d{2})$/.exec(horario);
    if (!match) return false;

    const hora = Number(match[1]);
    const minuto = Number(match[2]);

    if (hora < 0 || hora > 23 || (minuto !== 0 && minuto !== 30)) {
        return false;
    }

    return horario >= '09:00' && horario <= '19:00';
}

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('formAgendamento');
    const clienteInfoInput = document.getElementById('clienteInfo');
    const mensagemEl = document.getElementById('mensagem');

    if (!form || !mensagemEl) return;

    preencherClienteLogado(clienteInfoInput);

    form.addEventListener('submit', async function(event) {
        event.preventDefault();

        const cliente = obterClienteLogado();
        let clienteInfo = clienteInfoInput ? clienteInfoInput.value.trim() : '';

        if (cliente && cliente.email && !clienteInfo.includes(cliente.email)) {
            clienteInfo = formatarClienteInfo(cliente);
            if (clienteInfoInput) {
                clienteInfoInput.value = clienteInfo;
            }
        }

        const data = document.getElementById('data').value;
        const horario = document.getElementById('horario').value.trim();

        const agendamento = {
            clienteInfo,
            servico: document.getElementById('servico').value.trim(),
            data: data,
            horario: horario,
            status: 'PENDENTE'
        };

        if (!agendamento.clienteInfo || !agendamento.servico || !agendamento.data || !agendamento.horario) {
            mensagemEl.style.color = 'red';
            mensagemEl.innerText = 'Preencha todos os campos obrigatórios.';
            return;
        }

        const dataObj = new Date(`${data}T12:00:00`);
        if (Number.isNaN(dataObj.getTime()) || dataObj.getDay() === 0 || FERIADOS.has(data)) {
            mensagemEl.style.color = 'red';
            mensagemEl.innerText = 'Não há atendimento aos domingos e feriados. Funcionamento: seg. a sáb., das 09:00 às 19:00.';
            return;
        }

        if (!horarioEmIntervalo30Min(horario)) {
            mensagemEl.style.color = 'red';
            mensagemEl.innerText = 'Escolha um horário de 30 em 30 minutos, das 09:00 às 19:00.';
            return;
        }

        try {
            const response = await fetch(API_AGENDAMENTOS, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(agendamento)
            });

            if (response.ok) {
                mensagemEl.style.color = 'green';
                mensagemEl.innerText = 'Agendamento realizado com sucesso!';
                form.reset();
                preencherClienteLogado(clienteInfoInput);
            } else {
                const erroTexto = await response.text();
                mensagemEl.style.color = 'red';
                mensagemEl.innerText = erroTexto || `Erro ao realizar o agendamento (HTTP ${response.status}).`;
            }
        } catch (error) {
            console.error('Erro na requisição:', error);
            mensagemEl.style.color = 'red';
            mensagemEl.innerText = 'Não foi possível conectar ao servidor.';
        }
    });
});