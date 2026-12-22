import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';

async function start() {
  try {
    await connectDB(env.mongoUri);
    console.log(`Connected to MongoDB at ${env.mongoUri}`);

    const app = createApp();
    const server = app.listen(env.port, () => {
      console.log(`OpsPulse API listening on http://localhost:${env.port}`);
    });

    const shutdown = async (signal) => {
      console.log(`\nReceived ${signal}. Shutting down gracefully...`);
      server.close(async () => {
        await disconnectDB();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    console.error('Failed to start OpsPulse API:', err);
    process.exit(1);
  }
}

start();
