import { createApiApp } from './app.ts';
import { connectDatabase } from './config/db.ts';
import { env } from './config/env.ts';

async function startServer() {
  await connectDatabase();

  const app = createApiApp({ mountNotFound: true });

  app.listen(env.port, '0.0.0.0', () => {
    console.log(`[Server] CampusPulse API running on port ${env.port}`);
  });
}

startServer().catch((err) => {
  console.error('[Server] Fatal startup error:', err);
  process.exit(1);
});
