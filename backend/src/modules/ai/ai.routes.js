const express = require('express');
const router = express.Router();
const { extractRegistration, suggestFollowup } = require('./ai.controller');
const { extractRegistrationSchema, suggestFollowupSchema } = require('./ai.schema');
const validate = require('../../middleware/validate');
const { verifyToken, authorize } = require('../../middleware/auth');

// Semua endpoint AI wajib login
router.use(verifyToken);

router.post(
  '/extract-registration',
  authorize('admin', 'parent'),
  validate(extractRegistrationSchema),
  extractRegistration
);

// Hanya admin yang boleh membuat pesan pelengkap
router.post(
  '/suggest-followup',
  authorize('admin'),
  validate(suggestFollowupSchema),
  suggestFollowup
);

module.exports = router;