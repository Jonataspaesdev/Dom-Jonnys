Dom Jonnys — Sistema de Agendamento para Barbearia

Aplicação web full-stack para agendamento de horários na barbearia Dom Jonnys, composta por backend em Java / Spring Boot com banco H2 e frontend em HTML, CSS e JavaScript com layout responsivo mobile-first, tema escuro com detalhes dourados e estrutura baseada em Profissionais para fácil adaptação a diferentes estabelecimentos.

Funcionalidades

Página Inicial (Frontend/index.html):

Apresentação moderna e responsiva da barbearia com destaque para os serviços (Corte de Cabelo, Barba e Combo Corte + Barba), regras de funcionamento e atalhos diretos para agendamento.html e conta.html.

Exibição do estado da sessão ativa do cliente (domjonnys_cliente) e carregamento dinâmico dos profissionais ativos (GET http://localhost:8080/api/profissionais?apenasAtivos=true).

Área do Cliente (Frontend/conta.html e Frontend/conta.js):

Cadastro e login de clientes com persistência da sessão no navegador via localStorage (chave domjonnys_cliente) e histórico local de contas cadastradas (domjonnys_clientes_cadastrados).

Exibição direta da área de agendamentos e do botão Sair da conta quando já existe sessão ativa, ocultando os formulários de login/cadastro até o logout.

Consulta e atualização dos agendamentos do cliente (GET http://localhost:8080/api/agendamentos/cliente?termo=...) com exibição do Profissional responsável, serviço, data, horário e status (PENDENTE ou CONFIRMADO).

Cancelamento do próprio agendamento diretamente em Meus agendamentos (DELETE http://localhost:8080/api/agendamentos/{id}), com confirmação e atualização automática da lista.

Agendamento (Frontend/agendamento.html e Frontend/js/agendamento.js):

Preenchimento automático dos dados do cliente logado no formato padronizado Nome (email) - Telefone (quando disponível).

Seleção do Profissional ativo carregado da API (GET http://localhost:8080/api/profissionais?apenasAtivos=true).

Consulta de disponibilidade por data e profissional (GET http://localhost:8080/api/agendamentos), bloqueando e marcando como (Ocupado) apenas os horários já reservados daquele profissional na data escolhida (e desabilitando opções em domingos ou feriados).

Validação de campos obrigatórios, seleção de profissional (quando houver profissionais ativos), dias de atendimento (segunda a sábado, excluindo domingos e feriados cadastrados), horário de funcionamento (das 09:00 às 19:00) e intervalos fixos de 30 em 30 minutos (ex.: 09:00, 09:30, 10:00).

Envio do agendamento com profissionalId e profissionalNome para POST http://localhost:8080/api/agendamentos.

Painel do Barbeiro / Admin (Frontend/admin.html e Frontend/js/admin.js):

Acesso protegido por PIN do barbeiro (com desbloqueio na sessão atual via sessionStorage e opção de bloquear novamente).

Cadastro de Profissionais (nome e especialidade via POST http://localhost:8080/api/profissionais), alternância entre Ativo e Inativo (PUT http://localhost:8080/api/profissionais/{id}/status) sem perder histórico e exclusão (DELETE http://localhost:8080/api/profissionais/{id}).

Filtros por Profissional, Data e Status (TODOS, PENDENTE, CONFIRMADO), com botão para limpar filtros.

Listagem dos agendamentos em cards no celular e em tabela no computador (com coluna/rótulo de Profissional), ordenação por data e horário e exibição de data no formato DD/MM/AAAA.

Confirmação de agendamentos (PUT http://localhost:8080/api/agendamentos/{id}/confirmar) e cancelamento (DELETE http://localhost:8080/api/agendamentos/{id}).

Bloqueio de duplo clique durante as requisições e mensagens de sucesso ou erro na tela.

UI/UX e Responsividade (Frontend/css/estilo.css):

Visual moderno escuro e dourado (#0f1115, #171a21, #d97706 / #f59e0b) com alto contraste, tipografia legível (16px nos campos e controles) e botões com área de toque confortável (>= 44px).

Barra de navegação rápida no topo entre Conta, Agendar e Admin.

Layout mobile-first que adapta formulários, cadastro de profissionais, filtros e a listagem do painel administrativo em cards individuais em telas pequenas (<= 640px) e em tabela completa no desktop.

Regras de Agendamento e Agenda por Profissional

Agenda individual por profissional: dois profissionais podem atender no mesmo dia e horário desde que não haja conflito para o mesmo profissionalId + data + horario.

Dias e horários: atendimento de segunda a sábado, das 09:00 às 19:00, sem atendimento aos domingos e feriados cadastrados.

Intervalo de horários: apenas horários de 30 em 30 minutos (:00 ou :30), reforçados no seletor HTML, na validação em Frontend/js/agendamento.js e no AgendamentoController do backend.

Disponibilidade e conflitos: horários já ocupados para o profissional e data selecionados são bloqueados na tela de agendamento e recusados no backend (409 Conflict).

Detalhes de Sessão e Dados

Chave no localStorage: domjonnys_cliente armazena os dados da sessão do cliente ativo no navegador, e domjonnys_clientes_cadastrados mantém os perfis cadastrados localmente para login.

Sessão do painel admin (sessionStorage): domjonnys_admin_unlocked mantém o painel desbloqueado durante a sessão da aba após validar o PIN configurado.

Formato de identificação (clienteInfo): Nome (email) - Telefone, usado para manter consistência entre o cadastro/login, o formulário de agendamento e as consultas no banco.

Vínculo com profissional (profissionalId e profissionalNome): armazenados no agendamento para manter a agenda individual e preservar o nome mesmo se o profissional for desativado posteriormente.

Endpoints da API (http://localhost:8080)

GET /api/profissionais?apenasAtivos=true|false — lista profissionais ativos (para clientes e home) ou todos os profissionais (para o painel admin e mapa de nomes na conta).

POST /api/profissionais — cadastra um novo profissional (nome e especialidade).

PUT /api/profissionais/{id}/status — alterna o status ativo/inativo do profissional.

DELETE /api/profissionais/{id} — exclui um cadastro de profissional.

GET /api/agendamentos — lista todos os agendamentos (utilizado no painel administrativo e na checagem de horários ocupados por profissional e data).

POST /api/agendamentos — cria um novo agendamento após validações de regra de negócio e conflito por profissional.

GET /api/agendamentos/cliente?termo=... — busca os agendamentos filtrados pelo termo do cliente.

PUT /api/agendamentos/{id}/confirmar — atualiza o status do agendamento para CONFIRMADO.

DELETE /api/agendamentos/{id} — cancela/remove o agendamento informado (usado pelo cliente em conta.html e pelo barbeiro em admin.html).

Estrutura do Projeto

Backend/: aplicação Spring Boot (com.domjonnys.DemoApplication), entidades (Agendamento, Profissional), controllers REST (AgendamentoController, ProfissionalController), repositórios JPA, regras de negócio, configuração CORS e banco H2.

Frontend/: página inicial (index.html), páginas funcionais (conta.html, agendamento.html, admin.html), folha de estilos (css/estilo.css) e scripts (conta.js, js/agendamento.js, js/admin.js).

Como Executar Localmente

Iniciar o backend:

Na pasta Backend, execute ./mvnw spring-boot:run (porta 8080).

Abrir o frontend:

Sirva a pasta Frontend (por exemplo, pelo Live Server em http://127.0.0.1:5500/Frontend/ ou http://127.0.0.1:5500/Frontend/conta.html).

Testar o fluxo completo:

Abra admin.html, desbloqueie com o PIN do barbeiro e cadastre um ou mais profissionais.

Acesse index.html para conferir os serviços, horários e profissionais ativos, e entre ou cadastre um cliente em conta.html (testando também o botão Sair da conta).

Navegue para agendamento.html, escolha o profissional, o serviço, a data e o horário livre, e confirme que horários ocupados daquele profissional aparecem bloqueados sem travar a agenda dos outros profissionais.

Confira o agendamento (com o nome do profissional) em Meus agendamentos na conta.html e teste o cancelamento pelo cliente.

No admin.html, teste os filtros por profissional, data e status e confirme ou cancele agendamentos.
