const express = require('express');
const LedgerEntry = require('../models/LedgerEntry');
const { authenticate } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const { aggregateLedgerTotals } = require('../utils/ledger');
const { WORKER_PCT, WELFARE_PCT, OPS_PCT, calculateCooperativeSplit } = require('../utils/split');

const router = express.Router();

// GET /api/ledger/policy — public transparent 90/6/4 policy summary
router.get('/policy', (_req, res) => {
  res.json({
    platform: 'Gig Services',
    model: {
      workerPct: WORKER_PCT,
      welfarePct: WELFARE_PCT,
      opsPct: OPS_PCT,
    },
    sample1000: calculateCooperativeSplit(1000),
  });
});

// GET /api/ledger/summary — authenticated summary scoped by role
router.get(
  '/summary',
  authenticate,
  asyncHandler(async (req, res) => {
    const filter =
      req.user.role === 'worker'
        ? { worker: req.user._id }
        : req.user.role === 'customer'
          ? { customer: req.user._id }
          : {};
    const entries = await LedgerEntry.find(filter).sort({ settledAt: -1 });
    return res.json({
      summary: aggregateLedgerTotals(entries),
      entries: entries.slice(0, 50),
    });
  })
);

module.exports = router;
