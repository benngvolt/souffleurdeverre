const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/multiDossiers');
const auth = require('../middlewares/auth');

// Dossiers artistiques multi-projets : tout est réservé à l'administrateur connecté
router.use(auth);

router.get('/', ctrl.listMultiDossiers);
router.get('/:id', ctrl.getMultiDossier);
router.post('/', ctrl.createMultiDossier);
router.put('/:id', ctrl.updateMultiDossier);
router.patch('/:id', ctrl.renameMultiDossier);
router.post('/:id/duplicate', ctrl.duplicateMultiDossier);
router.delete('/:id', ctrl.deleteMultiDossier);

module.exports = router;
