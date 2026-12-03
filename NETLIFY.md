# Publicação gratuita na Netlify

Este guia publica a vitrine **sem custo e sem computador ligado**: o site (pasta `public`) é servido pela CDN da Netlify e a API roda como função, só quando alguém acessa. O banco é o MongoDB Atlas (plano Free).

## Por que Netlify e não Vercel

O plano gratuito da Vercel (Hobby) é restrito a uso pessoal e não comercial. O plano gratuito da Netlify permite uso comercial, segundo as fontes consultadas, e tem limite fixo de 300 créditos por mês, sem cobrança extra: ao esgotar, o site é pausado em vez de gerar fatura. Confirme as regras atuais em netlify.com/pricing antes de entregar ao cliente. Uma vitrine com cache de 60 s consome poucos créditos.

O projeto continua compatível com a Vercel (veja [VERCEL.md](VERCEL.md)), mas só com plano pago para uso comercial.

## O que foi adicionado ao projeto

| Arquivo | Função |
| --- | --- |
| `netlify/functions/api.js` | Função que executa o app Express (`server.js`) |
| `netlify.toml` | Pasta publicada, redirecionamento de `/api/*` para a função e cabeçalhos de segurança |
| `server.js`, `src/config/db.js` | Conexão sob demanda, cache de 60 s nas listagens públicas e IP real do visitante |
| `package.json` | Nova dependência `serverless-http` |

## Passo a passo

### 1. MongoDB Atlas

1. Crie um cluster **Free** e um usuário de banco com senha forte.
2. Em **Network Access**, libere `0.0.0.0/0` (as funções não têm IP fixo; a proteção é usuário/senha + TLS).
3. Copie a string de conexão com o nome da base: `mongodb+srv://USUARIO:SENHA@cluster.mongodb.net/robany-bulls?retryWrites=true&w=majority`.

### 2. Criar o administrador (no seu computador, uma única vez)

Crie um `.env` local:

```dotenv
MONGODB_URI=mongodb+srv://...
ADMIN_EMAIL=email-da-dona@exemplo.com
BETTER_AUTH_URL=https://endereco-final-do-site
```

Execute:

```bash
npm install
npm run admin:create -- --generate
```

A senha gerada fica em `.admin-acesso.local.txt`; entregue à dona e apague o arquivo. O `.env` receberá um `BETTER_AUTH_SECRET`: guarde-o para o passo 4. O `npm install` também atualiza o `package-lock.json` com a nova dependência; faça commit dele.

Opcional, **só em base nova e vazia**: `npm run seed` insere dados de demonstração e apaga o que existir.

### 3. GitHub

Envie o projeto para um repositório no GitHub (o `.gitignore` já exclui `.env`).

### 4. Netlify

1. Em app.netlify.com, **Add new project > Import an existing project** e escolha o repositório. As configurações vêm do `netlify.toml`.
2. Em **Site configuration > Environment variables**, cadastre:

| Variável | Valor |
| --- | --- |
| `MONGODB_URI` | URI do Atlas |
| `WHATSAPP_NUMBER` | Somente dígitos, com DDI e DDD (ex.: `5547999999999`) |
| `BETTER_AUTH_SECRET` | O segredo do passo 2 (mínimo 32 caracteres) |
| `BETTER_AUTH_URL` | Endereço público com `https://`, sem barra no final (ex.: `https://robanybulls.netlify.app`) |
| `ADMIN_EMAIL` | O mesmo e-mail do passo 2 |

3. Faça o deploy. Se o endereço só for definido depois (nome do site ou domínio próprio), ajuste `BETTER_AUTH_URL` e faça **Deploys > Trigger deploy**. Se ele não bater com o endereço do navegador, o login e as edições do painel são recusados.

### 5. Conferir

1. `/` abre e os filhotes aparecem.
2. `/api/config` mostra o número do WhatsApp.
3. `/admin/`: entre, crie um filhote, troque a senha e saia. É o único fluxo que envia dados ao servidor; teste logo no primeiro deploy.
4. Em caso de erro, veja **Logs > Functions** na Netlify. Mensagens úteis: `Administração indisponível: ...` (variável faltando) e `Falha ao conectar no MongoDB: ...` (URI ou Network Access).

## Limites

- Edições no painel podem levar até cerca de 1 minuto para aparecer na vitrine (cache da CDN).
- O limite de 120 requisições por minuto usa memória local de cada instância; o limite de tentativas de login usa o banco e vale para todas.
- A primeira visita após um período parado é um pouco mais lenta.
- O Atlas Free pode pausar o cluster por inatividade prolongada; é só retomar pelo painel.
- Não rode `npm run seed` na base depois que a dona começar a cadastrar filhotes.
