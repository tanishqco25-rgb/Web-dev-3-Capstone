import dotenv from 'dotenv';
dotenv.config();

const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT) || 5000,
  MONGO_URI: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/online_exam',
  JWT_SECRET: process.env.JWT_SECRET,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '1d',
  CLIENT_URL: (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map((s) => s.trim()),
  SUBMIT_GRACE_SECONDS: Number(process.env.SUBMIT_GRACE_SECONDS ?? 10),
  SWEEP_INTERVAL_SECONDS: Number(process.env.SWEEP_INTERVAL_SECONDS) || 30,
};

if (!env.JWT_SECRET) {
  if (env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be set in production');
  }
  env.JWT_SECRET = 'dev-only-insecure-secret-change-me';
  if (env.NODE_ENV !== 'test') console.warn('[env] JWT_SECRET not set, using an insecure development default');
}

export default env;
