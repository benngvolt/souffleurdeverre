const express = require('express');
const router = express.Router();
const contactDetailsCtrl = require('../controllers/contactDetails');
const auth = require('../middlewares/auth');

// Lecture publique (modale Contact du site, newsletter), modification réservée à l'administrateur
router.get('/', contactDetailsCtrl.getContactDetails);
router.put('/', auth, contactDetailsCtrl.updateContactDetails);

module.exports = router;
