import { defineConfig } from 'vite';
import { products } from './src/products.js';

const legacyRoutes = new Map([
  ['index', '/'],
  ...['about', 'contact', 'inquiry', 'packaging', 'products', 'warehouse'].map(name => [name, '/' + name]),
  ...products.map(({ slug }) => [slug, '/products/' + slug]),
]);

function redirectLegacyPages(server) {
  server.middlewares.use((request, response, next) => {
    const url = new URL(request.url, 'http://localhost');
    const match = /^\/([a-z-]+)\.html$/.exec(url.pathname);
    const target = match && legacyRoutes.get(match[1]);
    if (!target) {
      next();
      return;
    }
    response.writeHead(302, { Location: target + url.search });
    response.end();
  });
}

export default defineConfig({
  server: { port: 8000, strictPort: true },
  plugins: [{
    name: 'legacy-page-redirects',
    configureServer: redirectLegacyPages,
    configurePreviewServer: redirectLegacyPages,
  }],
});
