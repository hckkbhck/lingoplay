import {headingLabel, cleanSection} from './chapters.js';
export {headingLabel} from './chapters.js';

const PAGE_LENGTH = 1100;
const MIN_BREAK = Math.floor(PAGE_LENGTH * .6);

export function lineHeadings(text) {
  const markers = [];
  for (const match of text.matchAll(/[^\r\n]+/g)) {
    const title = headingLabel(match[0]);
    if (title) markers.push({offset:match.index, title});
  }
  return markers;
}

function pageEnd(text, start, limit) {
  const stop = Math.min(start + PAGE_LENGTH, limit);
  if (stop === limit) return limit;
  const span = text.slice(start + MIN_BREAK, stop);
  const breaks = /[\n。！？!?；;.!?]\s*|\s+/gu;
  let cut = stop;
  for (const match of span.matchAll(breaks)) cut = start + MIN_BREAK + match.index + match[0].length;
  if (/[\uD800-\uDBFF]/u.test(text[cut - 1])) cut--;
  if (text[cut - 1] === '\r' && text[cut] === '\n') cut++;
  return cut;
}

export function newBook(title, format) {
  return {title, format, readerLayout:2, pages:[], toc:[], charCount:0};
}

// A chapter begins on a fresh logical page. Page numbers survive screen resizing.
export function appendSection(book, text, markers = [], fallback = '正文', preserveContents = false) {
  if (!preserveContents) ({text, markers} = cleanSection(text,markers,book.format));
  if (!text.trim()) return;
  const starts = [];
  for (const mark of markers) {
    if (mark.offset < 0 || mark.offset >= text.length || !mark.title) continue;
    const last = starts.at(-1);
    if (last?.offset === mark.offset) continue;
    starts.push(mark);
  }
  if (!starts.length || starts[0].offset > 0) {
    if (starts.length && !text.slice(0, starts[0].offset).trim()) starts[0] = {...starts[0], offset:0};
    else starts.unshift({offset:0, title:fallback});
  }
  for (const [i, marker] of starts.entries()) {
    book.toc.push({title:marker.title, page:book.pages.length});
    let start = marker.offset;
    const limit = starts[i + 1]?.offset ?? text.length;
    while (start < limit) {
      const end = pageEnd(text, start, limit);
      book.pages.push(text.slice(start, end));
      start = end;
    }
  }
  book.charCount += text.length;
}

export function plainBook(title, text, format = 'TXT', preserveContents = false) {
  const book = newBook(title, format);
  appendSection(book, text, lineHeadings(text), '正文',preserveContents);
  return book;
}

// Only the current page blocks rendering. Prepare one following page per idle turn.
export function pageWindow(convert, schedule, cancel) {
  const cache = new Map();
  let job = null;
  function stop() {
    if (job !== null) cancel(job);
    job = null;
  }
  return {
    stop,
    get(index) {
      if (!cache.has(index)) cache.set(index,convert(index));
      return cache.get(index);
    },
    show(index, count) {
      stop();
      const end = Math.min(count - 1, index + 4);
      for (const key of cache.keys()) if (key < index || key > end) cache.delete(key);
      if (!cache.has(index)) cache.set(index, convert(index));
      function queue(from) {
        while (from <= end && cache.has(from)) from++;
        if (from > end) return;
        job = schedule(() => {
          job = null;
          cache.set(from, convert(from));
          queue(from + 1);
        });
      }
      queue(index + 1);
      return cache.get(index);
    }
  };
}

