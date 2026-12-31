const path = require('node:path');
const fs = require('node:fs');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });

const express = require('express');
const cors = require('cors');
const { connectDB } = require('./config/db');
const { seedDatabase } = require('./utils/seed');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/auth');
const serviceRoutes = require('./routes/services');
const bookingRoutes = require('./routes/bookings');
const workerRoutes = require('./routes/worker');
const adminRoutes = require('./routes/admin');
const feedbackRoutes = require('./routes/feedback');
const ledgerRoutes = require('./routes/ledger');

const app = express();

app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN ? process.env.CLIENT_ORIGIN.split(',') : true,
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    platform: 'Gig Services',
    splitModel: '90% Worker / 6% Welfare Fund / 4% Cooperative Ops',
    timestamp: new Date().toISOString(),
  });
});

// Mount API routes
app.use('/api/auth', authRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/worker', workerRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use('/api/ledger', ledgerRoutes);

// Serve built client in production when present
const clientDistPath = path.resolve(__dirname, '../client/dist');
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    return res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

app.use('/api/*', notFoundHandler);
app.use(errorHandler);

const PORT = Number(process.env.PORT || 5000);

async function startServer() {
  await connectDB();
  // Always ensure demo accounts/services exist idempotently on cold boot
  if (process.env.AUTO_SEED !== 'false') {
    await seedDatabase({ silent: true });
    console.log('[seed] Idempotent demo seed verified.');
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[server] Gig Services API running on http://localhost:${PORT}`);
  });
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error('[server] Fatal startup error:', err);
    process.exit(1);
  });
}

module.exports = { app, startServer };
