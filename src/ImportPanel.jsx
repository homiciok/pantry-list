import { useEffect, useState } from 'react';
import { firstUrl, parseCaption } from './lib/captionParser.js';

const isInstagram = (url) => /^https?:\/\/(www\.)?instagram\.com\//i.test(url);

export default function ImportPanel({ shared, onDraft }) {
  const [url, setUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [reel, setReel] = useState(''); // Instagram link waiting for its caption

  const askForCaption = (link) => {
    setReel(link);
    setUrl('');
    setStatus('Instagram doesn’t let apps read a reel from its link. Copy the caption and paste it below; the link will be saved with the recipe.');
  };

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

  const importText = (text, source = firstUrl(text) || reel) => {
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
    else askForCaption(link);
  }, [shared]);

  return (
    <div className="import">
      <form className="row" onSubmit={(e) => {
        e.preventDefault();
        const address = url.trim();
        if (isInstagram(address)) askForCaption(address);
        else if (address) importUrl(address);
      }}>
        <input type="url" placeholder="Recipe page address" value={url} onChange={(e) => setUrl(e.target.value)} />
        <button type="submit" className="primary" disabled={busy}>{busy ? 'Importing…' : 'Import'}</button>
      </form>
      <textarea rows={4} placeholder="Or paste a reel caption or recipe text" value={caption} onChange={(e) => setCaption(e.target.value)} />
      <button className="secondary" disabled={!caption.trim()} onClick={() => importText(caption)}>Read text</button>
      {status && <p className="muted" role="status">{status}</p>}
      {reel && <a href={reel} target="_blank" rel="noreferrer">Open the reel</a>}
    </div>
  );
}
