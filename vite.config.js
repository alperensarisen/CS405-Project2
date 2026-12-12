import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: { open: true },
  optimizeDeps: {
    exclude: ['three'],
  },
});
