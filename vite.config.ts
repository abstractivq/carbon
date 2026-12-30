import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { market } from './server/market';

export default defineConfig({
  worker: { format: 'es' },
  optimizeDeps: { include: ['quickjs-emscripten-core', '@jitl/quickjs-wasmfile-release-sync'] },
  plugins: [react(), {
    name: 'notes-market',
    configureServer(server) { server.middlewares.use('/api/plugins', market()); server.middlewares.use('/api/boards', market(true)); },
    configurePreviewServer(server) { server.middlewares.use('/api/plugins', market()); server.middlewares.use('/api/boards', market(true)); },
  }],
});
