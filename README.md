# Pantry List

A free shopping list and recipe web app (React + Vite), with no paywall and no account.

## Features
- Several shopping lists, grouped by store aisle
- Quick add ("2 l milk"), suggestions, undo, and dark mode
- Recipes, with ingredients added to a list in one tap
- Recipe import from websites (schema.org data) and from pasted captions (English and Romanian)
- Android share menu support for the installed app
- JSON backup export and import; data stays in the browser

## Run
    npm install
    npm run dev
    npm test

## Deploy
Cloudflare Workers, connected to this repo:
- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`

`wrangler.jsonc` and `worker.js` serve the built app and the website importer.
