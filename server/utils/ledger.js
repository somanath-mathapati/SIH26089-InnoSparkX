const User = require('../models/User');
const Booking = require('../models/Booking');
const LedgerEntry = require('../models/LedgerEntry');
const { calculateCooperativeSplit } = require('./split');

/**
 * Ensures a LedgerEntry exists and matches the exact 90/6/4 split
 * for any completed or paid booking.
 */
async function syncLedgerEntryForBooking(booking) {
  if (!booking) return null;
  if (booking.status !== 'completed' && booking.paymentStatus !== 'paid') {
    return null;
  }

  const split = calculateCooperativeSplit(booking.amount);
  const paymentStatus = booking.paymentStatus === 'paid' ? 'paid' : 'pending_settlement';

  const entry = await LedgerEntry.findOneAndUpdate(
    { booking: booking._id },
    {
      $set: {
        bookingCode: booking.bookingCode,
        customer: booking.customer,
        worker: booking.worker || null,
        serviceName: booking.serviceName,
        category: booking.category,
        grossAmount: booking.amount,
        workerPayout: split.workerPayout,
        welfareFund: split.welfareFund,
        cooperativeOps: split.cooperativeOps,
        paymentStatus,
        paymentReference: booking.paymentReference || '',
        settledAt: booking.paidAt || booking.updatedAt || new Date(),
      },
    },
    { upsert: true, new: true, runValidators: true }
  );

  return entry;
}

/**
 * Recomputes a worker's average rating and review count from completed bookings.
 */
async function recalculateWorkerRating(workerId) {
  if (!workerId) return null;
  const ratedBookings = await Booking.find({
    worker: workerId,
    'rating.score': { $gte: 1, $lte: 5 },
  }).select('rating.score');

  const count = ratedBookings.length;
  const sum = ratedBookings.reduce((acc, b) => acc + Number(b.rating?.score || 0), 0);
  const average = count > 0 ? Number((sum / count).toFixed(2)) : 0;

  return User.findByIdAndUpdate(
    workerId,
    { ratingAverage: average, ratingCount: count },
    { new: true }
  );
}

/**
 * Aggregates ledger totals safely.
 */
function aggregateLedgerTotals(entries = []) {
  const totals = entries.reduce(
    (acc, item) => {
      acc.grossVolume += Number(item.grossAmount || 0);
      acc.workerPayout += Number(item.workerPayout || 0);
      acc.welfareFund += Number(item.welfareFund || 0);
      acc.cooperativeOps += Number(item.cooperativeOps || 0);
      if (item.paymentStatus === 'paid') {
        acc.paidVolume += Number(item.grossAmount || 0);
        acc.paidCount += 1;
      } else {
        acc.pendingVolume += Number(item.grossAmount || 0);
        acc.pendingCount += 1;
      }
      return acc;
    },
    {
      grossVolume: 0,
      workerPayout: 0,
      welfareFund: 0,
      cooperativeOps: 0,
      paidVolume: 0,
      pendingVolume: 0,
      paidCount: 0,
      pendingCount: 0,
      entryCount: entries.length,
    }
  );

  return {
    grossVolume: Number(totals.grossVolume.toFixed(2)),
    workerPayout: Number(totals.workerPayout.toFixed(2)),
    welfareFund: Number(totals.welfareFund.toFixed(2)),
    cooperativeOps: Number(totals.cooperativeOps.toFixed(2)),
    paidVolume: Number(totals.paidVolume.toFixed(2)),
    pendingVolume: Number(totals.pendingVolume.toFixed(2)),
    paidCount: totals.paidCount,
    pendingCount: totals.pendingCount,
    entryCount: totals.entryCount,
    splitRatios: { workerPct: 90, welfarePct: 6, opsPct: 4 },
  };
}

module.exports = {
  syncLedgerEntryForBooking,
  recalculateWorkerRating,
  aggregateLedgerTotals,
};
