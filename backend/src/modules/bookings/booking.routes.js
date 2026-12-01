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

router.get('/', getAllBookings);
router.post('/', validate(createBookingSchema), createBooking);
router.patch('/:id/status', validate(updateBookingStatusSchema), updateBookingStatus);

module.exports = router;