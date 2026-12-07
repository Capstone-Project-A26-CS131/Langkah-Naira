const express = require('express');
const router = express.Router();
const { getOverview } = require('./analytics.controller');
const { analyticsOverviewQuerySchema } = require('./analytics.schema');
const validate = require('../../middleware/validate');
const { verifyToken, authorize } = require('../../middleware/auth');

router.use(verifyToken);

router.get(
  '/overview',
  authorize('admin'),
  validate(analyticsOverviewQuerySchema, 'query'),
  getOverview
);

module.exports = router;
