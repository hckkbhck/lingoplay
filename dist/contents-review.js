import {inspectFrontContents, hasFrontContentsLabel} from './chapters.js';

export function contentsReview(text, format) {
  const candidate=inspectFrontContents(text,format);
  if (candidate && !candidate.uncertain) return null;
  const rows=[];
  let preview='';
  for (const match of text.matchAll(/[^\r\n]*(?:\r\n|\r|\n|$)/g)) {
    const raw=match[0];
    if (!raw || rows.length>=160 || preview.length+raw.length>32000) break;
    const visible=raw.replace(/\r\n?$/,'\n');
    rows.push({from:preview.length,to:preview.length+visible.length,start:match.index,end:match.index+raw.length});
    preview+=visible;
  }
  const explicit=hasFrontContentsLabel(text.slice(0,rows.at(-1)?.end ?? 0),format);
  const weakPrinted=candidate?.uncertain && candidate.end<=(rows.at(-1)?.end ?? 0);
  if (!explicit && !weakPrinted) return null;
  return {
    preview,
    partial:rows.at(-1).end<text.length,
    select(from,to) {
      if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || from<0 || to>preview.length || from>=to) return null;
      const first=rows.find(r=>r.to>from);
      const last=rows.findLast(r=>r.from<to);
      const selected=text.slice(first.start,last.end);
      const retained=text.slice(0,first.start)+text.slice(last.end);
      if (!selected.trim() || !retained.trim()) return null;
      return {start:first.start,end:last.end,selected};
    }
  };
}

export function chooseContents(review) {
  return new Promise(resolve=>{
    const el=(tag,text)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;};
    const modal=el('dialog');
    if (typeof modal.showModal!=='function') {resolve(null);return;}
    modal.className='contents-review';
    modal.setAttribute('aria-labelledby','contents-review-title');
    const title=el('h2','这是目录吗？');
    title.id='contents-review-title';
    const hint=el('p','不确定时会保留原文。若这里有目录，选中对应文字，再预览将跳过的整行。'+(review.partial?'这里只显示书的开头。':''));
    const source=el('textarea');
    source.readOnly=true;source.rows=8;source.value=review.preview;
    source.setAttribute('aria-label','书籍开头，可选择要跳过的目录文字');
    const actions=el('div'); actions.className='contents-review-actions';
    const keep=el('button','保留全文');keep.className='secondary';keep.autofocus=true;
    const preview=el('button','预览选中行');preview.className='secondary';
    const confirm=el('button','跳过这些行并导入');confirm.className='primary';confirm.disabled=true;
    for(const b of [keep,preview,confirm])b.type='button';
    const note=el('p');note.setAttribute('role','status');
    const excerpt=el('pre');excerpt.hidden=true;
    excerpt.setAttribute('aria-label','即将跳过的正文行预览');
    actions.append(keep,preview,confirm);
    modal.append(title,hint,source,note,excerpt,actions);
    let confirmed=null, selection=null;
    keep.onclick=()=>modal.close();
    preview.onclick=()=>{
      selection=review.select(source.selectionStart,source.selectionEnd);
      excerpt.hidden=!selection;
      excerpt.textContent=selection?.selected??'';
      note.textContent=selection?'请核对下方整行。确认后才会跳过。':'请选择要跳过的文字，并至少保留一部分正文。';
      confirm.disabled=!selection;
    };
    source.addEventListener('pointerdown',()=>{selection=null;confirm.disabled=true;excerpt.hidden=true;note.textContent='';});
    source.addEventListener('keydown',()=>{selection=null;confirm.disabled=true;excerpt.hidden=true;note.textContent='';});
    confirm.onclick=()=>{if(selection){confirmed=selection;modal.close();}};
    modal.addEventListener('close',()=>{modal.remove();resolve(confirmed);},{once:true});
    document.body.append(modal);
    modal.showModal();
  });
}
