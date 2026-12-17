const express = require('express');
const router = express.Router();
const {
  createBooking,
  getAllBookings,
  updateBookingStatus,
  switchBookingStudent,
  updateBookingDetail,
} = require('./booking.controller');
const {
  createBookingSchema,
  updateBookingStatusSchema,
  switchBookingSchema,
  updateBookingDetailSchema,
} = require('./booking.schema');
const validate = require('../../middleware/validate');
const { verifyToken, authorize } = require('../../middleware/auth');

router.use(verifyToken);

router.get('/', authorize('admin', 'therapist', 'parent'), getAllBookings);
router.post('/', authorize('admin', 'parent'), validate(createBookingSchema), createBooking);
router.patch(
  '/:id/status',
  authorize('admin', 'therapist', 'parent'),
  validate(updateBookingStatusSchema),
  updateBookingStatus
);
router.post(
  '/:id/switch',
  authorize('admin', 'therapist'),
  validate(switchBookingSchema),
  switchBookingStudent
);
router.patch(
  '/:id/detail',
  authorize('admin'),
  validate(updateBookingDetailSchema),
  updateBookingDetail
);

module.exports = router;