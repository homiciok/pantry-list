import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { onRequestGet } from './functions/api/import.js';

// Runs the Cloudflare function during `npm run dev`, so no extra tool is needed.
const devApi = {
  name: 'dev-api',
  configureServer(server) {
    server.middlewares.use('/api/import', async (req, res) => {
      const request = new Request(`http://localhost${req.originalUrl}`, { headers: req.headers });
      const response = await onRequestGet({ request });
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(await response.text());
    });
  },
};

export default defineConfig({
  plugins: [react(), devApi],
});
