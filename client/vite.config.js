import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/auth': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
      },
      '/books': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
      },
      '/cart': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
      },
      '/bookings': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
      },
      '/orders': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
      },
      '/account': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
      },
      '/health': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
      },
    },
  },
});