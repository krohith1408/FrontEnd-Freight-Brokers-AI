import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiTarget = env.FREIGHT_API_BASE_URL || env.VITE_API_BASE_URL || 'http://localhost:8002';
  const apiKey = env.FREIGHT_API_KEY;
  return {
  plugins: [react()],
  server: {
    port: 3000,
    open: false,
    host: true,
    watch: {
      usePolling: true,
      interval: 1000,
      ignored: ['**/node_modules/**', '**/.git/**', '**/dist/**'],
    },
    proxy: {
      '/freight-api': {
        target: apiTarget,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/freight-api/, ''),
        configure: (proxy) => proxy.on('proxyReq', (proxyReq) => {
          if (apiKey) proxyReq.setHeader('X-API-Key', apiKey);
        })
      }
    }
  }
  };
});
