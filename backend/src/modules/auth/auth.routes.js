const express = require('express');
const router = express.Router();

const authController = require('./auth.controller');
const { registerSchema, createUserByAdminSchema, loginSchema, updateMeSchema } = require('./auth.schema');
const validate = require('../../middleware/validate');
const { verifyToken, authorize } = require('../../middleware/auth');
const { loginLimiter, registerLimiter } = require('../../middleware/rateLimiter');

router.post('/register', registerLimiter, validate(registerSchema), authController.register);
router.post('/login', loginLimiter, validate(loginSchema), authController.login);
router.get('/me', verifyToken, authController.getMe);
router.put('/me', verifyToken, validate(updateMeSchema), authController.updateMe);
router.post('/users', verifyToken, authorize('admin'), validate(createUserByAdminSchema), authController.createUserByAdmin);

module.exports = router;
