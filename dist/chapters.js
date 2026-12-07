const indexTitle = /^(?:目\s*录|章节目录|总目录|目次|contents|table\s+of\s+contents)$/i;
const leader = /(?:[.．·…_]{2,}|\t+|\s{2,})\s*(?:\d+|[ivxlcdm]+)\s*$/i;
const number = '[零〇一二三四五六七八九十百千万两廿卅\\d０-９]+';
const chapter = new RegExp('^(?:第\\s*'+number+'\\s*[卷部章回节篇集]|卷\\s*'+number+'|(?:chapter|part|book|volume)\\s+(?:\\d+|[ivxlcdm]+)\\b|(?:序章|楔子|序言|前言|引子|尾声|终章|后记|番外|prologue|epilogue)(?:$|[\\s：:、.．—－-]))','iu');
const numbered = new RegExp('^(?:'+number+'[、.]\\s*|[（(]'+number+'[)）]\\s*)\\S','u');

function label(line) {
  return line.trim().replace(/^#{1,6}\s+|\s+#+$/g,'').trim();
}
function key(line) {
  return label(line).replace(/^[-*]\s+/,'').replace(/\[([^\]]+)\]\([^)]+\)/g,'$1')
    .replace(leader,'').replace(/\s+\d+$/,'').replace(/[\s：:、.．—－-]/g,'').toLowerCase();
}
export function headingLabel(line) {
  const value=label(line);
  if (!value || value.length>100 || indexTitle.test(value)) return '';
  if (/^\s*#{1,6}\s/.test(line)) return value;
  if (!/[。！？!?]$/.test(value) && (chapter.test(value) || numbered.test(value))) return value;
  return '';
}

// Keep original offsets while separating top-level Markdown examples from prose.
function* contentsRows(text, format) {
  let fence='';
  for (const match of text.matchAll(/[^\r\n]+/g)) {
    const raw=match[0];
    const token=raw.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    // In Markdown, four columns of indentation can introduce code.
    // Never use these ambiguous lines as evidence for automatic removal.
    let literal=!!fence || (format==='Markdown' && /^(?: {4}| {0,3}\t)/.test(raw));
    if (fence) {
      if (token && token[1][0]===fence[0] && token[1].length>=fence.length && /^[ \t]*$/.test(token[2])) fence='';
    } else if (token && (token[1][0]==='~' || !token[2].includes('`'))) {
      fence=token[1];
      literal=true;
    }
    yield {raw,offset:match.index,literal};
  }
}

// Inspect a possible contents block without changing the source text.
export function inspectFrontContents(text, format) {
  const rows=contentsRows(text,format);
  const candidates=[];
  const titles=new Map();
  let start=-1, header=false, scanned=0, printed=0, printedEnd=-1, printedChapters=true;
  for (const row of rows) {
    const {raw,offset,literal}=row, title=label(raw);
    if (!title) continue;
    const dots=!literal && title.length<=120 && leader.test(raw);
    if (start<0) {
      if (++scanned>30) return null;
      if (literal) continue;
      if (indexTitle.test(title)) {start=offset; header=true; continue;}
      if (!dots) continue;
      start=offset;
    }

    // A run of printed entries is evidence only for that run, not for
    // any unnumbered lines that happen to follow it.
    if (dots && candidates.length===printed) {
      const name=key(raw);
      if (!name || titles.has(name)) return null;
      candidates.push(name); titles.set(name,true);
      printed++;
      printedChapters &&= chapter.test(label(raw.replace(leader,'')));
      printedEnd=offset+raw.length;
      continue;
    }
    if (printed>=2) {
      const end=printedEnd+(text.slice(printedEnd,printedEnd+2)==='\r\n'?2:1);
      // Chapter-like prefixes and page numbers can also appear in prose.
      // Verify the whole run against later headings before dropping any text.
      if (!header && !printedChapters) return {start,end,titles,uncertain:true};
      let next=0;
      // Start with the row that ended the printed run. Reuse the iterator so
      // any fence already open stays open until its matching delimiter.
      const verify=({raw,literal})=>{
        if (literal || leader.test(raw)) return;
        const heading=headingLabel(raw);
        if (!heading) return;
        const bodyKey=key(heading);
        const withoutOrdinal=key(heading.replace(chapter,''));
        if (bodyKey===candidates[next] || withoutOrdinal===candidates[next]) next++;
      };
      verify(row);
      while (next<candidates.length) {
        const body=rows.next();
        if (body.done) break;
        verify(body.value);
      }
      if (next!==candidates.length) return {start,end,titles,uncertain:true};
      return {start,end,titles};
    }
    if (literal || !header) return null;

    const name=title.length<=100 ? key(raw) : '';
    if (name && titles.has(name)) {
      // Repeated plain lines aren't proof of a directory. Require ordered
      // headings, or keep the text and let the reader choose a range.
      if (candidates.length<2 || name!==candidates[0] || leader.test(raw) || !headingLabel(raw)) return null;
      let next=1;
      for (const bodyRow of rows) {
        if (next===candidates.length) break;
        if (!bodyRow.literal && !leader.test(bodyRow.raw) && headingLabel(bodyRow.raw) &&
          key(bodyRow.raw)===candidates[next]) next++;
      }
      return next===candidates.length ? {start,end:offset,titles} : null;
    }
    if (!name || !(dots || headingLabel(raw) ||
      (title.length<=55 && !/[。！？!?；;，,]/.test(title)))) return null;
    candidates.push(name); titles.set(name,true);
  }
  // Without any following text, leave the import as-is.
  return null;
}

export function frontContents(text, format) {
  const candidate=inspectFrontContents(text,format);
  return candidate?.uncertain ? null : candidate;
}

export function cleanSection(text, markers, format) {
  const range=frontContents(text,format);
  if (!range || range.end<=range.start) return {text,markers};
  const {start,end,titles}=range;
  const clean=text.slice(0,start)+text.slice(end);
  const retained=markers.filter(m=>m.offset<start || m.offset>=end)
    .map(m=>({...m,offset:m.offset<start?m.offset:m.offset-(end-start)}));
  for (const match of clean.matchAll(/[^\r\n]+/g)) {
    const title=label(match[0]);
    if (title && title.length<=100 && titles.has(key(title))) retained.push({title,offset:match.index});
  }
  retained.sort((a,b)=>a.offset-b.offset);
  return {text:clean,markers:retained};
}

// Existing imports only have cached text and the old chapter offsets.
export function upgradePages(pages, toc, format) {
  const joined=pages.join('');
  const range=frontContents(joined,format);
  if (!range || range.end<=range.start || !joined.slice(range.end).trim()) return null;
  const kept=[], pageMap=[], newToc=[];
  let offset=0;
  for (const text of pages) {
    const end=offset+text.length;
    pageMap.push(kept.length);
    const before=text.slice(0,Math.max(0,range.start-offset));
    const after=text.slice(Math.max(0,range.end-offset));
    const retained=end<=range.start || offset>=range.end ? text : before+after;
    if (retained.trim() || retained===text && text) kept.push(retained);
    offset=end;
  }
  for (const item of toc) {
    const page=pageMap[item.page];
    if (page===undefined || page===pageMap[item.page+1] || page>=kept.length) continue;
    if (indexTitle.test(label(item.title))) continue;
    if (newToc.at(-1)?.page!==page) newToc.push({...item,page});
  }
  if (!newToc.length || newToc[0].page>0) newToc.unshift({title:'正文',page:0});
  return {pages:kept,toc:newToc,pageMap};
}

export function hasFrontContentsLabel(text, format) {
  let scanned=0;
  for (const {raw,literal} of contentsRows(text,format)) {
    const title=label(raw);
    if (!title) continue;
    if (++scanned>30) break;
    if (!literal && indexTitle.test(title)) return true;
  }
  return false;
}
