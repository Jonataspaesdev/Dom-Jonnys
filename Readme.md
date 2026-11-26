# Dom Jonnys — Sistema de Agendamento para Barbearia

Aplicação full-stack para agendamento de serviços de barbearia, autenticação de clientes, consulta de agendamentos do cliente e painel administrativo para o barbeiro.

## Tecnologias Utilizadas

- **Backend:** Java, Spring Boot, Spring Security, Spring Data JPA, Apache Maven
- **Banco de Dados:** H2 Database (em memória com H2 Console habilitado)
- **Frontend:** HTML5, CSS3, JavaScript (Vanilla JS com `fetch` e `localStorage`)

## Endpoints Principais

### Clientes (`/api/clientes`)
- `POST /api/clientes/cadastrar` — Cadastra um novo cliente e retorna os dados da sessão.
- `POST /api/clientes/login` — Autentica o cliente por e-mail e senha.

### Agendamentos (`/api/agendamentos`)
- `GET /api/agendamentos` — Lista todos os agendamentos.
- `GET /api/agendamentos/cliente?termo=...` — Filtra os agendamentos correspondentes ao termo informado (e-mail ou nome do cliente).
- `POST /api/agendamentos` — Cria um novo agendamento validando dia da semana, feriados, horário de funcionamento (09:00 às 19:00) e conflito de data/horário.
- `PUT /api/agendamentos/{id}/confirmar` — Altera o status do agendamento para `CONFIRMADO`.
- `DELETE /api/agendamentos/{id}` — Remove/cancela um agendamento.

## Páginas e Fluxos

- **`conta.html` / `conta.js`:** Cadastro, login, persistência da sessão em `localStorage` (`domjonnys_cliente`), logout e seção **Meus agendamentos** consultando `/api/agendamentos/cliente`.
- **`agendamento.html`:** Criação de novos agendamentos consumindo `POST /api/agendamentos`.
- **`admin.html`:** Painel do barbeiro para visualizar, confirmar e cancelar agendamentos.

## Como Executar Localmente

1. Inicie o backend Spring Boot na raiz do projeto:
   ```bash
   ./mvnw spring-boot:run

    Acesse o H2 Console em http://localhost:8080/h2-console (JDBC URL: jdbc:h2:mem:domjonnysdb).

    Abra as páginas do frontend via Live Server (ex.: http://127.0.0.1:5500/conta.html, agendamento.html e admin.html).
