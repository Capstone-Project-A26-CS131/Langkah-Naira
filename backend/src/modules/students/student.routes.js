const express = require('express');
const router = express.Router();

const studentController = require('./student.controller');
const {
  registerStudentSchema,
  updateStudentSchema,
  verifyStudentSchema,
  studentIdParamSchema,
  getAllStudentsQuerySchema,
} = require('./student.schema');

const validate = require('../../middleware/validate');
const { verifyToken, authorize } = require('../../middleware/auth');
const { uploadPhoto } = require('../../middleware/upload');

router.use(verifyToken);

router.post(
  '/register',
  authorize('parent'),
  validate(registerStudentSchema),
  studentController.registerStudent
);

router.get(
  '/my-students',
  authorize('parent'),
  studentController.getMyStudents
);

router.post(
  '/:id/photo',
  authorize('parent', 'admin'),
  validate(studentIdParamSchema, 'params'),
  uploadPhoto.single('photo'),
  studentController.uploadStudentPhoto
);

router.get(
  '/unlinked',
  authorize('admin'),
  studentController.getUnlinkedStudents
);

router.get(
  '/',
  authorize('admin', 'therapist'),
  validate(getAllStudentsQuerySchema, 'query'),
  studentController.getAllStudents
);

router.patch(
  '/:id/verify',
  authorize('admin'),
  validate(studentIdParamSchema, 'params'),
  validate(verifyStudentSchema),
  studentController.verifyStudent
);

router.get(
  '/:id',
  authorize('admin', 'therapist', 'parent'),
  validate(studentIdParamSchema, 'params'),
  studentController.getStudentById
);

router.put(
  '/:id',
  authorize('admin', 'parent'),
  validate(studentIdParamSchema, 'params'),
  validate(updateStudentSchema),
  studentController.updateStudent
);

router.delete(
  '/:id',
  authorize('admin', 'parent'),
  validate(studentIdParamSchema, 'params'),
  studentController.deleteStudent
);

module.exports = router;
