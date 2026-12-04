# Robany Bulls Poms — Vitrine Virtual

Vitrine web de filhotes de um canil, com painel administrativo para a própria criadora manter o conteúdo. Projeto de extensão da **Univali**, disciplina de **Programação Web**.

| | |
|---|---|
| **Sistema em produção** | https://robany-bulls.netlify.app |
| **Painel administrativo** | https://robany-bulls.netlify.app/admin/ |
| **Repositório** | https://github.com/Piterfox07/robany-bulls-github |
| **Integrantes** | _[preencher: nomes e RA dos integrantes]_ |

---

## 1. Sobre o sistema e o cliente

**Cliente atendido:** o *Robany Bulls Poms*, canil de uma microempreendedora que divulgava seus filhotes de forma dispersa. A proposta foi reunir tudo em um site simples: os filhotes disponíveis, a história do negócio e depoimentos de clientes, com contato direto pelo WhatsApp.

**O que o sistema faz**

- **Vitrine pública:** lista só os filhotes com status *Disponível*, mostrando nome, raça, cor, sexo, idade, peso, preço e foto. Cada card tem um botão **Tenho Interesse** que abre o WhatsApp da criadora com uma mensagem já citando o filhote.
- **Seções institucionais:** apresentação do negócio (*Sobre*), depoimentos de clientes (só os autorizados) e chamada final para contato.
- **Painel administrativo (`/admin/`):** a criadora faz login e cadastra, edita e exclui filhotes e depoimentos, envia fotos arrastando o arquivo do computador e altera a própria senha, sem mexer em código.
- **Fora do escopo, de propósito:** o site **não** processa pagamentos nem cadastra visitantes. A negociação continua pelo WhatsApp.

## 2. Tecnologias

| Camada | Tecnologia |
|---|---|
| Front-end | HTML5, CSS3 e JavaScript puro (sem framework), responsivo |
| Back-end | Node.js 22 e Express 4 |
| Autenticação | [Better Auth](https://www.better-auth.com/) (senha com hash, sessão de 8 horas, limite de tentativas de login) |
| Banco de dados | MongoDB (Atlas, plano gratuito) com Mongoose 8 |
| Segurança HTTP | Helmet (CSP e cabeçalhos) e express-rate-limit |
| Hospedagem | Netlify (arquivos estáticos + função serverless) |

## 3. Arquitetura e como front-end e back-end se conectam

Front-end e back-end ficam **no mesmo repositório e no mesmo endereço**, em pastas separadas:

```
Navegador ──► https://robany-bulls.netlify.app
               │
               ├── /, /admin/, /css, /js, /img ──► arquivos estáticos de public/ (CDN da Netlify)
               │
               └── /api/*  ──► redirecionamento (netlify.toml)
                               └─► netlify/functions/api.js  (Express empacotado com serverless-http)
                                     └─► MongoDB Atlas (Mongoose)
```

- O front-end chama a API por caminhos relativos (`/api/...`), então não há configuração de CORS nem dois endereços para manter.
- Localmente, o mesmo Express (`server.js`) serve os arquivos de `public/` e a API na porta 3000.
- Camadas do back-end: **rotas** (`src/routes`) → **serviços/regras de negócio** (`src/services`) → **modelos** (`src/models`).

### Estrutura de pastas

```
.
├── public/                  # FRONT-END
│   ├── index.html           # vitrine pública
│   ├── css/style.css
│   ├── js/app.js            # busca a API e monta a página
│   ├── img/                 # imagens do site
│   └── admin/               # painel administrativo (HTML, CSS, JS)
├── server.js                # BACK-END: app Express (roda local e na função)
├── netlify/functions/api.js # entrada serverless usada na Netlify
├── src/
│   ├── config/              # conexão com o banco e autenticação
│   ├── models/              # schemas Mongoose (Animal, Depoimento)
│   ├── routes/              # rotas públicas e administrativas
│   ├── services/            # regras de negócio
│   ├── scripts/create-admin.mjs
│   └── seed/seed.js         # dados de demonstração
├── test/                    # testes automatizados
├── docs/                    # documentação detalhada
├── netlify.toml             # publicação, redirecionamento /api/* e cabeçalhos
└── .env.example             # modelo das variáveis de ambiente
```

## 4. Como configurar e rodar localmente

### Pré-requisitos

- [Git](https://git-scm.com/) e [Node.js](https://nodejs.org/) **22 ou superior** (com npm)
- Um banco MongoDB: local ou, o mais simples, um cluster gratuito no Atlas (veja a [seção 5](#5-banco-de-dados))

### Passo a passo

```bash
# 1. Baixar o projeto
git clone https://github.com/Piterfox07/robany-bulls-github.git
cd robany-bulls-github

# 2. Instalar as dependências
npm install          # (ou npm ci, para usar exatamente o package-lock.json)

# 3. Criar o arquivo de configuração
cp .env.example .env            # Linux / macOS / PowerShell
# copy .env.example .env        # Prompt de Comando do Windows
```

Abra o `.env` e preencha (veja a tabela abaixo). Depois:

```bash
# 4. (opcional) popular o banco com dados de demonstração
npm run seed

# 5. Criar o administrador do painel
npm run admin:create -- --generate

# 6. Rodar
npm run dev          # reinicia sozinho ao salvar arquivos
# ou: npm start
```

Acesse **http://localhost:3000** (vitrine) e **http://localhost:3000/admin/** (painel).

### Variáveis de ambiente

O modelo está em [`.env.example`](.env.example). **Nunca versione o `.env`**: ele já está no `.gitignore`.

| Variável | Obrigatória | Descrição |
|---|---|---|
| `MONGODB_URI` | sim | String de conexão do MongoDB, **incluindo o nome do banco** (ex.: `.../robany-bulls?retryWrites=true&w=majority`) |
| `WHATSAPP_NUMBER` | sim | WhatsApp da criadora: só dígitos, com DDI e DDD (ex.: `5547999999999`). Sem ele, os botões ficam desabilitados |
| `BETTER_AUTH_SECRET` | para o painel | Segredo de pelo menos 32 caracteres que assina as sessões |
| `BETTER_AUTH_URL` | para o painel | Endereço do site: `http://localhost:3000` local; na produção, `https://robany-bulls.netlify.app` (sem barra no final) |
| `ADMIN_EMAIL` | para o painel | E-mail do administrador. Precisa ser o mesmo usado em `admin:create` |
| `PORT` | não | Porta local (padrão 3000) |

> O comando `npm run admin:create` preenche sozinho no `.env` o que estiver faltando entre `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` e `ADMIN_EMAIL`. O `MONGODB_URI` você precisa informar antes.

### Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor local com reinício automático |
| `npm start` | Servidor local |
| `npm run seed` | Popula o banco com dados de demonstração (**apaga** filhotes e depoimentos existentes) |
| `npm run admin:create` | Cria o administrador. Opções: `-- --generate` (gera a senha) e `-- --reset` (redefine a senha de um admin existente) |
| `npm test` | Testes automatizados |

## 5. Banco de dados

O projeto usa **MongoDB**. Não há migrações: as coleções são criadas automaticamente na primeira gravação.

### Coleções

| Coleção | Conteúdo |
|---|---|
| `animals` | Filhotes: `nome`, `raca`, `cor`, `sexo` (Macho/Fêmea), `idadeMeses`, `pesoKg`, `preco`, `imagem`, `status` (*Disponível*, *Reservado* ou *Vendido*) |
| `depoimentos` | Depoimentos: `nome`, `legenda`, `texto`, `estrelas` (1 a 5), `autorizado` (só os `true` aparecem no site) |
| `user`, `account`, `session`, `verification`, `rateLimit` | Autenticação do painel, criadas pelo Better Auth. Contêm dados privados (hash de senha, sessões) |

Detalhes dos campos e regras em [`docs/DADOS.md`](docs/DADOS.md).

### Como criar o banco no MongoDB Atlas (gratuito)

1. Crie uma conta em [mongodb.com/atlas](https://www.mongodb.com/atlas) e um **cluster gratuito (M0)**.
2. Em **Database Access**, crie um usuário com senha (de preferência só letras e números, para não precisar codificar caracteres na URI).
3. Em **Network Access**, libere o acesso. Para a hospedagem serverless, é necessário `0.0.0.0/0`, porque os IPs mudam; em desenvolvimento, pode liberar apenas o seu IP.
4. Em **Database > Connect > Drivers**, copie a string de conexão.
5. Monte a `MONGODB_URI` **colocando o nome do banco** depois de `.mongodb.net/` e trocando `<password>` pela senha:

   ```
   mongodb+srv://USUARIO:SENHA@cluster0.xxxxx.mongodb.net/robany-bulls?retryWrites=true&w=majority
   ```

6. Cole no `.env` (local) ou nas variáveis de ambiente da hospedagem (produção).

Não é preciso criar as coleções manualmente. Para usar um MongoDB local, a URI é `mongodb://127.0.0.1:27017/robany-bulls`.

### Script de criação e dados mínimos

O script [`src/seed/seed.js`](src/seed/seed.js) (`npm run seed`) cria as coleções `animals` e `depoimentos` e insere os **dados mínimos de demonstração**: 6 filhotes disponíveis, 1 filhote vendido (para mostrar que não aparece na vitrine) e 3 depoimentos autorizados.

> ⚠️ **O seed apaga todos os filhotes e depoimentos da base configurada.** Use só em uma base de desenvolvimento, **nunca em produção**. Ele não apaga contas de administrador.

## 6. Usuário de teste / credenciais de demonstração

A vitrine pública não exige login. O painel `/admin/` exige.

- **Ambiente local:** rode `npm run admin:create -- --generate`. O comando cria o administrador (e-mail padrão `admin@robany.local`, se `ADMIN_EMAIL` não estiver definido) e grava a senha gerada no arquivo `.admin-acesso.local.txt`, que o Git ignora. Entre em `http://localhost:3000/admin/` com esses dados e **apague o arquivo depois**.
- **Ambiente de produção:** o site publicado pertence ao cliente, por isso as credenciais **não são publicadas neste repositório público**. O acesso de demonstração foi entregue ao professor junto com a submissão do trabalho: _[preencher: onde as credenciais foram informadas, ex.: campo de comentários da entrega]_.

## 7. Deploy (produção)

**Endereço:** https://robany-bulls.netlify.app (painel em `/admin/`). Front-end e back-end estão no mesmo serviço, conforme a [seção 3](#3-arquitetura-e-como-front-end-e-back-end-se-conectam).

### Como publicar

1. Suba o repositório no GitHub (use `git` ou o GitHub Desktop; **não** o upload pelo navegador, que perde a estrutura de pastas e ignora o `.gitignore`).
2. Na Netlify: **Add new project > Import an existing project**, escolha o repositório. Não é preciso alterar nenhuma configuração: o [`netlify.toml`](netlify.toml) define a pasta publicada (`public`), a função de API e os cabeçalhos de segurança.
3. Em **Project configuration > Environment variables**, cadastre `MONGODB_URI`, `WHATSAPP_NUMBER`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` e `ADMIN_EMAIL`. Marque `MONGODB_URI` e `BETTER_AUTH_SECRET` como secretas.
4. Faça o deploy (**Deploys > Trigger deploy**). Mudar uma variável exige um novo deploy.
5. Crie o administrador de produção **a partir do seu computador**, com o `.env` apontando para o banco de produção: `npm run admin:create -- --generate`.
6. Confira `/api/config`, `/api/animais` e o login em `/admin/`.

Guia completo, com solução de problemas: [`docs/NETLIFY.md`](docs/NETLIFY.md).

### Observações sobre o plano gratuito

Netlify e Atlas gratuitos têm limites de uso (créditos e deploys na Netlify; um cluster gratuito do Atlas é pausado após um período longo de inatividade). Para uma vitrine desse porte o consumo é baixo; confira os limites vigentes nos painéis de cada serviço.

## 8. API

Documentação completa, com exemplos: [`docs/API.md`](docs/API.md).

| Método | Rota | Acesso | Descrição |
|---|---|---|---|
| GET | `/api/config` | público | Número do WhatsApp e nome do negócio |
| GET | `/api/animais` | público | Filhotes disponíveis |
| GET | `/api/animais/:id` | público | Um filhote disponível |
| GET | `/api/animais/:id/foto` | público | Foto enviada pelo painel |
| GET | `/api/depoimentos` | público | Depoimentos autorizados |
| — | `/api/auth/*` | público | Login, logout e troca de senha (Better Auth) |
| GET | `/api/admin/me` | admin | Dados do administrador logado |
| GET, POST, PATCH, DELETE | `/api/admin/animais[/:id]` | admin | Gerenciar filhotes |
| GET, POST, PATCH, DELETE | `/api/admin/depoimentos[/:id]` | admin | Gerenciar depoimentos |

## 9. Testes

```bash
npm test
```

Os testes validam autenticação e o gerenciamento de filhotes e depoimentos. Eles usam o `MONGODB_URI` do `.env`, mas criam e usam uma **base temporária com nome aleatório**, sem tocar nos dados reais.

## 10. Requisitos atendidos

| Requisito | Onde está |
|---|---|
| **RF01/RF02** Vitrine de filhotes com dados padronizados | `GET /api/animais` + cards em `public/js/app.js` |
| **RF03** Apresentação do negócio | Seção *Sobre* em `public/index.html` |
| **RF04** Depoimentos | `GET /api/depoimentos` (só `autorizado: true`) |
| **RF05** Contato por WhatsApp | Botões com mensagem por filhote; número em `WHATSAPP_NUMBER` |
| **RN01** Só filhotes disponíveis aparecem | `src/services/animalService.js` |
| **RN02** Sem pagamentos nem cadastro de visitantes | Escopo do sistema |
| **Gestão sem programar** | Painel `/admin/` com login, CRUD e upload de foto |
| **Identidade visual** (bege, areia e verde-musgo) | Variáveis CSS em `public/css/style.css` |
| **Responsividade** | CSS com adaptação para celular e menu mobile |

## 11. Segurança e privacidade

- Credenciais e segredos ficam em variáveis de ambiente; `.env` e arquivos de acesso estão no `.gitignore`.
- Cabeçalhos de segurança e política de conteúdo (CSP) via Helmet e `netlify.toml`.
- Limite de requisições na API e de tentativas de login.
- Dados do banco são inseridos na página como texto (nunca como HTML), contra XSS.
- Fotos enviadas passam por validação no servidor (apenas JPEG/WebP, conferência do conteúdo e limite de tamanho).
- Depoimentos só são exibidos com `autorizado: true`; a autorização real do cliente deve ser obtida fora do sistema. Use somente fotos autorizadas pelos donos das imagens.
- O número de WhatsApp é público por natureza (é o contato do negócio).

## 12. Limitações conhecidas

- Um único nível de administrador, sem autenticação em dois fatores nem trilha de auditoria.
- A vitrine não tem filtros nem página individual por filhote.
- Textos fixos da página (topo, *Sobre*, rodapé) e o número de WhatsApp são alterados no código ou nas variáveis de ambiente, não pelo painel.
- Fotos ficam no banco (reduzidas a cerca de 150 KB); adequado ao porte da vitrine, mas não a um catálogo grande.
- Conteúdo de demonstração (textos, preços e depoimentos) deve ser revisado antes do uso comercial.

## 13. Documentação adicional

| Documento | Conteúdo |
|---|---|
| [`docs/OPERACAO.md`](docs/OPERACAO.md) | Instalação, execução, manutenção e problemas comuns |
| [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md) | Estrutura, fluxos e proteções |
| [`docs/API.md`](docs/API.md) | Endpoints, exemplos e erros |
| [`docs/DADOS.md`](docs/DADOS.md) | Schemas, regras e gestão pelo MongoDB |
| [`docs/ADMINISTRACAO.md`](docs/ADMINISTRACAO.md) | Painel, login, fotos e recuperação de senha |
| [`docs/NETLIFY.md`](docs/NETLIFY.md) | Publicação gratuita na Netlify |
| [`docs/REQUISITOS-E-VALIDACAO.md`](docs/REQUISITOS-E-VALIDACAO.md) | Rastreabilidade dos requisitos e validação |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Fluxo de desenvolvimento |

## 14. Licença

O `package.json` declara a licença MIT. Confirme o titular antes de incluir o texto da licença.
