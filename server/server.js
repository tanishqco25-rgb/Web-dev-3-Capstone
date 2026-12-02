import app from './app.js';
import env from './config/env.js';
import { connectDB } from './config/db.js';
import { startSweeper } from './services/attempt.service.js';
import mongoose from 'mongoose';

async function main() {
  await connectDB();
  const server = app.listen(env.PORT, () => console.log(`[server] listening on port ${env.PORT} (${env.NODE_ENV})`));
  startSweeper();

  const shutdown = async (signal) => {
    console.log(`[server] ${signal} received, shutting down`);
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err) => {
  console.error('[server] failed to start:', err.message);
  process.exit(1);
});
