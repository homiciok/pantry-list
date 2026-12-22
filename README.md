# Pantry List

A free shopping list and recipe web app (React + Vite), with no paywall and no account.

## Features
- Several shopping lists, grouped by store aisle
- Recipes, with ingredients added to a list in one tap
- Recipe import from websites (schema.org data) and from pasted captions (English and Romanian)
- Android share menu support for the installed app
- JSON backup export and import; data stays in the browser

## Run
    npm install
    npm run dev
    npm test

## Deploy
Cloudflare Pages: build command `npm run build`, output directory `dist`.
The `functions/` folder provides the website importer.
