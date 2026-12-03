const express = require('express');
const router = express.Router();
const {
  createBooking,
  getAllBookings,
  updateBookingStatus,
} = require('./booking.controller');
const {
  createBookingSchema,
  updateBookingStatusSchema,
} = require('./booking.schema');
const validate = require('../../middleware/validate');
const { verifyToken, authorize } = require('../../middleware/auth');

// Semua endpoint pemesanan jadwal wajib login
router.use(verifyToken);

router.get('/', authorize('admin', 'therapist', 'parent'), getAllBookings);
router.post('/', authorize('admin', 'parent'), validate(createBookingSchema), createBooking);
router.patch(
  '/:id/status',
  authorize('admin', 'therapist', 'parent'),
  validate(updateBookingStatusSchema),
  updateBookingStatus
);

module.exports = router;
