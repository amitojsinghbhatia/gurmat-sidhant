import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import remarkGurbani from './src/lib/remarkGurbani.mjs';

const isProdIndexable = process.env.PUBLIC_NOINDEX === 'false';

export default defineConfig({
  output: 'static',
  trailingSlash: 'ignore',
  site: process.env.PUBLIC_SITE_URL || 'https://gurmat-sidhant-dev.web.app',
  integrations: isProdIndexable
    ? [
        sitemap({
          filter: (page) => {
            try {
              const p = new URL(page).pathname.replace(/\/+$/, '') || '/';
              if (p === '/' || p === '/home' || p === '/kirtan' || p === '/books') return false;
              if (p.startsWith('/admin') || p.includes('/account') || p.includes('/search')) return false;
              return true;
            } catch {
              return true;
            }
          },
        }),
      ]
    : [],
  markdown: {
    remarkPlugins: [remarkGurbani],
  },
  build: {
    format: 'directory',
  },
  vite: {
    build: {
      assetsInlineLimit: 0,
    },
  },
});
