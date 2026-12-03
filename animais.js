const router = require('express').Router();
const mongoose = require('mongoose');
const service = require('../services/animalService');

router.get('/', async (req, res, next) => {
  try {
    res.json(await service.listarDisponiveis());
  } catch (e) {
    next(e);
  }
});

router.get('/:id/foto', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).end();
    const foto = await service.buscarFoto(req.params.id);
    if (!foto) return res.status(404).end();
    res.set({
      'Content-Type': foto.mime,
      'Cache-Control': 'public, max-age=86400',
      'Netlify-CDN-Cache-Control': 'public, max-age=86400',
      'X-Content-Type-Options': 'nosniff',
    });
    res.send(foto.buffer);
  } catch (e) {
    next(e);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ erro: 'Identificador inválido.' });
    }
    const animal = await service.buscarDisponivel(req.params.id);
    if (!animal) return res.status(404).json({ erro: 'Filhote não encontrado ou indisponível.' });
    res.json(animal);
  } catch (e) {
    next(e);
  }
});

module.exports = router;
