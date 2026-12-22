// Cloudflare Pages Function: fetches a recipe page on the app's behalf.
import { extractRecipe } from '../../src/lib/recipeJsonLd.js';

const MAX_BYTES = 3_000_000;
const json = (body, status = 200) => Response.json(body, { status });

function safeUrl(value, base) {
  let url;
  try {
    url = new URL(value, base);
  } catch {
    return null;
  }
  const host = url.hostname;
  const ok =
    /^https?:$/.test(url.protocol) &&
    !url.port &&
    host.includes('.') &&
    !host.startsWith('[') &&
    !/^\d+(\.\d+){3}$/.test(host) &&
    !/(^|\.)(localhost|local|internal)\.?$/i.test(host);
  return ok ? url : null;
}

async function readLimited(response) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = '';
  while (size < MAX_BYTES) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    text += decoder.decode(value, { stream: true });
  }
  await reader.cancel().catch(() => {});
  return text;
}

export async function onRequestGet({ request }) {
  // Only the app itself may call this, so it isn't an open proxy for other sites.
  const site = request.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') return json({ error: 'Not allowed.' }, 403);

  let url = safeUrl(new URL(request.url).searchParams.get('url') ?? '');
  if (!url) return json({ error: 'Enter a full web address, starting with https://' }, 400);
  if (/(^|\.)instagram\.com$/i.test(url.hostname))
    return json({ error: 'Instagram links cannot be imported. Paste the caption instead.' }, 400);

  try {
    const signal = AbortSignal.timeout(10_000);
    let response;
    for (let hop = 0; hop < 5; hop++) {
      response = await fetch(url, {
        redirect: 'manual',
        signal,
        headers: { accept: 'text/html', 'user-agent': 'PantryList/0.2 (personal recipe importer)' },
      });
      const next = response.status >= 300 && response.status < 400 && response.headers.get('location');
      if (!next) break;
      url = safeUrl(next, url);
      if (!url) return json({ error: 'That page redirects somewhere unsupported.' }, 400);
    }
    if (!response.ok) return json({ error: `The site refused the request (${response.status}). Copy the recipe text and paste it instead.` }, 502);
    if (!response.headers.get('content-type')?.includes('html')) return json({ error: 'That address is not a web page.' }, 422);
    const recipe = extractRecipe(await readLimited(response));
    if (!recipe) return json({ error: 'No recipe data found on that page. Copy the recipe text and paste it instead.' }, 422);
    return json({ recipe: { ...recipe, source: url.href } });
  } catch {
    return json({ error: 'Could not reach that page.' }, 502);
  }
}
