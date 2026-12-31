const express = require('express');
const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Service = require('../models/Service');
const User = require('../models/User');
const { authenticate, authorize } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const { calculateCooperativeSplit } = require('../utils/split');
const { syncLedgerEntryForBooking, recalculateWorkerRating } = require('../utils/ledger');

const router = express.Router();

const populateBooking = (query) =>
  query
    .populate('customer', 'name email phone address')
    .populate('worker', 'name email phone skills isAvailable isVerified ratingAverage ratingCount upiId')
    .populate('service', 'name category basePrice durationMinutes unit icon');

// GET /api/bookings/mine — customer's bookings
router.get(
  '/mine',
  authenticate,
  authorize('customer', 'admin'),
  asyncHandler(async (req, res) => {
    const bookings = await populateBooking(
      Booking.find({ customer: req.user._id }).sort({ createdAt: -1 })
    );
    return res.json({ bookings });
  })
);

// POST /api/bookings — customer creates a booking
router.post(
  '/',
  authenticate,
  authorize('customer'),
  asyncHandler(async (req, res) => {
    const {
      serviceId,
      serviceName,
      category,
      workerId,
      address,
      scheduledFor,
      notes = '',
      amount,
    } = req.body || {};

    let resolvedService = null;
    if (serviceId && mongoose.isValidObjectId(serviceId)) {
      resolvedService = await Service.findById(serviceId);
    }

    const finalServiceName = resolvedService ? resolvedService.name : String(serviceName || '').trim();
    const finalCategory = resolvedService ? resolvedService.category : String(category || '').trim();
    const finalAmount = resolvedService ? Number(resolvedService.basePrice) : Number(amount);

    if (!finalServiceName || !finalCategory) {
      return res.status(400).json({ message: 'Please choose a valid service.' });
    }
    if (!Number.isFinite(finalAmount) || finalAmount <= 0) {
      return res.status(400).json({ message: 'Booking amount must be greater than zero.' });
    }
    const cleanAddress = String(address || req.user.address || '').trim();
    if (!cleanAddress) {
      return res.status(400).json({ message: 'Please provide the service address.' });
    }
    const scheduledDate = scheduledFor ? new Date(scheduledFor) : new Date(Date.now() + 24 * 60 * 60 * 1000);
    if (Number.isNaN(scheduledDate.getTime())) {
      return res.status(400).json({ message: 'Please choose a valid date and time.' });
    }

    let assignedWorker = null;
    if (workerId && mongoose.isValidObjectId(workerId)) {
      assignedWorker = await User.findOne({ _id: workerId, role: 'worker' });
    }

    const booking = new Booking({
      customer: req.user._id,
      worker: assignedWorker ? assignedWorker._id : null,
      service: resolvedService ? resolvedService._id : null,
      serviceName: finalServiceName,
      category: finalCategory,
      address: cleanAddress,
      scheduledFor: scheduledDate,
      notes: String(notes || '').trim(),
      status: 'pending',
      amount: finalAmount,
      split: calculateCooperativeSplit(finalAmount),
      statusHistory: [
        {
          status: 'pending',
          at: new Date(),
          note: assignedWorker
            ? `Requested with ${assignedWorker.name}`
            : 'Posted to Gig Services worker queue',
          by: req.user._id,
        },
      ],
    });

    await booking.save();
    const hydrated = await populateBooking(Booking.findById(booking._id));
    return res.status(201).json({
      booking: hydrated,
      message: 'Service booking created successfully.',
    });
  })
);

// POST /api/bookings/:id/pay — confirm payment via bundled static QR modal
router.post(
  '/:id/pay',
  authenticate,
  authorize('customer', 'admin'),
  asyncHandler(async (req, res) => {
    const { paymentMethod = 'upi_qr', paymentReference = '' } = req.body || {};
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found.' });
    }

    if (req.user.role === 'customer' && booking.customer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'You can only pay for your own bookings.' });
    }
    if (booking.status === 'cancelled' || booking.status === 'declined') {
      return res.status(400).json({ message: 'Cannot pay for a cancelled or declined booking.' });
    }

    if (booking.paymentStatus !== 'paid') {
      booking.paymentStatus = 'paid';
      booking.paymentMethod = ['upi_qr', 'cash'].includes(paymentMethod) ? paymentMethod : 'upi_qr';
      booking.paymentReference =
        String(paymentReference || '').trim() ||
        `GSUPI${Date.now().toString().slice(-8)}`;
      booking.paidAt = new Date();
      booking.split = calculateCooperativeSplit(booking.amount);
      booking.statusHistory.push({
        status: booking.status,
        at: new Date(),
        note: `Payment confirmed (${booking.paymentReference}) — 90/6/4 ledger settled`,
        by: req.user._id,
      });
      await booking.save();
    }

    const ledgerEntry = await syncLedgerEntryForBooking(booking);
    const hydrated = await populateBooking(Booking.findById(booking._id));

    return res.json({
      booking: hydrated,
      ledgerEntry,
      split: booking.split,
      message: 'Payment recorded. Cooperative 90/6/4 split settled in the ledger.',
    });
  })
);

// POST /api/bookings/:id/rate — customer rates completed booking
router.post(
  '/:id/rate',
  authenticate,
  authorize('customer'),
  asyncHandler(async (req, res) => {
    const { score, review = '' } = req.body || {};
    const numericScore = Number(score);
    if (!Number.isFinite(numericScore) || numericScore < 1 || numericScore > 5) {
      return res.status(400).json({ message: 'Rating score must be between 1 and 5.' });
    }

    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found.' });
    }
    if (booking.customer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'You can only rate your own bookings.' });
    }
    if (booking.status !== 'completed') {
      return res.status(400).json({ message: 'Ratings are available once the job is completed.' });
    }

    booking.rating = {
      score: Math.round(numericScore),
      review: String(review || '').trim(),
      createdAt: new Date(),
    };
    await booking.save();

    if (booking.worker) {
      await recalculateWorkerRating(booking.worker);
    }

    const hydrated = await populateBooking(Booking.findById(booking._id));
    return res.json({
      booking: hydrated,
      message: 'Thank you for rating your service!',
    });
  })
);

// PATCH /api/bookings/:id/cancel — customer cancels pending booking
router.patch(
  '/:id/cancel',
  authenticate,
  authorize('customer', 'admin'),
  asyncHandler(async (req, res) => {
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found.' });
    }
    if (req.user.role === 'customer' && booking.customer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'You can only cancel your own bookings.' });
    }
    if (['completed', 'cancelled'].includes(booking.status)) {
      return res.status(400).json({ message: `Booking is already ${booking.status}.` });
    }

    booking.status = 'cancelled';
    booking.statusHistory.push({
      status: 'cancelled',
      at: new Date(),
      note: 'Cancelled by customer',
      by: req.user._id,
    });
    await booking.save();

    const hydrated = await populateBooking(Booking.findById(booking._id));
    return res.json({ booking: hydrated, message: 'Booking cancelled.' });
  })
);

module.exports = router;
