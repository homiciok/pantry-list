import { useEffect, useState } from 'react';
import { firstUrl, parseCaption } from './lib/captionParser.js';

const isInstagram = (url) => /^https?:\/\/(www\.)?instagram\.com\//i.test(url);

export default function ImportPanel({ shared, onDraft }) {
  const [url, setUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  const importUrl = async (address) => {
    setBusy(true);
    setStatus('');
    try {
      const response = await fetch(`/api/import?url=${encodeURIComponent(address)}`);
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      onDraft(body.recipe);
      setUrl('');
      setStatus('Check the recipe below, then save it.');
    } catch (error) {
      setStatus(error instanceof SyntaxError || error instanceof TypeError ? 'Import needs a connection and the server function.' : error.message);
    } finally {
      setBusy(false);
    }
  };

  const importText = (text, source = firstUrl(text)) => {
    const recipe = parseCaption(text);
    onDraft({ ...recipe, source });
    setCaption('');
    setStatus(
      recipe.ingredients.length
        ? 'Check the recipe below, then save it.'
        : 'No ingredients found in that text. Add them below before saving.'
    );
  };

  // Content received from the phone's share menu (Android).
  useEffect(() => {
    if (!shared) return;
    const link = firstUrl(shared);
    const rest = shared.replace(link, '').trim();
    if (link && !isInstagram(link)) importUrl(link);
    else if (rest.includes('\n')) importText(rest, link);
    else {
      onDraft({ name: '', servings: '', ingredients: [], steps: '', source: link });
      setStatus('Only the link arrived. Copy the caption in Instagram and paste it here.');
    }
  }, [shared]);

  return (
    <div className="card">
      <h3>Import a recipe</h3>
      <form className="row" onSubmit={(e) => { e.preventDefault(); if (url.trim()) importUrl(url.trim()); }}>
        <input className="grow" type="url" placeholder="Recipe page address" value={url} onChange={(e) => setUrl(e.target.value)} />
        <button type="submit" disabled={busy}>{busy ? 'Importing…' : 'Import'}</button>
      </form>
      <textarea rows={4} placeholder="Or paste a reel caption or recipe text" value={caption} onChange={(e) => setCaption(e.target.value)} />
      <button disabled={!caption.trim()} onClick={() => importText(caption)}>Read text</button>
      {status && <p className="muted" role="status">{status}</p>}
    </div>
  );
}
