const mongoose = require('mongoose');

let memoryServer = null;

async function connectDB() {
  const configuredUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/gig_services';
  const allowFallback = process.env.USE_IN_MEMORY_FALLBACK !== 'false';
  const launchTimeout = Number(process.env.MONGO_MEMORY_LAUNCH_TIMEOUT_MS || 60000);

  mongoose.set('strictQuery', true);

  try {
    await mongoose.connect(configuredUri, {
      serverSelectionTimeoutMS: allowFallback ? 2500 : 10000,
    });
    console.log(`[db] Connected to MongoDB at ${configuredUri}`);
    return { mode: 'external', uri: configuredUri };
  } catch (err) {
    if (!allowFallback) {
      throw err;
    }

    console.warn(`[db] Primary MongoDB unavailable (${err.message}). Starting in-memory MongoDB fallback...`);
    console.log(`[db] Waiting up to ${Math.round(launchTimeout / 1000)}s for in-memory MongoDB to initialize (first launch on Windows can be slower)...`);
    const { MongoMemoryServer } = require('mongodb-memory-server');
    try {
      memoryServer = await MongoMemoryServer.create({
        instance: {
          dbName: 'gig_services',
          launchTimeout,
        },
      });
    } catch (memErr) {
      console.error('[db] In-memory MongoDB failed to start:', memErr.message);
      console.error(
        '[db] Fix options:\n' +
          '  1. Re-run `npm run dev` (Windows Defender sometimes scans mongod.exe on first launch).\n' +
          '  2. Or install MongoDB Community Server locally on port 27017.\n' +
          '  3. Or set MONGO_URI=<your MongoDB Atlas URI> in server/.env.'
      );
      throw memErr;
    }
    const memUri = memoryServer.getUri();
    await mongoose.connect(memUri);
    console.log(`[db] Connected to in-memory MongoDB (${memUri})`);
    return { mode: 'memory', uri: memUri };
  }
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = { connectDB, disconnectDB };
