const express = require('express');
const router = express.Router();

const therapistController = require('./therapist.controller');
const {
  createTherapistSchema,
  updateTherapistSchema,
  createSlotSchema,
  updateSlotSchema,
  ensureWeekSlotsSchema,
} = require('./therapist.schema');

const validate = require('../../middleware/validate');
const { verifyToken, authorize } = require('../../middleware/auth');

// Semua endpoint di modul ini wajib login (JWT Token)
router.use(verifyToken);

// ==========================================
// RUTE PENGATURAN SLOT & KUOTA HARIAN
// ==========================================
router.get(
  '/slots',
  authorize('admin', 'therapist', 'parent'),
  therapistController.getTherapistSlots
);

router.post(
  '/slots',
  authorize('admin'),
  validate(createSlotSchema),
  therapistController.createTherapistSlot
);

router.patch(
  '/slots/:slotId',
  authorize('admin'),
  validate(updateSlotSchema),
  therapistController.updateTherapistSlot
);

router.delete(
  '/slots/:slotId',
  authorize('admin'),
  therapistController.deleteTherapistSlot
);

router.post(
  '/:id/ensure-week-slots',
  authorize('admin', 'parent'),
  validate(ensureWeekSlotsSchema),
  therapistController.ensureWeekSlots
);

// ==========================================
// RUTE MASTER DATA TERAPIS & KAPASITAS
// ==========================================
router.get(
  '/',
  authorize('admin', 'therapist', 'parent'),
  therapistController.getAllTherapists
);

router.post(
  '/',
  authorize('admin'),
  validate(createTherapistSchema),
  therapistController.createTherapist
);

router.put(
  '/:id',
  authorize('admin'),
  validate(updateTherapistSchema),
  therapistController.updateTherapist
);

router.delete(
  '/:id',
  authorize('admin'),
  therapistController.deleteTherapist
);

module.exports = router;
