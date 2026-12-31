const express = require('express');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const Feedback = require('../models/Feedback');
const User = require('../models/User');
const { authenticate, authorize, getJwtSecret } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');

const router = express.Router();

// Optional auth helper so authenticated customers attach their user ID, while still tolerating graceful submission
async function attachUserIfPresent(req) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) return null;
    const payload = jwt.verify(authHeader.slice(7).trim(), getJwtSecret());
    return await User.findById(payload.sub);
  } catch {
    return null;
  }
}

// POST /api/feedback — submit customer/worker feedback or complaint
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const user = await attachUserIfPresent(req);
    const {
      type = 'feedback',
      subject,
      message,
      rating = null,
      bookingId = null,
      bookingCode = '',
      submitterName,
      submitterEmail,
    } = req.body || {};

    if (!subject || !String(subject).trim()) {
      return res.status(400).json({ message: 'Please enter a subject for your feedback or complaint.' });
    }
    if (!message || String(message).trim().length < 5) {
      return res.status(400).json({ message: 'Please provide at least a short message (5+ characters).' });
    }

    const safeType = ['feedback', 'complaint', 'suggestion'].includes(type) ? type : 'feedback';
    const parsedRating =
      rating !== null && rating !== '' && Number.isFinite(Number(rating))
        ? Math.min(5, Math.max(1, Math.round(Number(rating))))
        : null;

    const feedback = new Feedback({
      submittedBy: user ? user._id : null,
      submitterName: user ? user.name : String(submitterName || 'Guest Member').trim(),
      submitterEmail: user ? user.email : String(submitterEmail || '').trim().toLowerCase(),
      role: user ? user.role : 'guest',
      type: safeType,
      subject: String(subject).trim(),
      message: String(message).trim(),
      rating: parsedRating,
      booking: bookingId && mongoose.isValidObjectId(bookingId) ? bookingId : null,
      bookingCode: String(bookingCode || '').trim(),
      status: 'open',
    });

    await feedback.save();
    return res.status(201).json({
      feedback,
      message: `Thank you! Your ${safeType} has been logged with Gig Services.`,
    });
  })
);

// GET /api/feedback/mine — logged-in user's submitted items
router.get(
  '/mine',
  authenticate,
  asyncHandler(async (req, res) => {
    const items = await Feedback.find({ submittedBy: req.user._id }).sort({ createdAt: -1 });
    return res.json({ feedback: items });
  })
);

// GET /api/feedback — admin list
router.get(
  '/',
  authenticate,
  authorize('admin'),
  asyncHandler(async (_req, res) => {
    const items = await Feedback.find().sort({ createdAt: -1 });
    return res.json({ feedback: items });
  })
);

module.exports = router;
