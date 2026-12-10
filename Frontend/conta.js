const DOM_JONNYS_CFG = window.DOM_JONNYS_CONFIG || {};
const API_AGENDAMENTOS = DOM_JONNYS_CFG.API_AGENDAMENTOS || 'http://localhost:8080/api/agendamentos';
const API_PROFISSIONAIS = DOM_JONNYS_CFG.API_PROFISSIONAIS || 'http://localhost:8080/api/profissionais';
const SESSION_KEY = 'domjonnys_cliente';
const USUARIOS_KEY = 'domjonnys_clientes_cadastrados';

let mapaNomesProfissionais = new Map();
let cancelandoId = null;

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

function mostrarMensagem(texto, erro = false) {
    const el = document.getElementById('mensagem');
    if (!el) return;
    el.textContent = texto;
    el.style.color = erro ? '#f87171' : '#4ade80';
}

function obterSessao() {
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

function salvarSessao(cliente) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(cliente));
}

function limparSessao() {
    localStorage.removeItem(SESSION_KEY);
}

function obterUsuariosCadastrados() {
    try {
        const bruta = localStorage.getItem(USUARIOS_KEY);
        const lista = bruta ? JSON.parse(bruta) : [];
        return Array.isArray(lista) ? lista : [];
    } catch {
        return [];
    }
}

function salvarUsuarioCadastrado(novoCliente) {
    const lista = obterUsuariosCadastrados();
    const emailNorm = (novoCliente.email || '').trim().toLowerCase();
    const idx = lista.findIndex((u) => (u.email || '').trim().toLowerCase() === emailNorm);
    if (idx >= 0) {
        lista[idx] = { ...lista[idx], ...novoCliente };
    } else {
        lista.push(novoCliente);
    }
    localStorage.setItem(USUARIOS_KEY, JSON.stringify(lista));
}

function montarClienteInfo(cliente) {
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

async function carregarMapaProfissionais() {
    try {
        const resp = await fetch(`${API_PROFISSIONAIS}?apenasAtivos=false`);
        if (!resp.ok) return;
        const lista = await resp.json();
        if (Array.isArray(lista)) {
            mapaNomesProfissionais = new Map(
                lista.map((p) => [Number(p.id), p.nome])
            );
        }
    } catch (err) {
        console.error('Erro ao carregar profissionais na conta:', err);
    }
}

function obterNomeProfissionalCliente(ag) {
    if (ag.profissionalNome) return ag.profissionalNome;
    if (ag.profissionalId != null) {
        const nome = mapaNomesProfissionais.get(Number(ag.profissionalId));
        if (nome) return nome;
    }
    return '—';
}

async function carregarAgendamentosCliente(cliente) {
    const listaEl = document.getElementById('lista-agendamentos');
    if (!listaEl || !cliente) return;

    listaEl.innerHTML = '<p>Carregando seus agendamentos...</p>';
    await carregarMapaProfissionais();

    const termo = (cliente.email || cliente.nome || '').trim();

    try {
        const url = `${API_AGENDAMENTOS}/cliente?termo=${encodeURIComponent(termo)}`;
        const resp = await fetch(url);
        if (!resp.ok) {
            listaEl.innerHTML = '<p>Não foi possível carregar seus agendamentos agora.</p>';
            return;
        }

        const agendamentos = await resp.json();
        const itens = Array.isArray(agendamentos) ? agendamentos : [];

        if (itens.length === 0) {
            listaEl.innerHTML = '<p>Você ainda não possui agendamentos.</p>';
            return;
        }

        listaEl.innerHTML = '';
        itens.forEach((ag) => {
            const card = document.createElement('div');
            const nomeProfissional = obterNomeProfissionalCliente(ag);
            const status = ag.status || 'PENDENTE';
            const statusClass = status === 'CONFIRMADO' ? 'status-confirmado' : 'status-pendente';
            const idNum = Number(ag.id);
            const bloqueado = cancelandoId === idNum;

            card.innerHTML = `
                <div><strong>Serviço:</strong> ${escapeHtml(ag.servico)}</div>
                <div><strong>Profissional:</strong> ${escapeHtml(nomeProfissional)}</div>
                <div><strong>Data:</strong> ${escapeHtml(formatarDataBR(ag.data))}</div>
                <div><strong>Horário:</strong> ${escapeHtml(ag.horario)}</div>
                <div><strong>Status:</strong> <span class="${statusClass}">${escapeHtml(status)}</span></div>
                <div style="margin-top: 10px;">
                    <button type="button" class="btn-cancelar-agendamento" data-id="${idNum}" ${bloqueado ? 'disabled' : ''}>
                        ${bloqueado ? 'Cancelando...' : 'Cancelar agendamento'}
                    </button>
                </div>
            `;

            const btnCancelar = card.querySelector('.btn-cancelar-agendamento');
            if (btnCancelar) {
                btnCancelar.addEventListener('click', () => cancelarAgendamentoCliente(idNum, cliente));
            }

            listaEl.appendChild(card);
        });
    } catch (err) {
        console.error('Erro ao buscar agendamentos do cliente:', err);
        listaEl.innerHTML = '<p>Erro ao conectar com o servidor.</p>';
    }
}

async function cancelarAgendamentoCliente(id, cliente) {
    if (cancelandoId !== null) return;
    if (!confirm('Deseja realmente cancelar este agendamento?')) return;

    cancelandoId = id;
    mostrarMensagem('Cancelando agendamento...');
    await carregarAgendamentosCliente(cliente);

    try {
        const resp = await fetch(`${API_AGENDAMENTOS}/${id}`, { method: 'DELETE' });
        if (resp.ok) {
            mostrarMensagem('Agendamento cancelado com sucesso!');
        } else {
            const erroTexto = await resp.text();
            mostrarMensagem(erroTexto || `Erro ao cancelar (HTTP ${resp.status}).`, true);
        }
    } catch (err) {
        console.error('Erro ao cancelar agendamento:', err);
        mostrarMensagem(
            `Falha de comunicação ao cancelar agendamento (${DOM_JONNYS_CFG.API_BASE_URL || 'API'}).`,
            true
        );
    } finally {
        cancelandoId = null;
        await carregarAgendamentosCliente(cliente);
    }
}

function atualizarEstadoTela() {
    const cliente = obterSessao();
    const statusSessao = document.getElementById('status-sessao');
    const boxLogin = document.getElementById('box-login');
    const boxCadastro = document.getElementById('box-cadastro');
    const boxAgendamentos = document.getElementById('box-agendamentos');
    const btnSair = document.getElementById('btn-sair');
    const hrs = document.querySelectorAll('main > hr');

    if (cliente) {
        if (statusSessao) {
            statusSessao.textContent = `Logado como: ${montarClienteInfo(cliente)}`;
        }
        if (boxLogin) boxLogin.style.display = 'none';
        if (boxCadastro) boxCadastro.style.display = 'none';
        if (boxAgendamentos) boxAgendamentos.style.display = 'block';
        if (btnSair) btnSair.style.display = 'inline-flex';
        hrs.forEach((hr) => { hr.style.display = 'none'; });
        carregarAgendamentosCliente(cliente);
    } else {
        if (statusSessao) {
            statusSessao.textContent = 'Você não está logado no momento.';
        }
        if (boxLogin) boxLogin.style.display = 'block';
        if (boxCadastro) boxCadastro.style.display = 'block';
        if (boxAgendamentos) boxAgendamentos.style.display = 'none';
        if (btnSair) btnSair.style.display = 'none';
        hrs.forEach((hr) => { hr.style.display = 'block'; });
    }
}

document.addEventListener('DOMContentLoaded', () => {
    atualizarEstadoTela();

    const formLogin = document.getElementById('form-login');
    if (formLogin) {
        formLogin.addEventListener('submit', (e) => {
            e.preventDefault();
            const email = (document.getElementById('login-email')?.value || '').trim();
            const senha = (document.getElementById('login-senha')?.value || '').trim();

            if (!email) {
                mostrarMensagem('Informe seu e-mail para entrar.', true);
                return;
            }

            const usuarios = obterUsuariosCadastrados();
            const encontrado = usuarios.find(
                (u) => (u.email || '').trim().toLowerCase() === email.toLowerCase()
            );

            if (encontrado && encontrado.senha && senha && encontrado.senha !== senha) {
                mostrarMensagem('Senha incorreta para este e-mail.', true);
                return;
            }

            const clienteSessao = encontrado || {
                nome: email.split('@')[0],
                email,
                telefone: ''
            };

            salvarSessao(clienteSessao);
            mostrarMensagem('Login realizado com sucesso!');
            atualizarEstadoTela();
        });
    }

    const formCadastro = document.getElementById('form-cadastro');
    if (formCadastro) {
        formCadastro.addEventListener('submit', (e) => {
            e.preventDefault();
            const nome = (document.getElementById('cad-nome')?.value || '').trim();
            const telefone = (document.getElementById('cad-telefone')?.value || '').trim();
            const email = (document.getElementById('cad-email')?.value || '').trim();
            const senha = (document.getElementById('cad-senha')?.value || '').trim();

            if (!nome || !email) {
                mostrarMensagem('Preencha pelo menos nome e e-mail.', true);
                return;
            }

            const novoCliente = { nome, telefone, email, senha };
            salvarUsuarioCadastrado(novoCliente);
            salvarSessao(novoCliente);
            mostrarMensagem('Conta criada e sessão iniciada!');
            atualizarEstadoTela();
        });
    }

    const btnIrAgendar = document.getElementById('btn-ir-agendamento');
    if (btnIrAgendar) {
        btnIrAgendar.addEventListener('click', () => {
            window.location.href = 'agendamento.html';
        });
    }

    const btnAtualizar = document.getElementById('btn-atualizar-agendamentos');
    if (btnAtualizar) {
        btnAtualizar.addEventListener('click', () => {
            const cliente = obterSessao();
            if (cliente) carregarAgendamentosCliente(cliente);
        });
    }

    const btnSair = document.getElementById('btn-sair');
    if (btnSair) {
        btnSair.addEventListener('click', () => {
            limparSessao();
            mostrarMensagem('Você saiu da sua conta.');
            atualizarEstadoTela();
        });
    }
});