import { defineConfig, loadEnv } from 'vite';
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

function validateSupabaseEnv(env) {
  const url = env.VITE_SUPABASE_URL?.trim();
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url && !key) return;
  if (!url || !key) throw new Error('Set both public Supabase environment variables, or leave both empty.');
  const endpoint = new URL(url);
  if (endpoint.protocol !== 'https:' && !(endpoint.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(endpoint.hostname))) {
    throw new Error('Use an HTTPS Supabase URL or a local development URL.');
  }
  if (key.startsWith('sb_publishable_')) return;
  try {
    if (JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString('utf8')).role === 'anon') return;
  } catch {
    // Invalid legacy JWT.
  }
  throw new Error('Only a Supabase publishable or legacy anon key may be used in VITE_SUPABASE_PUBLISHABLE_KEY.');
}

export default defineConfig(({ mode }) => {
  validateSupabaseEnv(loadEnv(mode, process.cwd()));
  return {
    server: { port: 8000, strictPort: true },
    plugins: [{
      name: 'legacy-page-redirects',
      configureServer: redirectLegacyPages,
      configurePreviewServer: redirectLegacyPages,
    }],
  };
});
