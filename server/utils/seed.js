const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const User = require('../models/User');
const Service = require('../models/Service');
const Booking = require('../models/Booking');
const Feedback = require('../models/Feedback');
const { calculateCooperativeSplit, normalizeEmail } = require('./split');
const { syncLedgerEntryForBooking, recalculateWorkerRating } = require('./ledger');

const DEMO_ACCOUNTS = [
  {
    name: 'Priya Nair',
    email: 'admin@gigservices.coop',
    password: 'Password123!',
    role: 'admin',
    phone: '+91 98200 10001',
    address: 'Cooperative House, Sector 4, Bengaluru',
    isVerified: true,
    isAvailable: true,
  },
  {
    name: 'Ananya Deshmukh',
    email: 'customer@gigservices.coop',
    password: 'Password123!',
    role: 'customer',
    phone: '+91 98200 20001',
    address: '14B Indiranagar 12th Main, Bengaluru',
    isVerified: true,
  },
  {
    name: 'Vikram Menon',
    email: 'vikram@gigservices.coop',
    password: 'Password123!',
    role: 'customer',
    phone: '+91 98200 20002',
    address: '202 Koramangala 4th Block, Bengaluru',
    isVerified: true,
  },
  {
    name: 'Ravi Kulkarni',
    email: 'worker@gigservices.coop',
    password: 'Password123!',
    role: 'worker',
    phone: '+91 98200 30001',
    address: 'Jayanagar 3rd Block, Bengaluru',
    skills: ['Electrical', 'Appliance Repair'],
    upiId: 'ravi.elec@okhdfcbank',
    isAvailable: true,
    isVerified: true,
    monthlyGoalJobs: 8,
  },
  {
    name: 'Meera Iyer',
    email: 'meera.plumb@gigservices.coop',
    password: 'Password123!',
    role: 'worker',
    phone: '+91 98200 30002',
    address: 'HSR Layout Sector 2, Bengaluru',
    skills: ['Plumbing', 'Carpentry'],
    upiId: 'meera.plumb@oksbi',
    isAvailable: true,
    isVerified: true,
    monthlyGoalJobs: 8,
  },
  {
    name: 'Suresh Gowda',
    email: 'suresh.clean@gigservices.coop',
    password: 'Password123!',
    role: 'worker',
    phone: '+91 98200 30003',
    address: 'Malleshwaram 8th Cross, Bengaluru',
    skills: ['Home Cleaning', 'Community Support'],
    upiId: '', // Demonstrates optional UPI ID for workers
    isAvailable: true,
    isVerified: true,
    monthlyGoalJobs: 10,
  },
  {
    name: 'Kavita Sharma',
    email: 'kavita.care@gigservices.coop',
    password: 'Password123!',
    role: 'worker',
    phone: '+91 98200 30004',
    address: 'Whitefield Main Road, Bengaluru',
    skills: ['Elder Care', 'Community Support'],
    upiId: 'kavita.care@ybl',
    isAvailable: false,
    isVerified: true,
    monthlyGoalJobs: 6,
  },
];

const DEMO_SERVICES = [
  {
    slug: 'electrical-safety-inspection',
    name: 'Electrical Repair & Safety Check',
    category: 'Electrical',
    description: 'MCB, switchboard, ceiling fan, wiring fault diagnosis, and home earthing inspection.',
    basePrice: 550,
    durationMinutes: 60,
    unit: 'visit',
    icon: 'zap',
  },
  {
    slug: 'plumbing-leak-fixture',
    name: 'Plumbing Leak & Fixture Repair',
    category: 'Plumbing',
    description: 'Tap, concealed pipe leak checks, flush cistern servicing, and kitchen sink fittings.',
    basePrice: 500,
    durationMinutes: 60,
    unit: 'visit',
    icon: 'droplets',
  },
  {
    slug: 'deep-home-cleaning',
    name: 'Deep Home Cleaning (2 BHK)',
    category: 'Home Cleaning',
    description: 'Eco-safe kitchen, bathroom, floor scrubbing, dusting, and balcony wash by verified staff.',
    basePrice: 1400,
    durationMinutes: 180,
    unit: 'session',
    icon: 'sparkles',
  },
  {
    slug: 'carpentry-door-furniture',
    name: 'Carpentry & Furniture Fix',
    category: 'Carpentry',
    description: 'Door hinges, locks, wardrobe channels, shelving installation, and wood repair.',
    basePrice: 650,
    durationMinutes: 90,
    unit: 'visit',
    icon: 'hammer',
  },
  {
    slug: 'appliance-ac-servicing',
    name: 'Appliance & AC Servicing',
    category: 'Appliance Repair',
    description: 'Split/window AC filter wash, geyser thermostat check, and washing machine diagnostics.',
    basePrice: 800,
    durationMinutes: 75,
    unit: 'unit',
    icon: 'wind',
  },
  {
    slug: 'elder-companion-care',
    name: 'Elder Care & Home Assistance',
    category: 'Elder Care',
    description: 'Compassionate daytime companionship, medication reminders, vitals check, and errands.',
    basePrice: 900,
    durationMinutes: 240,
    unit: 'half-day',
    icon: 'heart-handshake',
  },
  {
    slug: 'community-garden-upkeep',
    name: 'Society Garden & Courtyard Care',
    category: 'Community Support',
    description: 'Pruning, terrace planter upkeep, lawn trimming, and rainwater pit clearing.',
    basePrice: 1100,
    durationMinutes: 150,
    unit: 'session',
    icon: 'leaf',
  },
  {
    slug: 'interior-touchup-painting',
    name: 'Wall Patch & Touch-Up Painting',
    category: 'Carpentry',
    description: 'Damp patch putty filling, minor crack repair, and low-VOC primer & coat touch-ups.',
    basePrice: 1200,
    durationMinutes: 180,
    unit: 'room',
    icon: 'paintbrush',
  },
];

async function upsertUserIdempotent(data) {
  const email = normalizeEmail(data.email);
  let user = await User.findOne({ email }).select('+password');
  if (user) {
    // Keep existing user credentials/settings intact for idempotency;
    // ensure non-empty metadata fields stay accurate.
    return user;
  }
  user = new User({
    ...data,
    email,
    password: data.password, // Hashed automatically by User pre-save hook
  });
  await user.save();
  return user;
}

async function seedDatabase({ silent = false } = {}) {
  const log = (...args) => {
    if (!silent) console.log(...args);
  };

  // 1. Seed Users idempotently
  const userMap = {};
  for (const account of DEMO_ACCOUNTS) {
    const saved = await upsertUserIdempotent(account);
    userMap[saved.email] = saved;
  }
  log(`[seed] Verified ${DEMO_ACCOUNTS.length} demo accounts.`);

  // 2. Seed Services idempotently
  const serviceMap = {};
  for (const svc of DEMO_SERVICES) {
    const saved = await Service.findOneAndUpdate(
      { slug: svc.slug },
      { $setOnInsert: svc },
      { upsert: true, new: true, runValidators: true }
    );
    serviceMap[saved.slug] = saved;
  }
  log(`[seed] Verified ${DEMO_SERVICES.length} cooperative services.`);

  // 3. Seed deterministic sample bookings idempotently using stable bookingCode
  const ananya = userMap['customer@gigservices.coop'];
  const vikram = userMap['vikram@gigservices.coop'];
  const ravi = userMap['worker@gigservices.coop'];
  const meera = userMap['meera.plumb@gigservices.coop'];
  const suresh = userMap['suresh.clean@gigservices.coop'];
  const kavita = userMap['kavita.care@gigservices.coop'];

  const daysAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);
  const daysFromNow = (n) => new Date(Date.now() + n * 24 * 60 * 60 * 1000);

  const sampleBookings = [
    {
      bookingCode: 'GS-1001',
      customer: ananya._id,
      worker: ravi._id,
      service: serviceMap['electrical-safety-inspection']._id,
      serviceName: 'Electrical Repair & Safety Check',
      category: 'Electrical',
      address: ananya.address,
      scheduledFor: daysAgo(12),
      notes: 'Living room MCB trips when geyser switches on.',
      status: 'completed',
      amount: 550,
      paymentStatus: 'paid',
      paymentMethod: 'upi_qr',
      paymentReference: 'UPI435091827364',
      paidAt: daysAgo(12),
      rating: {
        score: 5,
        review: 'Ravi diagnosed the loose neutral wire quickly and tested every socket.',
        createdAt: daysAgo(11),
      },
    },
    {
      bookingCode: 'GS-1002',
      customer: ananya._id,
      worker: meera._id,
      service: serviceMap['plumbing-leak-fixture']._id,
      serviceName: 'Plumbing Leak & Fixture Repair',
      category: 'Plumbing',
      address: ananya.address,
      scheduledFor: daysAgo(9),
      notes: 'Kitchen mixer tap slow drip overnight.',
      status: 'completed',
      amount: 500,
      paymentStatus: 'paid',
      paymentMethod: 'upi_qr',
      paymentReference: 'UPI435198237465',
      paidAt: daysAgo(9),
      rating: {
        score: 5,
        review: 'Clean work, fair cooperative receipt, arrived right on time.',
        createdAt: daysAgo(8),
      },
    },
    {
      bookingCode: 'GS-1003',
      customer: vikram._id,
      worker: ravi._id,
      service: serviceMap['appliance-ac-servicing']._id,
      serviceName: 'Appliance & AC Servicing',
      category: 'Appliance Repair',
      address: vikram.address,
      scheduledFor: daysAgo(6),
      notes: 'Master bedroom split AC seasonal servicing.',
      status: 'completed',
      amount: 800,
      paymentStatus: 'paid',
      paymentMethod: 'upi_qr',
      paymentReference: 'UPI435287419022',
      paidAt: daysAgo(6),
      rating: {
        score: 4,
        review: 'Cooling improved noticeably. Very polite technician.',
        createdAt: daysAgo(5),
      },
    },
    {
      bookingCode: 'GS-1004',
      customer: vikram._id,
      worker: suresh._id,
      service: serviceMap['deep-home-cleaning']._id,
      serviceName: 'Deep Home Cleaning (2 BHK)',
      category: 'Home Cleaning',
      address: vikram.address,
      scheduledFor: daysAgo(4),
      notes: 'Focus on kitchen chimney tiles and balconies.',
      status: 'completed',
      amount: 1400,
      paymentStatus: 'paid',
      paymentMethod: 'upi_qr',
      paymentReference: 'UPI435376119821',
      paidAt: daysAgo(4),
      rating: {
        score: 5,
        review: 'Spotless work and eco-friendly cleaners!',
        createdAt: daysAgo(3),
      },
    },
    {
      bookingCode: 'GS-1005',
      customer: ananya._id,
      worker: kavita._id,
      service: serviceMap['elder-companion-care']._id,
      serviceName: 'Elder Care & Home Assistance',
      category: 'Elder Care',
      address: ananya.address,
      scheduledFor: daysAgo(2),
      notes: 'Morning walk and pharmacy errand for grandmother.',
      status: 'completed',
      amount: 900,
      paymentStatus: 'unpaid',
      paymentMethod: 'none',
      rating: {
        score: 5,
        review: 'So patient and caring. Would book Kavita again.',
        createdAt: daysAgo(1),
      },
    },
    {
      bookingCode: 'GS-1006',
      customer: ananya._id,
      worker: ravi._id,
      service: serviceMap['electrical-safety-inspection']._id,
      serviceName: 'Electrical Repair & Safety Check',
      category: 'Electrical',
      address: ananya.address,
      scheduledFor: daysFromNow(1),
      notes: 'Install two LED tube lights in study room.',
      status: 'accepted',
      amount: 550,
      paymentStatus: 'unpaid',
      paymentMethod: 'none',
    },
    {
      bookingCode: 'GS-1007',
      customer: vikram._id,
      worker: ravi._id,
      service: serviceMap['appliance-ac-servicing']._id,
      serviceName: 'Appliance & AC Servicing',
      category: 'Appliance Repair',
      address: vikram.address,
      scheduledFor: daysFromNow(0),
      notes: 'Washing machine drainage check.',
      status: 'in_progress',
      amount: 800,
      paymentStatus: 'unpaid',
      paymentMethod: 'none',
    },
    {
      bookingCode: 'GS-1008',
      customer: ananya._id,
      worker: null,
      service: serviceMap['carpentry-door-furniture']._id,
      serviceName: 'Carpentry & Furniture Fix',
      category: 'Carpentry',
      address: ananya.address,
      scheduledFor: daysFromNow(2),
      notes: 'Wardrobe sliding door track feels stiff.',
      status: 'pending',
      amount: 650,
      paymentStatus: 'unpaid',
      paymentMethod: 'none',
    },
  ];

  for (const data of sampleBookings) {
    let booking = await Booking.findOne({ bookingCode: data.bookingCode });
    if (!booking) {
      booking = new Booking({
        ...data,
        split: calculateCooperativeSplit(data.amount),
        statusHistory: [
          {
            status: data.status,
            at: data.scheduledFor,
            note: 'Seeded cooperative record',
            by: data.worker || data.customer,
          },
        ],
      });
      await booking.save();
    }
    await syncLedgerEntryForBooking(booking);
  }

  // Recompute ratings for workers so dashboard matches real bookings
  await Promise.all([
    recalculateWorkerRating(ravi._id),
    recalculateWorkerRating(meera._id),
    recalculateWorkerRating(suresh._id),
    recalculateWorkerRating(kavita._id),
  ]);
  log(`[seed] Verified ${sampleBookings.length} sample bookings & ledger entries.`);

  // 4. Seed feedback idempotently
  const existingFeedbackCount = await Feedback.countDocuments();
  if (existingFeedbackCount === 0) {
    await Feedback.insertMany([
      {
        submittedBy: ananya._id,
        submitterName: ananya.name,
        submitterEmail: ananya.email,
        role: 'customer',
        type: 'feedback',
        subject: 'Transparent 90/6/4 payment split',
        message: 'Really appreciate seeing 90% go straight to the technician and 6% supporting worker welfare.',
        rating: 5,
        bookingCode: 'GS-1001',
        status: 'resolved',
        adminNote: 'Shared with the cooperative governing board.',
        resolvedAt: daysAgo(5),
      },
      {
        submittedBy: vikram._id,
        submitterName: vikram.name,
        submitterEmail: vikram.email,
        role: 'customer',
        type: 'suggestion',
        subject: 'Add weekend community gardening slots',
        message: 'Our apartment association would love recurring Saturday morning gardening bookings.',
        rating: 4,
        status: 'in_review',
        adminNote: 'Coordinating with Community Support team.',
      },
      {
        submittedBy: ananya._id,
        submitterName: ananya.name,
        submitterEmail: ananya.email,
        role: 'customer',
        type: 'complaint',
        subject: 'Invoice SMS delay on previous visit',
        message: 'Received the cooperative receipt inside the dashboard immediately, though SMS confirmation took 10 minutes.',
        rating: 3,
        bookingCode: 'GS-1002',
        status: 'open',
      },
    ]);
    log('[seed] Seeded 3 initial feedback & complaint records.');
  }

  return {
    users: DEMO_ACCOUNTS.length,
    services: DEMO_SERVICES.length,
    bookings: sampleBookings.length,
  };
}

if (require.main === module) {
  const { connectDB, disconnectDB } = require('../config/db');
  (async () => {
    try {
      await connectDB();
      await seedDatabase({ silent: false });
      console.log('[seed] Done. Demo credentials (password: Password123!):');
      console.log('  Admin:    admin@gigservices.coop');
      console.log('  Customer: customer@gigservices.coop');
      console.log('  Worker:   worker@gigservices.coop');
      await disconnectDB();
      process.exit(0);
    } catch (err) {
      console.error('[seed] Failed:', err);
      await disconnectDB().catch(() => {});
      process.exit(1);
    }
  })();
}

module.exports = { seedDatabase, DEMO_ACCOUNTS, DEMO_SERVICES };
