const mongoose = require('mongoose');

// Em hospedagem serverless (Vercel) o processo pode ser reaproveitado entre requisições
// ou criado do zero a qualquer momento. Por isso a conexão é feita sob demanda e a
// promessa é guardada: chamadas simultâneas compartilham a mesma conexão.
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
        connecting = null; // permite nova tentativa na próxima requisição
        throw e;
      });
  }
  await connecting;
}

module.exports = { connectDB, mongoose };
