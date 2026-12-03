require('dotenv').config();
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { connectDB } = require('./src/config/db');
const animaisRoutes = require('./src/routes/animais');
const depoimentosRoutes = require('./src/routes/depoimentos');

const app = express();
const PORT = process.env.PORT || 3000;
const ON_NETLIFY = process.env.SERVERLESS_HOST === 'netlify'; // definido em netlify/functions/api.js
const SERVERLESS = Boolean(process.env.VERCEL) || ON_NETLIFY;

app.disable('x-powered-by');
// Em hospedagem serverless há um proxy na frente: sem isso, req.ip seria o IP interno da
// plataforma e todos os visitantes dividiriam o mesmo limite de requisições.
if (SERVERLESS) app.set('trust proxy', 1);
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:', 'https:'],
        scriptSrc: ["'self'"],
        connectSrc: ["'self'"],
      },
    },
  })
);
app.use('/api', rateLimit({ windowMs: 60 * 1000, max: 120 }));

// ---------- Administração (Better Auth) ----------
// Carregada sob demanda e uma única vez por instância: visitantes da vitrine
// não pagam o custo de iniciar a autenticação.
let adminPromise = null;

async function initAdmin() {
  if (!(process.env.BETTER_AUTH_SECRET || process.env.ADMIN_EMAIL || process.env.BETTER_AUTH_URL)) {
    console.log('Para configurar o administrador: npm run admin:create');
    return null;
  }
  // Na Vercel, se a URL não foi informada, usa o domínio de produção do projeto.
  if (!process.env.BETTER_AUTH_URL && process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    process.env.BETTER_AUTH_URL = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  await connectDB();
  const { createAuth, ensureAuthIndexes } = await import('./src/config/auth.mjs');
  const { toNodeHandler, fromNodeHeaders } = await import('better-auth/node');
  const auth = createAuth();
  // Os índices são criados por `npm run admin:create`; evitar refazê-los a cada
  // inicialização a frio deixa a primeira requisição mais rápida.
  if (!SERVERLESS) await ensureAuthIndexes(auth);
  return {
    authHandler: toNodeHandler(auth),
    adminHandler: require('./src/routes/admin')(auth, fromNodeHeaders),
  };
}

function loadAdmin() {
  if (!adminPromise) {
    adminPromise = initAdmin().catch((e) => {
      adminPromise = null; // tenta de novo na próxima requisição
      throw e;
    });
  }
  return adminPromise;
}

// Falhas de configuração viram 503 (com o motivo real no log) em vez de derrubar a vitrine.
async function getAdmin() {
  try {
    return await loadAdmin();
  } catch (e) {
    console.error('Administração indisponível:', e.message);
    return null;
  }
}

const withDb = async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (e) {
    console.error('Falha ao conectar no MongoDB:', e.message);
    res.status(503).json({ erro: 'Serviço temporariamente indisponível.' });
  }
};

// Respostas públicas ficam 60 s no cache da CDN (e podem ser servidas por mais 5 min
// enquanto atualizam). Isso reduz as chamadas ao servidor e ao banco, que é o que consome o plano.
const publicCache = (req, res, next) => {
  if (SERVERLESS && req.method === 'GET') {
    res.set('Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=300');
    if (ON_NETLIFY) res.set('Netlify-CDN-Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
  }
  next();
};

app.use('/api/auth', async (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  // Sobrescreve qualquer valor enviado pelo cliente com o IP resolvido pelo Express.
  // Na Netlify, o IP real vem num cabeçalho que a própria plataforma define.
  req.headers['x-robany-client-ip'] = (ON_NETLIFY && req.headers['x-nf-client-connection-ip']) || req.ip;
  const admin = await getAdmin();
  if (!admin) return res.status(503).json({ erro: 'Acesso administrativo não configurado.' });
  res.locals.admin = admin;
  next();
});
// O Better Auth precisa receber o stream original, antes do parser JSON.
app.all('/api/auth/*', (req, res, next) => Promise.resolve(res.locals.admin.authHandler(req, res)).catch(next));
// O painel envia a foto junto com o cadastro, então aceita um corpo maior que o resto da API.
app.use('/api/admin', express.json({ limit: '450kb' }));
app.use(express.json({ limit: '32kb' }));
app.use('/api/admin', async (req, res, next) => {
  const admin = await getAdmin();
  if (!admin) return res.status(503).json({ erro: 'Acesso administrativo não configurado.' });
  return admin.adminHandler(req, res, next);
});

// Configuração pública (número do WhatsApp vem de variável de ambiente)
app.get('/api/config', publicCache, (req, res) => {
  const numero = (process.env.WHATSAPP_NUMBER || '').replace(/\D/g, '');
  res.json({ whatsapp: numero || null, negocio: 'Robany Bulls Poms' });
});
app.use('/api/animais', withDb, publicCache, animaisRoutes);
app.use('/api/depoimentos', withDb, publicCache, depoimentosRoutes);
app.use('/api', (req, res) => res.status(404).json({ erro: 'Rota não encontrada.' }));

// Localmente o Express serve a pasta public. Na Netlify/Vercel ela é servida direto pela CDN
// e os cabeçalhos de segurança vêm do netlify.toml / vercel.json.
app.use(express.static(path.join(__dirname, 'public')));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.set('Cache-Control', 'no-store');
  if (err.type === 'entity.parse.failed') return res.status(400).json({ erro: 'JSON inválido.' });
  if (err.type === 'entity.too.large') return res.status(413).json({ erro: 'Solicitação muito grande.' });
  res.status(500).json({ erro: 'Erro interno do servidor.' });
});

// A Netlify (netlify/functions/api.js) e a Vercel importam este arquivo e usam o app exportado. Rodando com `npm start`,
// conecta ao banco e abre a porta como antes (e falha logo se algo estiver errado).
if (require.main === module) {
  connectDB()
    .then(() => loadAdmin())
    .then(() => app.listen(PORT, () => console.log(`Vitrine em http://localhost:${PORT}`)))
    .catch((e) => {
      console.error('Falha ao iniciar a aplicação:', e.message);
      process.exit(1);
    });
}

module.exports = app;
