const connectDB = require('./config/db');
const { assertRequiredEnv, env, getJwtSecret, getMongoUri } = require('./config/env');
const app = require('./app');

const startServer = async () => {
  try {
    assertRequiredEnv([
      { name: 'MONGO_URI', value: getMongoUri() },
      { name: 'JWT_SECRET', value: getJwtSecret() },
      ...(env.isProduction
        ? [
            { name: 'BASE_URL', value: env.baseUrl },
            { name: 'FRONTEND_URL', value: env.frontendUrl }
          ]
        : [])
    ]);

    await connectDB();

    app.listen(env.port, () => {
      console.log(`Server running on port ${env.port}`);
    });
  } catch (error) {
    console.error('Server startup failed:', error.message);
    process.exit(1);
  }
};

startServer();
