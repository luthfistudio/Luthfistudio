import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { createAuthRouter } from './server/authRoutes.ts';
import { setupMultiplayerServer } from './server/multiplayer.ts';

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  const PORT = 3000;

  app.use(express.json({ limit: '1mb' }));

  const server = http.createServer(app);
  const mp = setupMultiplayerServer(server);

  const authRouter = createAuthRouter({
    onThemeUpdated: (settings) => mp.broadcastThemeUpdated(settings),
    onMusicUpdated: (tracks) => mp.broadcastMusicUpdated(tracks),
    getLiveLobbyStats: () => mp.getLiveLobbyStats(),
    onProfileUpdated: (user) => mp.syncUserProfile(user),
    onOwnerDataChanged: (reason) => mp.notifyOwnersSync(reason),
  });
  app.use(authRouter);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`luthfigame server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
