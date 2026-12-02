import mongoose from 'mongoose';
import { env } from './env.js';

let memoryServer = null;

/**
 * Connect Mongoose to configured MongoDB URI or an in-memory MongoDB instance
 * in local development/testing when MONGODB_URI is not provided.
 */
export async function connectDB(uriOverride) {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  let uri = uriOverride || env.mongodbUri;

  if (!uri) {
    if (env.isProduction) {
      throw new Error('MONGODB_URI must be set in production.');
    }
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create({
      instance: {
        dbName: 'personal_finance_tracker',
      },
    });
    uri = memoryServer.getUri();
    if (!env.isTest) {
      console.log('[DB] MONGODB_URI not set — started local MongoDB Memory Server for development.');
    }
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);

  if (!env.isTest) {
    console.log(`[DB] Connected to MongoDB (${mongoose.connection.name})`);
  }

  return mongoose.connection;
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
