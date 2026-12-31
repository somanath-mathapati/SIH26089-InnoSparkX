const mongoose = require('mongoose');

let memoryServer = null;

async function connectDB() {
  const configuredUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/gig_services';
  const allowFallback = process.env.USE_IN_MEMORY_FALLBACK !== 'false';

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
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create({
      instance: {
        dbName: 'gig_services',
      },
    });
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
