import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The frontend lives in `web/`; the backend serves the production build from
// `web/dist`. In dev, Vite proxies API + WebSocket traffic to the Node server.
export default defineConfig({
  root: 'web',
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:4000',
      '/ws': { target: 'ws://localhost:4000', ws: true },
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
  },
});
