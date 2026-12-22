const DOM_JONNYS_CFG = window.DOM_JONNYS_CONFIG || {};
const API_AGENDAMENTOS = DOM_JONNYS_CFG.API_AGENDAMENTOS || 'http://localhost:8080/api/agendamentos';
const API_PROFISSIONAIS = DOM_JONNYS_CFG.API_PROFISSIONAIS || 'http://localhost:8080/api/profissionais';
const SESSION_KEY = 'domjonnys_cliente';
const SERVICOS_KEY = 'domjonnys_servicos';

const SERVICOS_PADRAO = [
    { id: 'corte', nome: 'Corte de Cabelo', preco: 35, duracaoMin: 30, ativo: true },
    { id: 'barba', nome: 'Barba', preco: 25, duracaoMin: 30, ativo: true },
    { id: 'combo', nome: 'Corte + Barba', preco: 55, duracaoMin: 60, ativo: true },
    { id: 'pezinho', nome: 'Acabamento / Pezinho', preco: 15, duracaoMin: 30, ativo: true }
];

const FERIADOS_BR = new Set([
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

let profissionaisAtivos = [];
let enviandoAgendamento = false;

function obterHojeISO() {
    const agora = new Date();
    const ano = agora.getFullYear();
    const mes = String(agora.getMonth() + 1).padStart(2, '0');
    const dia = String(agora.getDate()).padStart(2, '0');
    return `${ano}-${mes}-${dia}`;
}

function horarioJaPassou(dataISO, horario) {
    if (!dataISO || !horario) return false;
    const hojeISO = obterHojeISO();
    if (dataISO < hojeISO) return true;
    if (dataISO > hojeISO) return false;

    const agora = new Date();
    const [h, m] = horario.split(':').map(Number);
    const slotMinutos = h * 60 + m;
    const agoraMinutos = agora.getHours() * 60 + agora.getMinutes();
    return slotMinutos <= agoraMinutos;
}

function obterSessaoCliente() {
    try {
        const bruta = localStorage.getItem(SESSION_KEY);
        if (!bruta) return null;
        const parsed = JSON.parse(bruta);
        if (parsed && (parsed.email || parsed.nome)) return parsed;
        return null;
    } catch {
        return null;
    }
}

function montarClienteInfoSessao(cliente) {
    if (!cliente) return '';
    const nome = (cliente.nome || '').trim();
    const email = (cliente.email || '').trim();
    const telefone = (cliente.telefone || '').trim();

    let base = nome;
    if (email) {
        base = base ? `${base} (${email})` : email;
    }
    if (telefone) {
        base = base ? `${base} - ${telefone}` : telefone;
    }
    return base;
}

function exibirInfoSessao() {
    const infoEl = document.getElementById('info-sessao');
    const clienteInput = document.getElementById('clienteInfo');
    const cliente = obterSessaoCliente();

    if (cliente) {
        const formatado = montarClienteInfoSessao(cliente);
        if (infoEl) {
            infoEl.textContent = `Logado como: ${cliente.nome || cliente.email}`;
        }
        if (clienteInput && !clienteInput.value.trim()) {
            clienteInput.value = formatado;
        }
    } else if (infoEl) {
        infoEl.textContent = 'Você pode agendar diretamente ou entrar na sua conta em "Conta".';
    }
}

function obterServicosCadastrados() {
    try {
        const bruta = localStorage.getItem(SERVICOS_KEY);
        if (!bruta) {
            localStorage.setItem(SERVICOS_KEY, JSON.stringify(SERVICOS_PADRAO));
            return SERVICOS_PADRAO;
        }
        const lista = JSON.parse(bruta);
        return Array.isArray(lista) && lista.length > 0 ? lista : SERVICOS_PADRAO;
    } catch {
        return SERVICOS_PADRAO;
    }
}

function adicionarServico(nome, preco = 0, duracaoMin = 30) {
    const nomeLimpo = String(nome || '').trim();
    if (!nomeLimpo) return null;

    const lista = obterServicosCadastrados();
    const novoServico = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        nome: nomeLimpo,
        preco: Number(preco) || 0,
        duracaoMin: Number(duracaoMin) || 30,
        ativo: true
    };

    lista.push(novoServico);
    localStorage.setItem(SERVICOS_KEY, JSON.stringify(lista));
    carregarServicosNoSelect(nomeLimpo);
    return novoServico;
}

function carregarServicosNoSelect(selecionarNome = '') {
    const selectServico = document.getElementById('servico');
    if (!selectServico) return;

    const servicosAtivos = obterServicosCadastrados().filter((s) => s.ativo !== false);
    selectServico.innerHTML = '<option value="">Selecione um serviço</option>';

    servicosAtivos.forEach((srv) => {
        const opt = document.createElement('option');
        opt.value = srv.nome;
        const precoFmt = Number(srv.preco || 0).toFixed(2).replace('.', ',');
        const duracaoTxt = srv.duracaoMin ? ` • ${srv.duracaoMin} min` : '';
        opt.textContent = `${srv.nome} — R$ ${precoFmt}${duracaoTxt}`;
        if (selecionarNome && srv.nome === selecionarNome) {
            opt.selected = true;
        }
        selectServico.appendChild(opt);
    });
}

function mostrarMensagem(texto, erro = false) {
    const msgEl = document.getElementById('mensagem');
    if (!msgEl) return;
    msgEl.textContent = texto;
    msgEl.style.color = erro ? '#b91c1c' : '#15803d';
}

function ehDomingoOuFeriado(dataISO) {
    if (!dataISO) return false;
    if (FERIADOS_BR.has(dataISO)) return true;
    const [ano, mes, dia] = dataISO.split('-').map(Number);
    if (!ano || !mes || !dia) return false;
    const dataObj = new Date(ano, mes - 1, dia);
    return dataObj.getDay() === 0;
}

function horarioValidoFuncionamento(horario) {
    if (!horario || !/^\d{2}:\d{2}$/.test(horario)) return false;
    const [hStr, mStr] = horario.split(':');
    const hora = Number(hStr);
    const minuto = Number(mStr);
    if (minuto !== 0 && minuto !== 30) return false;
    const minutosTotais = hora * 60 + minuto;
    return minutosTotais >= 9 * 60 && minutosTotais <= 19 * 60;
}

async function carregarProfissionaisAtivos() {
    const selectProf = document.getElementById('profissional');
    if (!selectProf) return;

    selectProf.innerHTML = '<option value="">Carregando profissionais...</option>';

    try {
        const resp = await fetch(`${API_PROFISSIONAIS}?apenasAtivos=true`);
        if (!resp.ok) {
            selectProf.innerHTML = '<option value="">Erro ao carregar profissionais</option>';
            return;
        }

        const lista = await resp.json();
        profissionaisAtivos = Array.isArray(lista) ? lista : [];

        selectProf.innerHTML = '<option value="">Selecione um profissional</option>';
        if (profissionaisAtivos.length === 0) {
            const optVazio = document.createElement('option');
            optVazio.value = '';
            optVazio.textContent = 'Nenhum profissional ativo cadastrado';
            selectProf.appendChild(optVazio);
            return;
        }

        profissionaisAtivos.forEach((prof) => {
            const option = document.createElement('option');
            option.value = String(prof.id);
            option.textContent = prof.especialidade
                ? `${prof.nome} — ${prof.especialidade}`
                : prof.nome;
            selectProf.appendChild(option);
        });
    } catch (err) {
        console.error('Erro ao carregar profissionais ativos:', err);
        selectProf.innerHTML = '<option value="">Falha ao carregar profissionais</option>';
    }
}

async function atualizarDisponibilidadeHorarios() {
    const selectProf = document.getElementById('profissional');
    const inputData = document.getElementById('data');
    const selectHorario = document.getElementById('horario');
    if (!selectProf || !inputData || !selectHorario) return;

    const hojeISO = obterHojeISO();
    inputData.min = hojeISO;

    const profissionalId = selectProf.value;
    const dataSelecionada = inputData.value;
    const bloqueadoPorDia = Boolean(dataSelecionada && ehDomingoOuFeriado(dataSelecionada));
    const dataNoPassado = Boolean(dataSelecionada && dataSelecionada < hojeISO);

    Array.from(selectHorario.options).forEach((opt) => {
        if (!opt.value) return;
        const labelBase = opt.dataset.labelBase || opt.textContent.replace(/\s*\((Ocupado|Passou)\)$/i, '');
        opt.dataset.labelBase = labelBase;

        if (bloqueadoPorDia || dataNoPassado) {
            opt.textContent = labelBase;
            opt.disabled = true;
            return;
        }

        if (horarioJaPassou(dataSelecionada, opt.value)) {
            opt.textContent = `${labelBase} (Passou)`;
            opt.disabled = true;
            if (selectHorario.value === opt.value) {
                selectHorario.value = '';
            }
        } else {
            opt.textContent = labelBase;
            opt.disabled = false;
        }
    });

    if (dataNoPassado) {
        if (selectHorario.value) selectHorario.value = '';
        mostrarMensagem('Não é permitido agendar em data que já passou.', true);
        return;
    }

    if (bloqueadoPorDia) {
        if (selectHorario.value) selectHorario.value = '';
        mostrarMensagem('Não há atendimento aos domingos e feriados.', true);
        return;
    }

    if (!profissionalId || !dataSelecionada) {
        return;
    }

    try {
        const resp = await fetch(API_AGENDAMENTOS);
        if (!resp.ok) return;

        const agendamentos = await resp.json();
        if (!Array.isArray(agendamentos)) return;

        const ocupadosDoProfissional = new Set(
            agendamentos
                .filter((ag) =>
                    ag.data === dataSelecionada &&
                    ag.status !== 'CANCELADO' &&
                    String(ag.profissionalId ?? '') === String(profissionalId)
                )
                .map((ag) => ag.horario)
        );

        Array.from(selectHorario.options).forEach((opt) => {
            if (!opt.value) return;
            const labelBase = opt.dataset.labelBase || opt.textContent.replace(/\s*\((Ocupado|Passou)\)$/i, '');
            const passou = horarioJaPassou(dataSelecionada, opt.value);

            if (passou) {
                opt.disabled = true;
                opt.textContent = `${labelBase} (Passou)`;
                if (selectHorario.value === opt.value) {
                    selectHorario.value = '';
                }
            } else if (ocupadosDoProfissional.has(opt.value)) {
                opt.disabled = true;
                opt.textContent = `${labelBase} (Ocupado)`;
                if (selectHorario.value === opt.value) {
                    selectHorario.value = '';
                }
            } else {
                opt.disabled = false;
                opt.textContent = labelBase;
            }
        });
    } catch (err) {
        console.error('Erro ao verificar horários ocupados:', err);
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    exibirInfoSessao();
    carregarServicosNoSelect();
    await carregarProfissionaisAtivos();

    const selectProf = document.getElementById('profissional');
    const inputData = document.getElementById('data');
    const form = document.getElementById('formAgendamento');

    if (inputData) {
        inputData.min = obterHojeISO();
        inputData.addEventListener('change', atualizarDisponibilidadeHorarios);
    }
    if (selectProf) {
        selectProf.addEventListener('change', atualizarDisponibilidadeHorarios);
    }

    await atualizarDisponibilidadeHorarios();

    if (!form) return;

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (enviandoAgendamento) return;

        const clienteInfo = document.getElementById('clienteInfo').value.trim();
        const profissionalIdBruto = document.getElementById('profissional').value;
        const servico = document.getElementById('servico').value;
        const data = document.getElementById('data').value;
        const horario = document.getElementById('horario').value;
        const submitBtn = form.querySelector('button[type="submit"]');

        if (!clienteInfo || !servico || !data || !horario) {
            mostrarMensagem('Preencha todos os campos obrigatórios.', true);
            return;
        }

        if (profissionaisAtivos.length > 0 && !profissionalIdBruto) {
            mostrarMensagem('Selecione um profissional para o agendamento.', true);
            return;
        }

        if (horarioJaPassou(data, horario)) {
            mostrarMensagem('Não é permitido agendar em data ou horário que já passou.', true);
            await atualizarDisponibilidadeHorarios();
            return;
        }

        if (ehDomingoOuFeriado(data)) {
            mostrarMensagem('Não há atendimento aos domingos e feriados.', true);
            return;
        }

        if (!horarioValidoFuncionamento(horario)) {
            mostrarMensagem('Escolha um horário de 30 em 30 minutos entre 09:00 e 19:00.', true);
            return;
        }

        const profissionalSelecionado = profissionaisAtivos.find(
            (p) => String(p.id) === String(profissionalIdBruto)
        );

        const payload = {
            clienteInfo,
            profissionalId: profissionalIdBruto ? Number(profissionalIdBruto) : null,
            profissionalNome: profissionalSelecionado ? profissionalSelecionado.nome : null,
            servico,
            data,
            horario
        };

        enviandoAgendamento = true;
        if (submitBtn) submitBtn.disabled = true;
        mostrarMensagem('Enviando agendamento...');

        try {
            const response = await fetch(API_AGENDAMENTOS, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (response.ok) {
                mostrarMensagem('Agendamento confirmado com sucesso!');
                document.getElementById('horario').value = '';
                await atualizarDisponibilidadeHorarios();
            } else {
                const erroTexto = await response.text();
                mostrarMensagem(erroTexto || `Erro ao agendar (HTTP ${response.status}).`, true);
                if (response.status === 409 || response.status === 400) {
                    await atualizarDisponibilidadeHorarios();
                }
            }
        } catch (error) {
            console.error('Erro ao enviar agendamento:', error);
            mostrarMensagem(
                `Erro ao conectar com o servidor (${DOM_JONNYS_CFG.API_BASE_URL || 'API'}).`,
                true
            );
        } finally {
            enviandoAgendamento = false;
            if (submitBtn) submitBtn.disabled = false;
        }
    });
});