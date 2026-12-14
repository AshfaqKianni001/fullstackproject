import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { createApiApp } from './server/src/app.ts';
import { connectDatabase } from './server/src/config/db.ts';
import { env } from './server/src/config/env.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startUnifiedServer() {
  await connectDatabase();

  const apiApp = createApiApp({ mountNotFound: true });
  const serverApp = express();

  // Mount backend API routes under /api
  serverApp.use(apiApp);

  const distDir = path.resolve(__dirname, 'dist');
  const distIndex = path.join(distDir, 'index.html');
  const useProdStatic = env.nodeEnv === 'production' && fs.existsSync(distIndex);

  if (!useProdStatic) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    serverApp.use(vite.middlewares);
  } else {
    serverApp.use(express.static(distDir));
    serverApp.get('*', (_req, res) => {
      res.sendFile(distIndex);
    });
  }

  const port = env.port || 3000;
  serverApp.listen(port, '0.0.0.0', () => {
    console.log(`[App] CampusPulse running on http://0.0.0.0:${port}`);
  });
}

startUnifiedServer().catch((err) => {
  console.error('[App] Failed to start server:', err);
  process.exit(1);
});
