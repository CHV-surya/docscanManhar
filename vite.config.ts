import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import healthHandler from './api/health';
import documentsHandler from './api/documents';
import foldersHandler from './api/folders';
import uploadUrlHandler from './api/upload-url';
import storageObjectHandler from './api/storage-object';
import type { ApiRequest, ApiResponse } from './api/_lib/neon';

const ROUTE_HANDLERS: Record<string, (req: ApiRequest, res: ApiResponse) => Promise<void> | void> = {
  '/api/health': healthHandler,
  '/api/documents': documentsHandler,
  '/api/folders': foldersHandler,
  '/api/upload-url': uploadUrlHandler,
  '/api/storage-object': storageObjectHandler,
};

function neonLocalApiPlugin(env: Record<string, string>): Plugin {
  // Populate server-only env vars from .env for local dev & preview
  for (const key of [
    'DATABASE_URL',
    'NEON_STORAGE_ENDPOINT',
    'NEON_STORAGE_REGION',
    'NEON_STORAGE_BUCKET',
    'NEON_STORAGE_ACCESS_KEY_ID',
    'NEON_STORAGE_SECRET_ACCESS_KEY',
  ]) {
    if (!process.env[key] && env[key]) {
      process.env[key] = env[key];
    }
  }

  const middleware = async (req: ApiRequest, res: ApiResponse, next: () => void) => {
    const pathname = (req.url || '/').split('?')[0];
    const handler = ROUTE_HANDLERS[pathname];
    if (!handler) {
      next();
      return;
    }
    try {
      await handler(req, res);
    } catch (err: any) {
      console.error(`Local API middleware error on ${pathname}:`, err);
      if (!res.headersSent) {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: err?.message || 'Internal server error' }));
      }
    }
  };

  return {
    name: 'neon-local-api',
    configureServer(server) {
      server.middlewares.use(middleware as any);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware as any);
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), neonLocalApiPlugin(env)],
  };
});
