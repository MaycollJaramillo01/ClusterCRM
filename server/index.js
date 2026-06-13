// ClusterAG v2 — servidor Express sobre Neon (Postgres).
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cookieParser from 'cookie-parser';
import { config } from './config.js';
import { attachUser } from './auth/middleware.js';
import { authRouter } from './routes/auth.js';
import { collectionsRouter } from './routes/collections.js';
import { notificationsRouter, cronRouter } from './routes/notifications.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());
app.use(attachUser);

app.get('/api/health', (req, res) => res.json({ ok: true, version: 2 }));
app.use('/api/auth', authRouter);
app.use('/api/collections', collectionsRouter);
app.use('/api/notifications', notificationsRouter);
app.use('/api/cron', cronRouter);

// Bundle compilado del frontend (Vite → dist/). Nunca transpilación en el navegador.
const distDir = path.resolve(__dirname, '..', 'dist');
app.use(express.static(distDir));
app.get(/^\/(?!api\/).*/, (req, res) => {
  res.sendFile(path.join(distDir, 'index.html'), (err) => {
    if (err) res.status(503).send('Frontend no compilado. Ejecuta: npm run build');
  });
});

// Manejo central de errores
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: err.message || 'Error interno' });
});

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isMain) {
  app.listen(config.port, () => {
    console.log(`ClusterAG v2 escuchando en http://localhost:${config.port}`);
  });
}

export default app;
