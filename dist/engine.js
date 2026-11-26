// Match once, longest source first. Generated words are never rematched.
const indexes = new WeakMap();
const segmenter = typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter('zh', { granularity: 'word' })
  : null;
function indexDictionary(dictionary) {
  if (indexes.has(dictionary)) return indexes.get(dictionary);
  const index = new Map();
  for (const entry of dictionary) {
    if (!entry || typeof entry.source !== 'string' || !entry.source || typeof entry.target !== 'string') continue;
    const key = entry.source[0];
    if (!index.has(key)) index.set(key, []);
    index.get(key).push(entry);
  }
  for (const bucket of index.values()) bucket.sort((a, b) => b.source.length - a.source.length);
  indexes.set(dictionary, index);
  return index;
}

export function tokenize(text, dictionary, density = 30, mastered = []) {
  const index = indexDictionary(dictionary);
  const known = new Set(mastered);
  const tokens = [];
  let plain = '', matched = 0, replaced = 0;
  const percent = Math.max(0, Math.min(100, Number(density) || 0));
  const boundary = new Set([0, text.length]);
  if (segmenter && dictionary.some(e => e?.wholeWord)) {
    // Avoid collecting Segment objects or slicing the source for each offset.
    for (const part of segmenter.segment(text)) boundary.add(part.index);
  }
  for (let i = 0; i < text.length;) {
    const entry = index.get(text[i])?.find(e =>
      (!e.wholeWord || (boundary.has(i) && boundary.has(i + e.source.length))) &&
      text.startsWith(e.source, i));
    if (!entry) { plain += text[i++]; continue; }
    const ordinal = matched++;
    if (!known.has(entry.source) && ((ordinal * 37) % 100) < percent) {
      if (plain) { tokens.push({ type: 'text', text: plain }); plain = ''; }
      tokens.push({ type: 'word', text: entry.target, source: entry.source,
        meaning: entry.meaning || entry.source, ...(entry.pinyin ? { pinyin: entry.pinyin } : {}) });
      replaced++;
    } else plain += entry.source;
    i += entry.source.length;
  }
  if (plain) tokens.push({ type: 'text', text: plain });
  return { tokens, matched, replaced };
}
