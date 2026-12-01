const express = require('express');
const router = express.Router();
const bilansCtrl = require('../controllers/bilans');
const auth = require('../middlewares/auth');

// Brouillons de bilan artistique : tout est réservé à l'administrateur connecté
router.use(auth);

router.get('/', bilansCtrl.listBilans);
router.get('/:id', bilansCtrl.getBilan);
router.post('/', bilansCtrl.createBilan);
router.put('/:id', bilansCtrl.updateBilan);
router.patch('/:id', bilansCtrl.renameBilan);
router.post('/:id/duplicate', bilansCtrl.duplicateBilan);
router.delete('/:id', bilansCtrl.deleteBilan);

module.exports = router;
