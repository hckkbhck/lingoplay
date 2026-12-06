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

// Inspect a possible contents block without changing the source text.
export function inspectFrontContents(text) {
  const rows=text.matchAll(/[^\r\n]+/g);
  const candidates=[];
  const titles=new Map();
  let start=-1, header=false, scanned=0, printed=0, printedEnd=-1, printedChapters=true;
  for (const match of rows) {
    const raw=match[0], title=label(raw), offset=match.index;
    if (!title) continue;
    const dots=title.length<=120 && leader.test(raw);
    if (start<0) {
      if (++scanned>30) return null;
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
      // Dotted leaders alone can be prose, even after a contents label.
      // A custom title is corroborated by a corresponding body heading.
      if (!printedChapters) {
        if (!header) return {start,end,titles,uncertain:true};
        let next=0;
        for (const body of text.slice(end).matchAll(/[^\r\n]+/g)) {
          const heading=headingLabel(body[0]);
          if (!heading || leader.test(body[0])) continue;
          const bodyKey=key(heading);
          const withoutOrdinal=key(heading.replace(chapter,''));
          if (bodyKey===candidates[next] || withoutOrdinal===candidates[next]) next++;
          if (next===candidates.length) break;
        }
        if (next!==candidates.length) return {start,end,titles,uncertain:true};
      }
      return {start,end,titles};
    }
    if (!header) return null;

    const name=title.length<=100 ? key(raw) : '';
    if (name && titles.has(name)) {
      if (candidates.length<2 || name!==candidates[0]) return null;
      // Checking the first title alone can mistake a repeated line in a
      // preface for a chapter. Require every listed title in order.
      let next=1;
      for (const bodyRow of rows) {
        if (next===candidates.length) break;
        if (bodyRow[0].length<=120 && key(bodyRow[0])===candidates[next]) next++;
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

export function frontContents(text) {
  const candidate=inspectFrontContents(text);
  return candidate?.uncertain ? null : candidate;
}

export function cleanSection(text, markers) {
  const range=frontContents(text);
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
export function upgradePages(pages, toc) {
  const joined=pages.join('');
  const range=frontContents(joined);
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

export function hasContentsLabel(line) { return indexTitle.test(label(line)); }
