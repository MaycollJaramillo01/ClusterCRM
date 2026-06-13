// Punto de entrada serverless de Vercel. Vercel auto-detecta los archivos
// dentro de /api como funciones; este reexporta la app Express completa.
// El rewrite de vercel.json envía /api/* aquí conservando la URL original,
// que Express enruta (/api/auth, /api/collections, /api/cron, etc.).
import app from '../server/index.js';

export default app;
