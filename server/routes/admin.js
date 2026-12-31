const express = require('express');
const User = require('../models/User');
const Booking = require('../models/Booking');
const Feedback = require('../models/Feedback');
const LedgerEntry = require('../models/LedgerEntry');
const { authenticate, authorize } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const { aggregateLedgerTotals } = require('../utils/ledger');

const router = express.Router();

router.use(authenticate, authorize('admin'));

// GET /api/admin/overview — consolidated oversight for AdminDashboard
router.get(
  '/overview',
  asyncHandler(async (_req, res) => {
    const [users, bookings, feedbackItems, ledgerEntries] = await Promise.all([
      User.find().sort({ createdAt: -1 }),
      Booking.find()
        .populate('customer', 'name email phone')
        .populate('worker', 'name email upiId isAvailable ratingAverage')
        .sort({ createdAt: -1 }),
      Feedback.find().sort({ createdAt: -1 }),
      LedgerEntry.find().sort({ settledAt: -1 }),
    ]);

    const workerStatsMap = new Map();
    for (const b of bookings) {
      if (!b.worker) continue;
      const key = b.worker._id.toString();
      const prev = workerStatsMap.get(key) || { totalJobs: 0, completedJobs: 0, netEarned: 0 };
      prev.totalJobs += 1;
      if (b.status === 'completed') {
        prev.completedJobs += 1;
        prev.netEarned += Number(b.split?.workerPayout || 0);
      }
      workerStatsMap.set(key, prev);
    }

    const enrichedUsers = users.map((u) => {
      const json = u.toJSON();
      const stats = workerStatsMap.get(u._id.toString()) || {
        totalJobs: 0,
        completedJobs: 0,
        netEarned: 0,
      };
      return {
        ...json,
        stats: {
          ...stats,
          netEarned: Number(stats.netEarned.toFixed(2)),
        },
      };
    });

    const ledgerSummary = aggregateLedgerTotals(ledgerEntries);

    // Category volume breakdown
    const categoryTotals = {};
    for (const entry of ledgerEntries) {
      const cat = entry.category || 'General';
      if (!categoryTotals[cat]) {
        categoryTotals[cat] = {
          category: cat,
          grossVolume: 0,
          workerPayout: 0,
          welfareFund: 0,
          cooperativeOps: 0,
          count: 0,
        };
      }
      categoryTotals[cat].grossVolume += Number(entry.grossAmount || 0);
      categoryTotals[cat].workerPayout += Number(entry.workerPayout || 0);
      categoryTotals[cat].welfareFund += Number(entry.welfareFund || 0);
      categoryTotals[cat].cooperativeOps += Number(entry.cooperativeOps || 0);
      categoryTotals[cat].count += 1;
    }

    return res.json({
      counts: {
        totalUsers: users.length,
        customers: users.filter((u) => u.role === 'customer').length,
        workers: users.filter((u) => u.role === 'worker').length,
        onlineWorkers: users.filter((u) => u.role === 'worker' && u.isAvailable).length,
        totalBookings: bookings.length,
        completedBookings: bookings.filter((b) => b.status === 'completed').length,
        pendingBookings: bookings.filter((b) => b.status === 'pending').length,
        openFeedback: feedbackItems.filter((f) => f.status !== 'resolved').length,
      },
      ledger: {
        summary: ledgerSummary,
        byCategory: Object.values(categoryTotals).sort((a, b) => b.grossVolume - a.grossVolume),
        entries: ledgerEntries.slice(0, 50),
      },
      users: enrichedUsers,
      bookings,
      feedback: feedbackItems,
    });
  })
);

// PATCH /api/admin/users/:id/verify — toggle worker verification
router.patch(
  '/users/:id/verify',
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }
    const nextValue =
      typeof req.body?.isVerified === 'boolean' ? req.body.isVerified : !user.isVerified;
    user.isVerified = nextValue;
    await user.save();
    return res.json({
      user: user.toJSON(),
      message: `${user.name} marked as ${nextValue ? 'verified' : 'unverified'}.`,
    });
  })
);

// PATCH /api/admin/feedback/:id — update feedback/complaint status
router.patch(
  '/feedback/:id',
  asyncHandler(async (req, res) => {
    const { status, adminNote } = req.body || {};
    const validStatuses = ['open', 'in_review', 'resolved'];
    if (status && !validStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid status value.' });
    }

    const update = {};
    if (status) {
      update.status = status;
      update.resolvedAt = status === 'resolved' ? new Date() : null;
    }
    if (typeof adminNote === 'string') {
      update.adminNote = adminNote.trim();
    }

    const item = await Feedback.findByIdAndUpdate(
      req.params.id,
      { $set: update },
      { new: true, runValidators: true }
    );
    if (!item) {
      return res.status(404).json({ message: 'Feedback entry not found.' });
    }

    return res.json({ feedback: item, message: 'Feedback status updated.' });
  })
);

module.exports = router;
