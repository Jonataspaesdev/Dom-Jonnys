# Dom Jonnys — Sistema de Agendamento e Gestão

Aplicação full-stack para barbearia com backend em **Spring Boot** (Spring Security, Spring Data JPA, H2 Database) e frontend em **HTML, CSS e JavaScript**.

## Regras de Funcionamento e Validações

- **Dias e horários de atendimento:** segunda a sábado, das **09:00 às 19:00**.
- **Bloqueios:** atendimentos aos domingos e feriados são bloqueados, assim como horários fora da faixa de 09:00 a 19:00.
- **Conflito de horários:** impede o agendamento de um novo horário já ocupado na mesma data/faixa.
- **Painel administrativo (`admin.html`):** exibe datas formatadas e gestão dos agendamentos.

## Módulo de Clientes (Cadastro e Login)

- **Entidade `Cliente`:** armazena `id`, `nome`, `telefone`, `email` (único), `senha` (apenas escrita via `@JsonProperty(access = JsonProperty.Access.WRITE_ONLY)`) e `role` (`ROLE_CLIENTE`).
- **Segurança (`BCrypt`):** senhas são criptografadas com `BCryptPasswordEncoder` antes de salvar e conferidas com `passwordEncoder.matches(...)` no login.
- **Endpoints principais (`/api/clientes`):**
  - `POST /api/clientes/cadastrar`: valida campos obrigatórios, bloqueia e-mail duplicado (`409 Conflict`) e salva o cliente com senha criptografada (`201 Created`).
  - `POST /api/clientes/login`: valida e-mail e senha e retorna os dados do cliente autenticado (`200 OK`) ou `401 Unauthorized` em caso de credenciais inválidas.

## Como Executar Localmente

### Backend (Spring Boot)

```bash
cd ~/Documentos/DomJonnys/Backend
./mvnw spring-boot:run
