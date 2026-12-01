import { defineConfig } from 'vite';

// base './' keeps every asset path relative so the build works when CrazyGames
// serves it from a nested CDN path.
//
// `vite build --mode artifact` makes a self-contained web build for sharing as a
// Claude artifact: no CrazyGames SDK tag, Fredoka from Google Fonts instead of the
// bundled font files (see scripts/build-artifact.mjs, which inlines the result).
export default defineConfig(({ mode }) => {
  const artifact = mode === 'artifact';
  return {
    base: './',
    plugins: artifact ? [{
      name: 'pawtopia-artifact',
      enforce: 'pre',
      resolveId(id) { if (id.startsWith('@fontsource/')) return '\0empty-font'; return null; },
      load(id) { if (id === '\0empty-font') return ''; return null; },
      transformIndexHtml(html) {
        return html
          .replace(/\s*<!-- CrazyGames HTML5 SDK v3 -->\s*<script src="https:\/\/sdk\.crazygames\.com[^"]*"><\/script>/, '\n  <link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@400;500;600;700&display=swap" rel="stylesheet">')
          .replace(/<title>[^<]*<\/title>/, '<title>Pawtopia Pet Game</title>');
      },
    }] : [],
    build: {
      target: 'es2020',
      outDir: artifact ? 'dist-artifact' : 'dist',
      assetsDir: 'assets',
      chunkSizeWarningLimit: 2500,
      sourcemap: false,
      cssCodeSplit: false,
    },
    server: { host: true },
  };
});
