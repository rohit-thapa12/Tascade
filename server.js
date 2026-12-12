import { createApp } from './src/app.js';
import { connectDatabase } from './src/config/db.js';

const { PORT = 4100, MONGODB_URI, SESSION_SECRET, NODE_ENV, TRUST_PROXY = 0 } = process.env;

try {
  if (!MONGODB_URI) throw new Error('MONGODB_URI is missing. Copy .env.example to .env first.');
  if (!SESSION_SECRET || SESSION_SECRET.length < 32) {
    throw new Error('SESSION_SECRET must be at least 32 characters. See .env.example.');
  }

  const mongoClient = await connectDatabase(MONGODB_URI);
  const app = createApp({
    mongoClient,
    sessionSecret: SESSION_SECRET,
    production: NODE_ENV === 'production',
    trustProxy: Number(TRUST_PROXY),
  });

  app.listen(PORT, (err) => {
    if (err) {
      console.error(`Tascade could not start: ${err.message}`);
      process.exit(1);
    }
    console.log(`Tascade is running at http://localhost:${PORT}`);
  });
} catch (err) {
  console.error(`Tascade could not start: ${err.message}`);
  process.exit(1);
}
