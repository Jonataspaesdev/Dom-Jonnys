# Dom Jonnys — Sistema de Agendamento para Barbearia

Aplicação web full-stack para agendamento de horários na barbearia **Dom Jonnys**, composta por backend em **Java / Spring Boot** com banco **H2** e frontend em **HTML, CSS e JavaScript** com layout responsivo mobile-first.

## Funcionalidades

* **Área do Cliente (`Frontend/conta.html` e `Frontend/conta.js`):**
  * Cadastro e login de clientes com persistência da sessão no navegador via `localStorage` (chave `domjonnys_cliente`).
  * Consulta e atualização dos agendamentos do cliente (`GET http://localhost:8080/api/agendamentos/cliente?termo=...`) e acompanhamento do status (`PENDENTE` ou `CONFIRMADO`).
  * Cancelamento do próprio agendamento diretamente em **Meus agendamentos** (`DELETE http://localhost:8080/api/agendamentos/{id}`), com confirmação e atualização automática da lista.
* **Agendamento (`Frontend/agendamento.html` e `Frontend/js/agendamento.js`):**
  * Preenchimento automático dos dados do cliente logado no formato padronizado `Nome (email) - Telefone` (quando disponível).
  * Consulta de disponibilidade por data (`GET http://localhost:8080/api/agendamentos`) ao selecionar o dia, bloqueando e marcando como `(Ocupado)` os horários já reservados (e desabilitando opções em domingos ou feriados).
  * Validação de campos obrigatórios, dias de atendimento (segunda a sábado, excluindo domingos e feriados cadastrados), horário de funcionamento (das `09:00` às `19:00`) e intervalos fixos de **30 em 30 minutos** (ex.: `09:00`, `09:30`, `10:00`).
  * Envio do agendamento para `POST http://localhost:8080/api/agendamentos`.
* **Painel do Barbeiro (`Frontend/admin.html` e `Frontend/js/admin.js`):**
  * Acesso protegido por PIN do barbeiro (com desbloqueio na sessão atual via `sessionStorage` e opção de bloquear novamente).
  * Filtros por **data** e por **status** (`TODOS`, `PENDENTE`, `CONFIRMADO`), com botão para limpar filtros.
  * Listagem dos agendamentos em cards no celular e em tabela no computador, com ordenação por data e horário e exibição de data no formato `DD/MM/AAAA`.
  * Confirmação de agendamentos (`PUT http://localhost:8080/api/agendamentos/{id}/confirmar`) e cancelamento (`DELETE http://localhost:8080/api/agendamentos/{id}`).
  * Bloqueio de duplo clique durante as requisições e mensagens de sucesso ou erro na tela.
* **UI/UX e Responsividade (`Frontend/css/estilo.css`):**
  * Design limpo, moderno e acessível para todas as idades, com alto contraste, tipografia legível (`16px` nos campos e controles) e botões com área de toque confortável (`>= 44px`).
  * Barra de navegação rápida no topo entre **Conta**, **Agendar** e **Admin**.
  * Layout mobile-first que adapta formulários, filtros e a listagem do painel administrativo em cards individuais em telas pequenas (`<= 640px`) e em tabela completa no desktop.

## Regras de Agendamento

* **Dias e horários:** atendimento de segunda a sábado, das `09:00` às `19:00`, sem atendimento aos domingos e feriados cadastrados.
* **Intervalo de horários:** apenas horários de 30 em 30 minutos (`:00` ou `:30`), reforçados no seletor HTML, na validação em `Frontend/js/agendamento.js` e no `AgendamentoController` do backend.
* **Disponibilidade e conflitos:** horários já agendados na data escolhida são desabilitados no seletor de `agendamento.html` e também bloqueados no backend (`409 Conflict`).

## Detalhes de Sessão e Dados

* **Chave no `localStorage`:** `domjonnys_cliente` armazena os dados da sessão do cliente ativo no navegador.
* **Sessão do painel admin (`sessionStorage`):** `domjonnys_admin_unlocked` mantém o painel desbloqueado durante a sessão da aba após validar o PIN configurado.
* **Formato de identificação (`clienteInfo`):** `Nome (email) - Telefone`, usado para manter consistência entre o cadastro/login, o formulário de agendamento e as consultas no banco.

## Endpoints da API (`http://localhost:8080`)

* `GET /api/agendamentos` — lista todos os agendamentos (utilizado no painel administrativo e na checagem de horários ocupados por data).
* `POST /api/agendamentos` — cria um novo agendamento após validações de regra de negócio.
* `GET /api/agendamentos/cliente?termo=...` — busca os agendamentos filtrados pelo termo do cliente.
* `PUT /api/agendamentos/{id}/confirmar` — atualiza o status do agendamento para `CONFIRMADO`.
* `DELETE /api/agendamentos/{id}` — cancela/remove o agendamento informado (usado pelo cliente em `conta.html` e pelo barbeiro em `admin.html`).

## Estrutura do Projeto

* `Backend/`: aplicação Spring Boot (`com.domjonnys.DemoApplication`), controllers REST, regras de negócio, configuração CORS e banco H2.
* `Frontend/`: páginas estáticas (`conta.html`, `agendamento.html`, `admin.html`), folha de estilos (`css/estilo.css`) e scripts (`conta.js`, `js/agendamento.js`, `js/admin.js`).

## Como Executar Localmente

1. **Iniciar o backend:**
   * Execute a aplicação Spring Boot na pasta `Backend` (porta `8080`).
2. **Abrir o frontend:**
   * Sirva a pasta `Frontend` (por exemplo, pelo Live Server em `http://127.0.0.1:5500/Frontend/conta.html`).
3. **Testar o fluxo completo:**
   * Entre ou cadastre um cliente em `conta.html`.
   * Navegue para `agendamento.html`, crie um agendamento em uma data e horário livres (de 30 em 30 minutos, dentro do funcionamento) e confira que horários já ocupados aparecem bloqueados.
   * Confira o registro em **Meus agendamentos** na `conta.html` e teste o cancelamento pelo cliente.
   * Abra `admin.html`, informe o PIN do barbeiro, teste os filtros de data e status e confirme ou cancele agendamentos.
