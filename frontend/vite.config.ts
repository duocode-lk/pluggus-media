/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';

/** robots.txt, pointing crawlers at the sitemap the API builds from the live job list. */
function robots(apiUrl: string): Plugin {
  const sitemap = `${apiUrl.replace(/\/$/, '')}/api/sitemap.xml`;
  return {
    name: 'pluggus-robots',
    apply: 'build',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: [
          'User-agent: *',
          'Allow: /',
          'Disallow: /admin',
          'Disallow: /supervisor/',
          '',
          `Sitemap: ${sitemap}`,
          '',
        ].join('\n'),
      });
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    robots(loadEnv(mode, process.cwd(), 'VITE_').VITE_API_URL || 'http://localhost:4000'),
  ],
  server: { port: 5173, strictPort: true },
  preview: { port: 4173 },
  test: {
    environment: 'jsdom',
    globals: false,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: { modules: { classNameStrategy: 'non-scoped' } },
  },
}));
