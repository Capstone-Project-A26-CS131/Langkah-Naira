const express = require('express');
const router = express.Router();

const authController = require('./auth.controller');
const {
  registerSchema,
  createUserByAdminSchema,
  userIdParamSchema,
  adminPasswordResetSchema,
  createStaffByAdminSchema,
  createParentByAdminSchema,
  loginSchema,
  updateMeSchema,
} = require('./auth.schema');
const validate = require('../../middleware/validate');
const { verifyToken, authorize } = require('../../middleware/auth');
const { loginLimiter, registerLimiter } = require('../../middleware/rateLimiter');

router.post('/register', registerLimiter, validate(registerSchema), authController.register);
router.post('/login', loginLimiter, validate(loginSchema), authController.login);
router.get('/me', verifyToken, authController.getMe);
router.put('/me', verifyToken, validate(updateMeSchema), authController.updateMe);
router.get('/users', verifyToken, authorize('admin'), authController.listAccountsByAdmin);
router.post('/users', verifyToken, authorize('admin'), validate(createUserByAdminSchema), authController.createUserByAdmin);
router.patch(
  '/users/:id/password',
  verifyToken,
  authorize('admin'),
  validate(userIdParamSchema, 'params'),
  validate(adminPasswordResetSchema),
  authController.resetAccountPasswordByAdmin,
);
router.post(
  '/staff',
  verifyToken,
  authorize('admin'),
  validate(createStaffByAdminSchema),
  authController.createStaffWithAccountByAdmin,
);
router.post(
  '/parents',
  verifyToken,
  authorize('admin'),
  validate(createParentByAdminSchema),
  authController.createParentByAdmin,
);

module.exports = router;
