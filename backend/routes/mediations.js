const express = require('express');
const router = express.Router();
const mediationsCtrl = require('../controllers/mediations');
const auth = require('../middlewares/auth');

// Médiations : tout est réservé à l'administrateur connecté
router.use(auth);

router.get('/', mediationsCtrl.getAllMediations);
router.post('/', mediationsCtrl.createMediation);
router.put('/:id', mediationsCtrl.updateOneMediation);
router.delete('/:id', mediationsCtrl.deleteOneMediation);

module.exports = router;
