const express = require('express');
const Service = require('../models/Service');
const User = require('../models/User');
const { asyncHandler } = require('../middleware/errorHandler');
const { calculateCooperativeSplit } = require('../utils/split');

const router = express.Router();

// GET /api/services
router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const services = await Service.find({ isActive: true }).sort({ category: 1, basePrice: 1 });
    const enriched = services.map((service) => ({
      ...service.toJSON(),
      splitPreview: calculateCooperativeSplit(service.basePrice),
    }));
    return res.json({ services: enriched });
  })
);

// GET /api/services/workers — public/customer-friendly list of available workers
router.get(
  '/workers',
  asyncHandler(async (req, res) => {
    const filter = { role: 'worker' };
    if (req.query.availableOnly === 'true') {
      filter.isAvailable = true;
    }
    const workers = await User.find(filter)
      .select('name skills isAvailable isVerified ratingAverage ratingCount address')
      .sort({ isAvailable: -1, ratingAverage: -1 });
    return res.json({ workers });
  })
);

module.exports = router;
