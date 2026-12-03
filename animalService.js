const Animal = require('../models/Animal');

const DATA_URI = /^data:(image\/(?:jpeg|webp));base64,(.+)$/s;

// Fotos enviadas pelo painel ficam no banco como data URI. A API pública não devolve esse texto
// enorme dentro da lista: troca por um endereço curto, com versão para o cache renovar ao trocar a foto.
function publico(animal) {
  if (animal && DATA_URI.test(animal.imagem || '')) {
    animal.imagem = `/api/animais/${animal._id}/foto?v=${new Date(animal.updatedAt).getTime()}`;
  }
  return animal;
}

// RN01 - somente animais com status "Disponível" aparecem na vitrine
async function listarDisponiveis() {
  const lista = await Animal.find({ status: 'Disponível' }).sort({ createdAt: -1 }).lean();
  return lista.map(publico);
}

async function buscarDisponivel(id) {
  return publico(await Animal.findOne({ _id: id, status: 'Disponível' }).lean());
}

async function buscarFoto(id) {
  const animal = await Animal.findOne({ _id: id, status: 'Disponível' }).select('imagem').lean();
  const partes = DATA_URI.exec((animal && animal.imagem) || '');
  return partes ? { mime: partes[1], buffer: Buffer.from(partes[2], 'base64') } : null;
}

module.exports = { listarDisponiveis, buscarDisponivel, buscarFoto };
