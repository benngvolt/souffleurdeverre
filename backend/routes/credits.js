const express = require('express');
const router = express.Router();
const creditsCtrl = require('../controllers/credits');
const auth = require('../middlewares/auth');

// Lecture publique (modale Contact du site), modification réservée à l'administrateur
router.get('/', creditsCtrl.getCredits);
router.put('/', auth, creditsCtrl.updateCredits);

module.exports = router;
