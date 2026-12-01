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

// Prefer an actual repeated chapter opening or printed page leaders. A lone
// mention of 目录 and short ordinary prose are insufficient to discard text.
export function frontContents(text) {
  const rows=text.matchAll(/[^\r\n]+/g);
  let header=false, start=-1, last, entries=0, printed=0, scanned=0;
  const titles=new Map();
  for (const match of rows) {
    const raw=match[0], title=label(raw);
    if (!title) continue;
    const offset=match.index;
    const name=title.length<=120 ? key(title) : '';
    if (indexTitle.test(title) && !header && scanned<30) {
      start=offset; header=true; titles.clear(); entries=printed=0; last=null; continue;
    }
    const dots=title.length<=120 && leader.test(raw);
    const heading=Boolean(headingLabel(raw));
    if (start<0) {
      if (++scanned>30) return null;
      if (!dots && !heading) continue;
      start=offset;
    }
    if (titles.has(name) && (header || entries>=2)) return {start,end:offset,titles};
    const listLike=title.length<=100 && (dots || heading ||
      (header && !/[。！？!?；;，,]/.test(title) && title.length<=55));
    if (listLike) {
      titles.set(name,true); entries++;
      if (dots) printed++;
      last={offset,heading,dots};
      continue;
    }
    if (entries && (header || printed>=2)) {
      const end=last.heading && !last.dots ? last.offset : offset;
      return {start,end,titles};
    }
    // An ordinary preface may precede the contents.
    if (header) return {start,end:offset,titles};
    start=-1; last=null; entries=printed=0; titles.clear();
  }
  if ((header && !entries) || printed>=2 || (header && entries && [...titles.keys()].every(name=>chapter.test(name)))) {
    return {start,end:text.length,titles};
  }
  return null;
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
  let range=frontContents(joined);
  if (!range) {
    const index=toc.findIndex(chapter=>indexTitle.test(label(chapter.title)));
    if (index>=0 && index<8 && toc[index+1]) {
      const start=pages.slice(0,toc[index].page).join('').length;
      const end=start+pages.slice(toc[index].page,toc[index+1].page).join('').length;
      range={start,end};
    }
  }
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

