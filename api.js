// Função da Netlify que executa o app Express. Só roda quando alguém acessa a API.
process.env.SERVERLESS_HOST = 'netlify';
const serverless = require('serverless-http');
const app = require('../../server');

// binary: as fotos precisam voltar como binário (base64 no envelope da função), senão chegam corrompidas.
exports.handler = serverless(app, { binary: ['image/*'] });
