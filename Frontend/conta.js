const API_BASE = "http://localhost:8080/api/clientes";
const STORAGE_KEY = "domjonnys_cliente";

const formLogin = document.getElementById("form-login");
const formCadastro = document.getElementById("form-cadastro");
const mensagemEl = document.getElementById("mensagem");
const statusSessaoEl = document.getElementById("status-sessao");
const btnIrAgendamento = document.getElementById("btn-ir-agendamento");
const btnSair = document.getElementById("btn-sair");

function mostrarMensagem(texto, erro = false) {
  mensagemEl.textContent = texto;
  mensagemEl.style.color = erro ? "crimson" : "green";
}

function salvarSessao(cliente) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cliente));
  atualizarEstadoTela();
}

function atualizarEstadoTela() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    statusSessaoEl.textContent = "Você não está logado no momento.";
    btnSair.style.display = "none";
    return;
  }

  try {
    const cliente = JSON.parse(raw);
    statusSessaoEl.textContent = `Logado como: ${cliente.nome} (${cliente.email})`;
    btnSair.style.display = "inline-block";
  } catch {
    localStorage.removeItem(STORAGE_KEY);
    statusSessaoEl.textContent = "Você não está logado no momento.";
    btnSair.style.display = "none";
  }
}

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

btnSair.addEventListener("click", () => {
  localStorage.removeItem(STORAGE_KEY);
  atualizarEstadoTela();
  mostrarMensagem("Você saiu da conta.");
});

btnIrAgendamento.addEventListener("click", () => {
  window.location.href = "agendamento.html";
});

atualizarEstadoTela();