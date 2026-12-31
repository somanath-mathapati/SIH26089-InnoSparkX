const express = require('express');
const User = require('../models/User');
const { authenticate, signToken } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const { normalizeEmail, isValidUpiId } = require('../utils/split');

const router = express.Router();

// POST /api/auth/register
router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const {
      name,
      email,
      password,
      role = 'customer',
      phone = '',
      address = '',
      skills = [],
      upiId = '',
    } = req.body || {};

    const cleanEmail = normalizeEmail(email);
    if (!name || !String(name).trim()) {
      return res.status(400).json({ message: 'Full name is required.' });
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ message: 'Please provide a valid email address.' });
    }
    if (!password || String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters long.' });
    }

    const allowedRegistrationRoles = ['customer', 'worker'];
    const safeRole = allowedRegistrationRoles.includes(role) ? role : 'customer';

    const cleanUpi = typeof upiId === 'string' ? upiId.trim() : '';
    if (safeRole === 'worker' && cleanUpi && !isValidUpiId(cleanUpi)) {
      return res.status(400).json({
        message: 'Optional UPI ID is invalid. Use format like name@okhdfcbank or leave it blank.',
      });
    }

    const existing = await User.findOne({ email: cleanEmail });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const parsedSkills = Array.isArray(skills)
      ? skills.map((s) => String(s).trim()).filter(Boolean)
      : typeof skills === 'string'
        ? skills.split(',').map((s) => s.trim()).filter(Boolean)
        : [];

    const user = new User({
      name: String(name).trim(),
      email: cleanEmail,
      password: String(password),
      role: safeRole,
      phone: String(phone || '').trim(),
      address: String(address || '').trim(),
      skills: safeRole === 'worker' ? parsedSkills : [],
      upiId: safeRole === 'worker' ? cleanUpi : '',
      isAvailable: safeRole === 'worker',
      isVerified: safeRole === 'customer',
    });

    await user.save();
    const token = signToken(user);

    return res.status(201).json({
      token,
      user: user.toJSON(),
      message: `Welcome to Gig Services, ${user.name}!`,
    });
  })
);

// POST /api/auth/login
router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { email, password } = req.body || {};
    const cleanEmail = normalizeEmail(email);

    if (!cleanEmail || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: cleanEmail }).select('+password');
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const isMatch = await user.comparePassword(String(password));
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = signToken(user);
    return res.json({
      token,
      user: user.toJSON(),
      message: `Signed in as ${user.name}.`,
    });
  })
);

// GET /api/auth/me
router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    return res.json({ user: req.user.toJSON() });
  })
);

// PATCH /api/auth/profile
router.patch(
  '/profile',
  authenticate,
  asyncHandler(async (req, res) => {
    const updates = {};
    const { name, phone, address, upiId, skills } = req.body || {};

    if (typeof name === 'string' && name.trim().length >= 2) {
      updates.name = name.trim();
    }
    if (typeof phone === 'string') {
      updates.phone = phone.trim();
    }
    if (typeof address === 'string') {
      updates.address = address.trim();
    }
    if (req.user.role === 'worker') {
      if (upiId !== undefined) {
        const cleanUpi = typeof upiId === 'string' ? upiId.trim() : '';
        if (!isValidUpiId(cleanUpi)) {
          return res.status(400).json({
            message: 'Invalid UPI ID format. Use name@bank or leave blank.',
          });
        }
        updates.upiId = cleanUpi;
      }
      if (skills !== undefined) {
        updates.skills = Array.isArray(skills)
          ? skills.map((s) => String(s).trim()).filter(Boolean)
          : String(skills || '')
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean);
      }
    }

    const user = await User.findByIdAndUpdate(req.user._id, { $set: updates }, {
      new: true,
      runValidators: true,
    });

    return res.json({ user: user.toJSON(), message: 'Profile updated.' });
  })
);

module.exports = router;
