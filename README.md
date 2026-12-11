# ODRCON — Guia de Acesso e Regras do Sistema

Este guia descreve os pré-requisitos, as variáveis de ambiente (sem credenciais reais), o passo a passo para executar o projeto localmente e as regras de acesso de cada perfil de usuário.

> **Importante sobre segurança:** não registre senhas reais, usuários de banco ou chaves de API neste README nem no Git. Envie o arquivo `.env` (ou os valores reais das variáveis) diretamente ao mentor por um canal privado.

---

## 1. Estrutura do projeto

- **Backend:** `squad17_odrcon_backend` (Java 17+ / Spring Boot, porta padrão `8080`)
- **Frontend:** `squad17_odrcon_frontend` (React + Vite, porta padrão `5173`, com proxy de `/api` para `http://localhost:8080`)

---

## 2. Variáveis de ambiente (Backend)

Na raiz do repositório **backend**, crie um arquivo `.env` (ignorado pelo `.gitignore`) no formato `.properties`, **sem aspas nos valores**:

```properties
DB_HOST=<hostname-do-postgres-no-neon>
DB_USERNAME=<usuario-do-banco>
DB_PASSWORD=<senha-do-banco>
GEMINI_API_KEY=<sua-chave-gemini-opcional>
```

Observações:
- Em `DB_HOST`, informe apenas o hostname (sem `https://`, porta ou caminho). O Spring monta a URL `jdbc:postgresql://${DB_HOST}:5432/neondb?sslmode=require`.
- `GEMINI_API_KEY` é opcional e usada apenas na funcionalidade de sugestão/reformulação por IA no formulário de reclamação.
- O Hibernate usa `spring.jpa.hibernate.ddl-auto=validate`, portanto o banco precisa estar acessível e com as tabelas já criadas (incluindo os scripts em `database/scripts/`, como `2026-12-04_criar_who5_avaliacao.sql`).

---

## 3. Passo a passo para executar localmente

### 3.1. Subir o Backend
Na raiz de `squad17_odrcon_backend`:

```powershell
mvn spring-boot:run
```

*(Ou execute a classe `BackendApplication` diretamente pela IDE com o `.env` presente na raiz do backend.)*

Aguarde a inicialização na porta `8080`.

### 3.2. Subir o Frontend
Na raiz de `squad17_odrcon_frontend`:

```powershell
npm install
npm run dev
```

Acesse no navegador: `http://localhost:5173`

---

## 4. Regras do sistema e fluxo de acesso por perfil

### Regras gerais
- **Isolamento por empresa (`id_empresa`):** todas as operações autenticadas são vinculadas à empresa da conta logada. Um administrador só visualiza e gerencia reclamações e indicadores WHO-5 da **mesma empresa** à qual sua conta pertence.
- **Login (`/login`):** além de e-mail e senha, é obrigatório selecionar a **Empresa** correspondente ao cadastro do usuário.
- **Cadastro público (`/cadastro`):** cria exclusivamente contas com perfil `CLIENTE` na empresa selecionada. Contas `COLABORADOR`, `RESPONSAVEL` e `ADMIN` precisam estar previamente cadastradas no banco de dados com seus respectivos perfis.
- **Reclamações anônimas:** podem ser enviadas sem login pela rota `/reclamacao` (selecionando empresa e unidade), mas **não permitem** formalizar termo de acordo.
- **Duplicidade:** o backend bloqueia envios com texto normalizado idêntico em memória durante a execução atual (`409 Conflict`).

### Perfis de acesso

| Perfil | Rota após login | O que pode fazer |
| :--- | :--- | :--- |
| **Público (sem login)** | `/` | Enviar reclamação anônima (`/reclamacao`), consultar protocolo (`/procurar`), cadastrar conta de cliente (`/cadastro`) ou fazer login (`/login`). |
| **CLIENTE** | `/cliente` *(Área do Cliente)* | Registrar reclamações (`/cliente/nova`), acompanhar suas reclamações (`/cliente/minhas`), buscar por protocolo (`/procurar`), interagir em propostas e assinar termo de acordo. Não acessa `/admin` nem `/colaborador/avaliacao`. |
| **COLABORADOR** | `/cliente` *(Área do Colaborador)* | Possui os mesmos recursos de registro e acompanhamento de reclamações (`/cliente/nova`, `/cliente/minhas`, `/procurar`) e acesso exclusivo ao formulário **Avaliação de Bem-Estar (WHO-5)** em `/colaborador/avaliacao`. Suas reclamações identificadas vão para a fila administrativa da **mesma empresa**. Não acessa `/admin`. |
| **ADMIN / RESPONSAVEL** | `/admin` *(Área Administrativa)* | Acessa o **Dashboard** (métricas, gráficos mensais e média WHO-5 da empresa) e **Gerenciar Reclamações** (visualizar todas as reclamações da empresa, enviar propostas, resolver e emitir termo de acordo). Ao acessar `/cliente`, é redirecionado para `/admin`. |

---

## 5. Passo a passo sugerido para testes do mentor

1. **Testar como Cliente:**
   - Crie uma conta em `/cadastro` (ou faça login com um `CLIENTE` existente) selecionando a empresa desejada.
   - Em `/cliente`, acesse **Nova reclamação** e envie um relato (identificado ou com acordo).
   - Confira o protocolo gerado e acompanhe em **Minhas reclamações** (`/cliente/minhas`).

2. **Testar como Colaborador:**
   - Faça login em `/login` com uma conta de perfil `COLABORADOR` **da mesma empresa**.
   - Na **Área do Colaborador** (`/cliente`), clique em **Avaliação de Bem-Estar (WHO-5)** (`/colaborador/avaliacao`), responda às 5 afirmações (escala de `0` a `5`) considerando as últimas duas semanas e clique em **Enviar avaliação**.
   - Se desejar, registre também uma reclamação em **Nova reclamação** e acompanhe em **Minhas reclamações**.

3. **Testar como Admin / Responsável:**
   - Faça login em `/login` com uma conta `ADMIN` ou `RESPONSAVEL` **da mesma empresa** utilizada nos testes anteriores.
   - Na aba **Dashboard**, verifique os indicadores (incluindo a média WHO-5).
   - Na aba **Gerenciar Reclamações**, visualize as reclamações enviadas tanto pelo cliente quanto pelo colaborador daquela empresa, proponha soluções ou marque como resolvida.
