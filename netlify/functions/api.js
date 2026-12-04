process.env.SERVERLESS_HOST = 'netlify';
const serverless = require('serverless-http');
const app = require('../../server');

// Sem `binary`, as fotos chegam corrompidas.
exports.handler = serverless(app, { binary: ['image/*'] });
