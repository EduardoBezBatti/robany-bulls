const mongoose = require('mongoose');

// Conexão sob demanda; requisições simultâneas compartilham a mesma promessa.
let connecting = null;

async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('Defina MONGODB_URI (arquivo .env localmente ou variável de ambiente na hospedagem)');
  if (mongoose.connection.readyState === 1) return;
  if (!connecting) {
    connecting = mongoose
      .connect(uri, { serverSelectionTimeoutMS: 8000, maxPoolSize: 10 })
      .then(() => console.log('MongoDB conectado.'))
      .catch((e) => {
        connecting = null;
        throw e;
      });
  }
  await connecting;
}

module.exports = { connectDB, mongoose };
