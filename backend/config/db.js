const mongoose = require('mongoose');
const { env, getMongoUri } = require('./env');

const wait = (delayMs) => new Promise((resolve) => setTimeout(resolve, delayMs));

const connectDB = async (
  uri = getMongoUri(),
  {
    maxRetries = env.isProduction ? 5 : 2,
    retryDelayMs = 5000
  } = {}
) => {
  if (!uri) {
    const error = new Error('MONGO_URI is not configured');
    error.status = 500;
    throw error;
  }

  let lastError;

  for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
    try {
      await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 10000,
        socketTimeoutMS: 45000,
        maxPoolSize: env.isProduction ? 20 : 10
      });

      console.log('MongoDB connected successfully');
      return mongoose.connection;
    } catch (error) {
      lastError = error;
      console.error(`MongoDB connection error (attempt ${attempt}/${maxRetries}):`, error.message);

      if (attempt < maxRetries) {
        await wait(retryDelayMs);
      }
    }
  }

  throw lastError;
};

mongoose.connection.on('disconnected', () => {
  if (env.nodeEnv !== 'test') {
    console.warn('MongoDB disconnected');
  }
});

mongoose.connection.on('error', (error) => {
  if (env.nodeEnv !== 'test') {
    console.error('MongoDB runtime error:', error.message);
  }
});

module.exports = connectDB;
