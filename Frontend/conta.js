const API_BASE = "http://localhost:8080/api/clientes";
const AGENDAMENTOS_API = "http://localhost:8080/api/agendamentos";
const STORAGE_KEY = "domjonnys_cliente";

const formLogin = document.getElementById("form-login");
const formCadastro = document.getElementById("form-cadastro");
const mensagemEl = document.getElementById("mensagem");
const statusSessaoEl = document.getElementById("status-sessao");
const btnIrAgendamento = document.getElementById("btn-ir-agendamento");
const btnSair = document.getElementById("btn-sair");
const boxAgendamentos = document.getElementById("box-agendamentos");
const listaAgendamentosEl = document.getElementById("lista-agendamentos");
const btnAtualizarAgendamentos = document.getElementById("btn-atualizar-agendamentos");

function mostrarMensagem(texto, erro = false) {
  mensagemEl.textContent = texto;
  mensagemEl.style.color = erro ? "crimson" : "green";
}

function salvarSessao(cliente) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cliente));
  atualizarEstadoTela();
}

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

async function buscarPorTermo(termo) {
  const encoded = encodeURIComponent(termo.trim());
  const res = await fetch(`${AGENDAMENTOS_API}/cliente?termo=${encoded}`);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const dados = await res.json();
  return Array.isArray(dados) ? dados : [];
}

async function cancelarAgendamentoCliente(id, botao) {
  if (id === undefined || id === null) return;

  const confirmar = window.confirm("Tem certeza que deseja cancelar este agendamento?");
  if (!confirmar) return;

  if (botao) {
    botao.disabled = true;
    botao.textContent = "Cancelando...";
  }

  try {
    const res = await fetch(`${AGENDAMENTOS_API}/${id}`, {
      method: "DELETE",
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    mostrarMensagem("Agendamento cancelado com sucesso!");
    const cliente = obterClienteLogado();
    if (cliente) {
      await carregarAgendamentosCliente(cliente);
    }
  } catch {
    mostrarMensagem("Não foi possível cancelar o agendamento.", true);
    if (botao) {
      botao.disabled = false;
      botao.textContent = "Cancelar agendamento";
    }
  }
}

async function carregarAgendamentosCliente(cliente) {
  if (!cliente || !listaAgendamentosEl) return;

  const termos = [...new Set([cliente.email, cliente.nome].filter((v) => typeof v === "string" && v.trim() !== ""))];
  if (termos.length === 0) {
    listaAgendamentosEl.innerHTML = "<p>Você ainda não possui agendamentos.</p>";
    return;
  }

  listaAgendamentosEl.innerHTML = "<p>Carregando agendamentos...</p>";

  try {
    const resultados = await Promise.all(termos.map((t) => buscarPorTermo(t)));
    const mapaPorId = new Map();

    for (const lista of resultados) {
      for (const ag of lista) {
        const chave = ag.id ?? JSON.stringify(ag);
        mapaPorId.set(chave, ag);
      }
    }

    const agendamentos = Array.from(mapaPorId.values());

    if (agendamentos.length === 0) {
      listaAgendamentosEl.innerHTML = "<p>Você ainda não possui agendamentos.</p>";
      return;
    }

    listaAgendamentosEl.innerHTML = agendamentos
      .map(
        (ag) => `
          <div style="border: 1px solid #ccc; padding: 8px; margin: 8px 0;">
            <strong>${ag.servico || "Serviço"}</strong><br />
            Data: ${ag.data || "-"} | Horário: ${ag.horario || "-"}<br />
            Status: ${ag.status || "PENDENTE"}<br />
            ${
              ag.id !== undefined && ag.id !== null
                ? `<button type="button" class="btn-cancelar-agendamento" data-id="${ag.id}" style="margin-top: 8px;">Cancelar agendamento</button>`
                : ""
            }
          </div>
        `
      )
      .join("");
  } catch {
    listaAgendamentosEl.innerHTML = "<p>Erro ao conectar com o servidor em localhost:8080.</p>";
  }
}

function atualizarEstadoTela() {
  const cliente = obterClienteLogado();
  if (!cliente) {
    statusSessaoEl.textContent = "Você não está logado no momento.";
    btnSair.style.display = "none";
    boxAgendamentos.style.display = "none";
    listaAgendamentosEl.innerHTML = "";
    return;
  }

  statusSessaoEl.textContent = `Logado como: ${cliente.nome} (${cliente.email})`;
  btnSair.style.display = "inline-block";
  boxAgendamentos.style.display = "block";
  carregarAgendamentosCliente(cliente);
}

listaAgendamentosEl.addEventListener("click", (e) => {
  const botao = e.target.closest(".btn-cancelar-agendamento");
  if (!botao) return;
  cancelarAgendamentoCliente(botao.dataset.id, botao);
});

formLogin.addEventListener("submit", async (e) => {
  e.preventDefault();
  mostrarMensagem("Entrando...");

  const email = document.getElementById("login-email").value.trim();
  const senha = document.getElementById("login-senha").value;

  try {
    const res = await fetch(`${API_BASE}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, senha }),
    });

    if (!res.ok) {
      const erroTexto = await res.text();
      mostrarMensagem(erroTexto || "E-mail ou senha inválidos.", true);
      return;
    }

    const cliente = await res.json();
    salvarSessao(cliente);
    mostrarMensagem("Login realizado com sucesso!");
  } catch {
    mostrarMensagem("Erro ao conectar com o servidor em localhost:8080.", true);
  }
});

formCadastro.addEventListener("submit", async (e) => {
  e.preventDefault();
  mostrarMensagem("Cadastrando...");

  const payload = {
    nome: document.getElementById("cad-nome").value.trim(),
    telefone: document.getElementById("cad-telefone").value.trim(),
    email: document.getElementById("cad-email").value.trim(),
    senha: document.getElementById("cad-senha").value,
  };

  try {
    const res = await fetch(`${API_BASE}/cadastrar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const erroTexto = await res.text();
      mostrarMensagem(erroTexto || "Não foi possível concluir o cadastro.", true);
      return;
    }

    const cliente = await res.json();
    salvarSessao(cliente);
    formCadastro.reset();
    mostrarMensagem("Conta criada e sessão iniciada!");
  } catch {
    mostrarMensagem("Erro ao conectar com o servidor em localhost:8080.", true);
  }
});

btnAtualizarAgendamentos.addEventListener("click", () => {
  const cliente = obterClienteLogado();
  if (cliente) carregarAgendamentosCliente(cliente);
});

btnSair.addEventListener("click", () => {
  localStorage.removeItem(STORAGE_KEY);
  atualizarEstadoTela();
  mostrarMensagem("Você saiu da conta.");
});

btnIrAgendamento.addEventListener("click", () => {
  window.location.href = "agendamento.html";
});

atualizarEstadoTela();