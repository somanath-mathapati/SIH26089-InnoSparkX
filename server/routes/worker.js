const express = require('express');
const Booking = require('../models/Booking');
const LedgerEntry = require('../models/LedgerEntry');
const User = require('../models/User');
const { authenticate, authorize } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const { calculateCooperativeSplit } = require('../utils/split');
const { syncLedgerEntryForBooking, aggregateLedgerTotals } = require('../utils/ledger');

const router = express.Router();

const populateBooking = (query) =>
  query
    .populate('customer', 'name email phone address')
    .populate('worker', 'name email phone skills isAvailable ratingAverage ratingCount upiId');

// All worker routes require authenticated worker (or admin for inspection where needed)
router.use(authenticate, authorize('worker', 'admin'));

// GET /api/worker/dashboard — summary metrics for WorkerDashboard
router.get(
  '/dashboard',
  asyncHandler(async (req, res) => {
    const workerId = req.user._id;
    const workerSkills = Array.isArray(req.user.skills) ? req.user.skills : [];

    const [assignedBookings, openQueueBookings, ledgerEntries] = await Promise.all([
      populateBooking(Booking.find({ worker: workerId }).sort({ createdAt: -1 })),
      populateBooking(
        Booking.find({
          worker: null,
          status: 'pending',
          declinedBy: { $ne: workerId },
        }).sort({ createdAt: -1 })
      ),
      LedgerEntry.find({ worker: workerId }).sort({ settledAt: -1 }),
    ]);

    const completedCount = assignedBookings.filter((b) => b.status === 'completed').length;
    const activeCount = assignedBookings.filter((b) =>
      ['accepted', 'in_progress'].includes(b.status)
    ).length;
    const pendingAssignedCount = assignedBookings.filter((b) => b.status === 'pending').length;

    const totalAssignedActiveOrDone = assignedBookings.filter((b) =>
      ['pending', 'accepted', 'in_progress', 'completed'].includes(b.status)
    ).length;

    const completionProgressPct =
      totalAssignedActiveOrDone > 0
        ? Math.min(100, Math.round((completedCount / totalAssignedActiveOrDone) * 100))
        : 0;

    // Prioritize matching-skill open requests first, still showing all open cooperative jobs
    const sortedOpenQueue = [...openQueueBookings].sort((a, b) => {
      const aMatch = workerSkills.includes(a.category) ? 1 : 0;
      const bMatch = workerSkills.includes(b.category) ? 1 : 0;
      return bMatch - aMatch;
    });

    const ledgerSummary = aggregateLedgerTotals(ledgerEntries);
    const ratedReviews = assignedBookings
      .filter((b) => b.rating && b.rating.score >= 1)
      .map((b) => ({
        bookingCode: b.bookingCode,
        serviceName: b.serviceName,
        customerName: b.customer?.name || 'Customer',
        score: b.rating.score,
        review: b.rating.review || '',
        createdAt: b.rating.createdAt || b.updatedAt,
      }));

    return res.json({
      worker: req.user.toJSON(),
      metrics: {
        isAvailable: Boolean(req.user.isAvailable),
        ratingAverage: Number(req.user.ratingAverage || 0),
        ratingCount: Number(req.user.ratingCount || 0),
        completedJobs: completedCount,
        activeJobs: activeCount,
        pendingAssigned: pendingAssignedCount,
        openQueueCount: sortedOpenQueue.length,
        completionProgressPct,
        monthlyGoalJobs: Number(req.user.monthlyGoalJobs || 8),
        grossEarnings: ledgerSummary.grossVolume,
        netEarnings: ledgerSummary.workerPayout, // Strictly 90%
        welfareContribution: ledgerSummary.welfareFund, // 6%
        coopOpsContribution: ledgerSummary.cooperativeOps, // 4%
      },
      ledger: {
        summary: ledgerSummary,
        entries: ledgerEntries,
      },
      requestsQueue: [
        ...assignedBookings.filter((b) => b.status === 'pending'),
        ...sortedOpenQueue,
      ],
      activeJobs: assignedBookings.filter((b) => ['accepted', 'in_progress'].includes(b.status)),
      completedJobs: assignedBookings.filter((b) => b.status === 'completed'),
      recentReviews: ratedReviews.slice(0, 6),
    });
  })
);

// GET /api/worker/requests — fault-tolerant dedicated endpoint for queue
router.get(
  '/requests',
  asyncHandler(async (req, res) => {
    const workerId = req.user._id;
    const bookings = await populateBooking(
      Booking.find({
        $or: [
          { worker: workerId },
          { worker: null, status: 'pending', declinedBy: { $ne: workerId } },
        ],
      }).sort({ createdAt: -1 })
    );
    return res.json({ bookings });
  })
);

// GET /api/worker/earnings — fault-tolerant dedicated endpoint for 90% ledger earnings
router.get(
  '/earnings',
  asyncHandler(async (req, res) => {
    const entries = await LedgerEntry.find({ worker: req.user._id }).sort({ settledAt: -1 });
    return res.json({
      summary: aggregateLedgerTotals(entries),
      entries,
    });
  })
);

// PATCH /api/worker/availability — toggle online/offline
router.patch(
  '/availability',
  asyncHandler(async (req, res) => {
    const desired =
      typeof req.body?.isAvailable === 'boolean'
        ? req.body.isAvailable
        : !req.user.isAvailable;

    const updated = await User.findByIdAndUpdate(
      req.user._id,
      { $set: { isAvailable: desired } },
      { new: true }
    );

    return res.json({
      isAvailable: updated.isAvailable,
      user: updated.toJSON(),
      message: updated.isAvailable
        ? 'You are now Online and visible for new work requests.'
        : 'You are now Offline. Existing accepted jobs remain active.',
    });
  })
);

// PATCH /api/worker/bookings/:id/status — accept, decline, start, complete
router.patch(
  '/bookings/:id/status',
  asyncHandler(async (req, res) => {
    const { action } = req.body || {};
    const validActions = ['accept', 'decline', 'start', 'complete'];
    if (!validActions.includes(action)) {
      return res.status(400).json({
        message: `Invalid action. Allowed: ${validActions.join(', ')}.`,
      });
    }

    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ message: 'Work request not found.' });
    }

    const workerIdStr = req.user._id.toString();
    const assignedToOther =
      booking.worker && booking.worker.toString() !== workerIdStr && req.user.role !== 'admin';
    if (assignedToOther) {
      return res.status(403).json({ message: 'This job is assigned to another worker.' });
    }

    let message = 'Booking updated.';

    if (action === 'accept') {
      if (booking.status !== 'pending') {
        return res.status(400).json({ message: `Cannot accept a booking that is ${booking.status}.` });
      }
      booking.worker = req.user._id;
      booking.status = 'accepted';
      booking.statusHistory.push({
        status: 'accepted',
        at: new Date(),
        note: `Accepted by ${req.user.name}`,
        by: req.user._id,
      });
      message = `Job ${booking.bookingCode} accepted!`;
    } else if (action === 'decline') {
      if (booking.status !== 'pending') {
        return res.status(400).json({ message: 'Only pending requests can be declined.' });
      }
      if (!booking.declinedBy.some((id) => id.toString() === workerIdStr)) {
        booking.declinedBy.push(req.user._id);
      }
      if (booking.worker && booking.worker.toString() === workerIdStr) {
        // Release back to cooperative queue so another available worker can take it
        booking.worker = null;
        booking.status = 'pending';
      }
      booking.statusHistory.push({
        status: 'declined',
        at: new Date(),
        note: `Declined by ${req.user.name} — returned to cooperative queue`,
        by: req.user._id,
      });
      message = `Request ${booking.bookingCode} declined and removed from your queue.`;
    } else if (action === 'start') {
      if (booking.status !== 'accepted') {
        return res.status(400).json({ message: 'Accept the request before starting work.' });
      }
      booking.status = 'in_progress';
      booking.statusHistory.push({
        status: 'in_progress',
        at: new Date(),
        note: `Work started by ${req.user.name}`,
        by: req.user._id,
      });
      message = `Job ${booking.bookingCode} is now in progress.`;
    } else if (action === 'complete') {
      if (!['accepted', 'in_progress'].includes(booking.status)) {
        return res.status(400).json({ message: 'Only accepted or in-progress jobs can be completed.' });
      }
      booking.status = 'completed';
      booking.split = calculateCooperativeSplit(booking.amount);
      booking.statusHistory.push({
        status: 'completed',
        at: new Date(),
        note: `Completed by ${req.user.name}. 90% payout (₹${booking.split.workerPayout}) logged.`,
        by: req.user._id,
      });
      message = `Job ${booking.bookingCode} completed! Your 90% net payout is ₹${booking.split.workerPayout}.`;
    }

    await booking.save();
    const ledgerEntry = await syncLedgerEntryForBooking(booking);
    const hydrated = await populateBooking(Booking.findById(booking._id));

    return res.json({ booking: hydrated, ledgerEntry, message });
  })
);

module.exports = router;
