import { defineConfig } from 'vite';

// base './' keeps every asset path relative so the build works when CrazyGames
// serves it from a nested CDN path.
export default defineConfig({
  base: './',
  build: {
    target: 'es2020',
    outDir: 'dist',
    assetsDir: 'assets',
    chunkSizeWarningLimit: 2500,
    sourcemap: false,
  },
  server: { host: true },
});
