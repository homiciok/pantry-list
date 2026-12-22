// Rule-based parser for recipe captions (English and Romanian headings).
const ING = /^(ingredients?|ingrediente|you(?:'|’)?ll need|you will need|what you need|ai nevoie de)\b/i;
const STEPS = /^(method|instructions|directions|steps|preparation|how to make(?: it)?|mod de preparare|preparare)\b/i;
const BULLET = /^\s*(?:[-•*▪▫◦‣·–—✔✅☑🔸🔹👉]\uFE0F?)\s*/u;
const QUANTITY = /^(?:\d+(?:[.,/]\d+)?|[½¼¾⅓⅔⅛])\s*(?![.)]\s)\S/;
const NUMBERED = /^\d+\s*[.)]\s+/;
const LEADING_EMOJI = /^(?:[\p{Extended_Pictographic}\uFE0F\u200D]\s*)+/u;

export const firstUrl = (text) => text.match(/https?:\/\/[^\s<>"]+/i)?.[0] ?? '';

export function parseCaption(text) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim().replace(LEADING_EMOJI, '').trim())
    .filter((l) => l && !/^(?:[#@][\p{L}\p{N}_.]+\s*)+$/u.test(l) && !/^https?:\/\/\S+$/i.test(l) && !/^[.\-_•]+$/.test(l));

  let section = '';
  let name = '';
  let servings = '';
  const ingredients = [];
  const steps = [];

  for (const line of lines) {
    const bare = line.replace(/^[*_#\s]+/, '');
    const served = bare.match(/^(?:serves|servings|por[țt]ii)\s*:?\s*(\d+)/i);
    if (served) { servings = served[1]; continue; }

    const isIng = ING.test(bare);
    if (isIng || STEPS.test(bare)) {
      section = isIng ? 'ing' : 'steps';
      const rest = bare.replace(isIng ? ING : STEPS, '').replace(/^\s*(\([^)]*\))?\s*[:\-–]?\s*/, '');
      if (rest && /:/.test(bare)) (isIng ? ingredients : steps).push(rest);
      continue;
    }

    const item = line.replace(BULLET, '').replace(/(?:\s+#[\p{L}\p{N}_]+)+$/u, '').trim();
    if (!item) continue;
    if (section === 'steps') steps.push(item.replace(NUMBERED, ''));
    else if (section === 'ing') {
      // A numbered line after the ingredients usually starts an unlabelled method.
      if (NUMBERED.test(item)) { section = 'steps'; steps.push(item.replace(NUMBERED, '')); }
      else ingredients.push(item);
    } else if (BULLET.test(line) || QUANTITY.test(item)) ingredients.push(item);
    else if (NUMBERED.test(item)) steps.push(item.replace(NUMBERED, ''));
    else if (!name) name = item.slice(0, 80);
  }

  return { name, servings, ingredients, steps: steps.join('\n') };
}
