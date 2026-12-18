import mongoose from 'mongoose';
import { config } from './index.js';

let dbState = {
  connected: false,
  mode: 'in-memory',
  lastError: null,
};

mongoose.connection.on('connected', () => {
  dbState.connected = true;
  dbState.mode = 'mongodb';
  dbState.lastError = null;
});

mongoose.connection.on('disconnected', () => {
  dbState.connected = false;
  if (dbState.mode === 'mongodb') {
    dbState.mode = process.env.NODE_ENV === 'test' ? 'in-memory' : 'local-file';
  }
});

export function isMongoConnected() {
  return dbState.connected && mongoose.connection.readyState === 1;
}

export function getDbStatus() {
  return {
    connected: isMongoConnected(),
    mode: isMongoConnected()
      ? 'mongodb'
      : process.env.NODE_ENV === 'test'
        ? 'in-memory'
        : 'local-file',
    lastError: dbState.lastError,
  };
}

export async function connectDatabase() {
  if (process.env.NODE_ENV === 'test' || !config.mongoUri) {
    dbState.connected = false;
    dbState.mode = process.env.NODE_ENV === 'test' ? 'in-memory' : 'local-file';
    return false;
  }

  if (isMongoConnected()) return true;

  try {
    await mongoose.connect(config.mongoUri, {
      dbName: process.env.MONGO_DB_NAME || 'campushub_ai',
      serverSelectionTimeoutMS: 3000,
    });
    dbState.connected = true;
    dbState.mode = 'mongodb';
    dbState.lastError = null;
    console.log(`Connected to MongoDB (${mongoose.connection.name}).`);
    return true;
  } catch (error) {
    dbState.connected = false;
    dbState.mode = 'local-file';
    dbState.lastError = error.message;
    console.warn(
      `MongoDB unavailable (${error.message}). Using local persistent storage fallback.`,
    );
    return false;
  }
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  dbState.connected = false;
}
