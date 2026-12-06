const express = require('express');
const router = express.Router();
const { extractRegistration } = require('./ai.controller');
const { extractRegistrationSchema } = require('./ai.schema');
const validate = require('../../middleware/validate');
const { verifyToken, authorize } = require('../../middleware/auth');

// Semua endpoint AI wajib login dan hanya dapat diakses oleh parent atau admin
router.use(verifyToken);

router.post(
  '/extract-registration',
  authorize('admin', 'parent'),
  validate(extractRegistrationSchema),
  extractRegistration
);

module.exports = router;