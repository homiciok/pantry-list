// Cloudflare Worker entry: serves the recipe importer and the built app.
import { onRequestGet } from './functions/api/import.js';

export default {
  fetch(request, env) {
    if (new URL(request.url).pathname === '/api/import' && request.method === 'GET') {
      return onRequestGet({ request });
    }
    return env.ASSETS.fetch(request);
  },
};
