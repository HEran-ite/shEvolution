import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:8787',
      // Alert short-links only (`/l/:token`) — trailing slash so `/login` is not proxied
      '/l/': 'http://localhost:8787',
    },
  },
});
