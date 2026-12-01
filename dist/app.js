import {vocabularyRanges,getRange,getEntry} from './providers.js';
import {tokenize} from './engine.js';
import {load,save} from './store.js';
import {acceptedFiles, importBook} from './book-import.js';
import {plainBook, pageWindow} from './book-pages.js';
import {listFiles, saveFile, readFilePage, updateFile, removeFile} from './file-shelf.js';
let files = [], importing = false, importMessage = '';
const sessionPages = new Map();
const layouts = new WeakMap();
let windowKey = '', readingWindow, drawVersion = 0;
const state=load(),main=document.querySelector('#main'),dialog=document.querySelector('#word-dialog');let page='home',original=false,vocabularyBack='home',selected=null,storageOk=true;
const draft={title:'',text:''};
const example=`夜晚，城市渐渐安静下来。月光穿过窗户，落在一本旧书上。

林夏推开图书馆的门，一只猫正趴在桌边。它抬起头，仿佛在等待一位迟到的朋友。

“这里藏着一个秘密。”管理员微笑着说，“每个故事，都会带你走进一个不同的世界。”

她翻开书，听见森林里的风，听见大海边的小船轻轻摇晃。远处的星星，像一盏盏温柔的灯。

早晨的阳光洒进房间。她知道，新的冒险才刚刚开始。`;
function el(tag,className,text){const e=document.createElement(tag);if(className)e.className=className;if(text!==undefined)e.textContent=text;return e}function button(text,fn,cls='primary'){const b=el('button',cls,text);b.onclick=fn;return b}function toast(text){const e=document.querySelector('#toast');e.textContent=text;e.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>e.classList.remove('show'),2600)}function persist(){storageOk=save(state);if(!storageOk)toast('浏览器存储不可用或已满，本次修改暂存于当前页面');sync()}function sync(){document.querySelector('#saved-count').textContent=state.saved.length;document.querySelectorAll('[data-page]').forEach(b=>b.classList.toggle('active',b.dataset.page===(page==='reader'?'home':page)))}function navigate(p){if(p==='vocabulary'&&page!=='vocabulary')vocabularyBack=page;page=p;render();window.scrollTo(0,0)}document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>navigate(b.dataset.page));document.querySelector('.brand').onclick=e=>{e.preventDefault();navigate('home')};function heading(t,p){const h=el('div','section-heading'),d=el('div');d.append(el('h2','',t),el('p','',p));h.append(d);return h}function empty(t,p){const e=el('section','empty');e.append(el('h2','',t),el('p','',p),button('去导入故事 →',()=>navigate('home')));return e}function allBooks() {
  return [...state.books,...files].sort((a,b)=>(b.addedAt || 0)-(a.addedAt || 0));
}
function current(){return allBooks().find(book=>book.id===state.active)}
function stopReading() {
  readingWindow?.stop();
  drawVersion++;
}
function layout(book) {
  if (book.format) return book;
  if (!layouts.has(book)) {
    const {pages,toc} = plainBook(book.title,book.text);
    layouts.set(book,{pages,toc,pageCount:pages.length});
  }
  return layouts.get(book);
}
function bookPage(book) {
  return Math.max(0,Math.min(book.page || 0,layout(book).pageCount - 1));
}
function remember(book, changes) {
  Object.assign(book, changes);
  if (book.format && !sessionPages.has(book.id)) {
    updateFile(book.id,changes).catch(()=>toast('本机进度保存失败，本次阅读仍可继续。'));
  } else if (!book.format) persist();
}
function newId() {return globalThis.crypto?.randomUUID?.() || Date.now()+'-'+Math.random()}
function render(){stopReading();sync();main.replaceChildren();if(!storageOk)main.append(el('div','storage-warning','当前设备无法保存修改，请先复制保留原文。'));if(page==='home')home();else if(page==='reader')reader();else if(page==='library')library();else if(page==='saved')saved();else if(page==='vocabulary')vocabulary();else progress()}
function home(){const hero=el('section','hero reader-hero');hero.innerHTML='<div class="hero-copy"><span class="pill">YOUR STORY. A NEW WAY TO READ.</span><h1>追着故事走，<br>把新语言<em>读进生活。</em></h1><p>放进你喜欢的中文小说，让一点英语自然融入。<br>故事继续，学习也在悄悄发生。</p></div><div class="hero-art" aria-hidden="true"><div class="orbit"></div><div class="planet">Aa</div><span class="art-label">Once upon a time...</span><span class="art-label bottom">✦ Read. Discover. Remember.</span></div>';main.append(hero);const c=el('section','composer'),top=el('div','composer-top');top.append(el('h2','','导入书籍或粘贴故事'));const file=el('input');
  file.type='file'; file.accept=acceptedFiles; file.hidden=true;
  const choose=button(importing?'正在导入…':'导入书籍文件',()=>file.click(),'secondary import-book');
  choose.disabled=importing;
  top.append(choose,file);
  const title=el('input');title.type='text';title.placeholder='给这段故事起个名字（选填）';title.maxLength=100;title.setAttribute('aria-label','故事标题');title.value=draft.title;title.oninput=()=>{draft.title=title.value};const text=el('textarea');text.placeholder='粘贴喜欢的中文小说、故事或文章……';text.maxLength=100000;text.setAttribute('aria-label','故事原文');text.value=draft.text;text.oninput=()=>{draft.text=text.value};const hint=el('p','import-hint','支持 TXT、EPUB、Markdown、HTML 和 DOCX，每个文件最大 32 MB。书籍和阅读进度保存在此浏览器。');
  const message=el('p','import-message',importMessage); message.setAttribute('role','status');
  c.append(top,hint,message,title,text);const actions=el('div','composer-actions');actions.append(button('词汇范围：'+getRange(state.rangeId).name,()=>navigate('vocabulary'),'secondary'),button('先读一段示例',()=>{title.value=draft.title='月光图书馆';text.value=draft.text=example},'text-button'),button('生成我的混合阅读 →',()=>{const t=text.value;if(!t.trim()){toast('先粘贴一段故事，或试试示例');text.focus();return}if(allBooks().length>=30){toast('书库最多保存 30 篇，请先移除不需要的故事');return}const book={id:newId(),addedAt:Date.now(),page:0,title:title.value.trim()||'未命名故事',text:t};state.books.unshift(book);state.active=book.id;draft.title='';draft.text='';persist();original=false;navigate('reader')}));c.append(actions);main.append(c);file.onchange=async()=>{
    const item=file.files[0];
    if (!item || importing) return;
    importing=true;
    choose.disabled=true;
    choose.textContent='正在导入…';
    message.textContent=importMessage='正在读取文件和目录…';
    try {
      await shelfReady;
      if (allBooks().length>=30) throw new Error('书库最多保存 30 篇，请先移除不需要的故事。');
      const {pages,...data}=await importBook(item);
      const book={...data,id:newId(),addedAt:Date.now(),pageCount:pages.length,page:0,completed:false};
      try { await saveFile(book,pages); }
      catch { sessionPages.set(book.id,pages); }
      files.unshift(book);
      state.active=book.id;
      persist();
      original=false;
      importMessage='';
      if (page==='home') navigate('reader'); else render();
    } catch(error) {
      importMessage=error instanceof RangeError ? '文件结构或大小无法处理，请重新导出后再试。' : (error.message || '导入失败，请重新选择文件。');
    } finally {
      importing=false;
      choose.disabled=false;
      file.value='';
      if (page==='home') render();
    }
  };main.append(el('p','provider-note',`✧ 当前范围：${getRange(state.rangeId).name}。按词典局部替换，并非全文翻译；范围和替换强度可分别调整。`));if(current())main.append(button('继续阅读：'+current().title,()=>navigate('reader'),'secondary'))}
function reader() {
  const book = current();
  if (!book) { main.append(empty('还没有正在阅读的故事','导入喜欢的书籍，或从示例开始。')); return; }
  const {toc,pageCount} = layout(book);
  const index = bookPage(book);
  main.append(button('← 返回书库',()=>navigate('library'),'text-button view-back'));
  if (sessionPages.has(book.id)) main.append(el('p','storage-warning','浏览器未能缓存这本书，仅可在当前页面阅读。'));
  const tools = el('div','reader-tools');
  const range = el('input');
  range.type='range'; range.min=0; range.max=100; range.step=10; range.value=state.density;
  range.setAttribute('aria-label','词汇替换强度');
  const label=el('label'), output=el('span','',state.density+'%');
  label.append(document.createTextNode('替换强度 '),range,output);
  range.oninput=()=>{state.density=Number(range.value);output.textContent=state.density+'%';drawText()};
  range.onchange=persist;
  tools.append(button('词汇范围：'+getRange(state.rangeId).name+' →',()=>navigate('vocabulary'),'secondary'),
    label,button(original?'阅读混合文本':'查看原文',()=>{original=!original;render()},'secondary'));
  main.append(tools);
  const sheet=el('article','reader-page'), chapter=toc.findLast(item=>item.page<=index);
  const chapterLabel=el('label','chapter-picker');
  chapterLabel.append(el('span','','目录'));
  const select=el('select');
  select.setAttribute('aria-label','章节目录');
  for (const item of toc) {
    const opt=el('option','',item.title+' · 第 '+(item.page+1)+' 页');
    opt.value=String(item.page);
    select.append(opt);
  }
  select.value=String(chapter?.page ?? 0);
  select.onchange=()=>turn(Number(select.value));
  chapterLabel.append(select);
  sheet.append(el('h1','',book.title),chapterLabel,el('div','reader-status'),el('div','reader-text'));
  function turn(next) {
    if (next<0 || next>=pageCount || next===index) return;
    remember(book,{page:next});
    render();
    document.querySelector('.reader-page')?.scrollIntoView?.({block:'start'});
  }
  const end=el('div','page-navigation');
  const previous=button('上一页',()=>turn(index-1),'secondary');
  previous.disabled=index===0;
  const next=button('下一页',()=>turn(index+1),'secondary');
  next.disabled=index===pageCount-1;
  const position=el('span','page-position','第 '+(index+1)+' / '+pageCount+' 页');
  position.setAttribute('aria-live','polite');
  end.append(previous,position,next);
  sheet.append(end);
  if (index===pageCount-1) {
    const finish=button(book.completed?'已读完 ✓':'读完这一篇 ✓',()=>{
      if (book.completed) return;
      remember(book,{completed:true});
      state.reads++;persist();toast('已记下一篇阅读');render();
    },'text-button finish-book');
    finish.disabled=book.completed;
    sheet.append(finish);
  }
  main.append(sheet);
  drawText();
}

function drawText() {
  const book=current(), body=document.querySelector('.reader-text'), status=document.querySelector('.reader-status');
  if (!book || !body) return;
  const revision=++drawVersion;
  const scope=getRange(state.rangeId), density=state.density, mastered=[...state.mastered], showOriginal=original;
  const key=JSON.stringify([book.id,showOriginal,scope.id,density,mastered]);
  const data=layout(book), index=bookPage(book);
  if (key!==windowKey) {
    readingWindow?.stop();
    const convert=text=>showOriginal ? {text} : tokenize(text,scope.entries,density,mastered);
    const schedule=fn=>globalThis.requestIdleCallback ? requestIdleCallback(fn,{timeout:250}) : setTimeout(fn,16);
    const cancel=handle=>globalThis.cancelIdleCallback ? cancelIdleCallback(handle) : clearTimeout(handle);
    readingWindow=pageWindow(i=>{
      const localPages=data.pages || sessionPages.get(book.id);
      if (localPages) return convert(localPages[i]);
      return readFilePage(book.id,i).then(convert).catch(error=>({error:error.message}));
    },schedule,cancel);
    windowKey=key;
  }
  const result=readingWindow.show(index,showOriginal ? index+1 : data.pageCount);
  function paint(value) {
    if (revision!==drawVersion) return;
    body.replaceChildren();
    if (value.error) {
      status.textContent=value.error;
      windowKey='';
      body.append(button('重试读取',drawText,'secondary'));
      return;
    }
    if (showOriginal) {
      status.textContent='原文模式';
      body.textContent=value.text;
      return;
    }
    status.textContent=scope.name+' · 本页匹配 '+value.matched+' 处，实际替换 '+value.replaced+' 处';
    if (!value.matched) status.textContent+=' · 本页没有命中当前范围，可切换词汇范围。';
    else if (!value.replaced) status.textContent+=' · 当前强度和已掌握词设置下，未产生替换。';
    const nodes=value.tokens.map(token=>{
      if (token.type==='text') return document.createTextNode(token.text);
      const word=button(token.text,()=>openWord(token),'word');
      word.setAttribute('aria-label',token.text+'，查看词义');
      return word;
    });
    body.append(...nodes);
  }
  if (result instanceof Promise) {
    body.replaceChildren();
    status.textContent='正在读取本页…';
    result.then(paint);
  } else paint(result);
}
function openWord(t){selected=t;wordBody();if(!dialog.open)dialog.showModal()}function wordBody(){const body=document.querySelector('#word-body');body.replaceChildren(el('h2','word-target',selected.text),el('p','word-original','原词：'+selected.source),el('p','context','释义：'+selected.meaning),el('p','quiet','词典替换展示基本词义；句子语法与完整翻译未做调整。'));if(selected.pinyin)body.append(el('p','quiet','原词拼音：'+selected.pinyin));const actions=el('div','word-actions');actions.append(button(state.saved.includes(selected.source)?'✓ 已收藏 · 取消':'＋ 收藏到词汇口袋',()=>{toggle('saved',selected.source);wordBody()}),button(state.mastered.includes(selected.source)?'重新学习这个词':'我掌握了 ✓',()=>{toggle('mastered',selected.source);wordBody();if(page==='reader')drawText()},'secondary'));body.append(actions)}document.querySelector('#close-word').onclick=()=>{dialog.close();if(page!=='reader')render()};dialog.addEventListener('close',()=>{if(page!=='reader')render()});function toggle(key,value){if(state[key].includes(value))state[key]=state[key].filter(x=>x!==value);else state[key].push(value);persist()}
function library() {
  main.append(heading('属于你的故事书架','打开一本书，从上次停下的地方继续。'));
  if (!allBooks().length) {
    main.append(empty('书架还空着','粘贴一段小说，或导入一本书。'));
    return;
  }
  const list=el('div','book-list');
  for (const book of allBooks()) {
    const card=el('article','book-item'),meta=el('div');
    let info=book.format ? book.format+' · '+book.pageCount+' 页' : book.text.length.toLocaleString()+' 字符';
    info+=' · '+(book.completed?'已读完':book.page?'上次读到第 '+(book.page+1)+' 页':'待读');
    if (sessionPages.has(book.id)) info+=' · 仅当前页面';
    meta.append(el('h3','',book.title),el('p','',info));
    const actions=el('div','book-actions');
    actions.append(button(book.page?'继续阅读':'开始阅读 →',()=>{
      state.active=book.id;persist();original=false;navigate('reader');
    },'text-button'),button('移除',async()=>{
      if (!confirm('从本机书库移除「'+book.title+'」？')) return;
      if (book.format) {
        try { if (!sessionPages.has(book.id)) await removeFile(book.id); }
        catch { toast('移除失败，请重试');return; }
        sessionPages.delete(book.id);
        files=files.filter(item=>item.id!==book.id);
      } else state.books=state.books.filter(item=>item.id!==book.id);
      if (state.active===book.id) state.active=null;
      persist();render();
    },'text-button'));
    card.append(meta,actions);list.append(card);
  }
  main.append(list,el('p','provider-note','书库最多保存 30 篇。移除书籍或清理本站数据会清除对应的本机缓存。'));
}
function vocabulary() {
  const active = getRange(state.rangeId);
  main.append(button(vocabularyBack === 'reader' ? '← 返回阅读' : '← 返回上一页',
    () => navigate(vocabularyBack), 'text-button view-back'));
  main.append(heading('选一套词汇范围','选择后立即应用，并在当前浏览器记住你的选择。'));
  const grid = el('section', 'range-grid');
  grid.setAttribute('aria-label','词汇范围');
  for (const option of vocabularyRanges) {
    const card = el('article','range-card'+(option.id === active.id ? ' is-current' : ''));
    card.append(el('div','range-kicker',option.label),el('h3','',option.name),
      el('p','',option.description),el('p','range-count',option.wordCount.toLocaleString()+' 个英文词'));
    const pick = button(option.id === active.id ? '✓ 当前范围' : '使用'+option.name, () => {
      state.rangeId = option.id;
      persist();
      if (storageOk) toast('词汇范围：'+option.name);
      if (vocabularyBack === 'reader') original = false;
      navigate(vocabularyBack);
    }, option.id === active.id ? 'secondary' : 'primary');
    pick.setAttribute('aria-pressed',String(option.id===active.id));
    card.append(pick);grid.append(card);
  }
  main.append(grid);
  const note=el('p','provider-note','考试范围为社区词典的筛选子集，不是官方完整词表；同一单词可出现在多个范围。未命中的文字保持原样。');
  const source=el('a','','查看数据来源与许可');source.href='data/vocabulary-sources.txt';
  note.append(document.createTextNode(' '),source);main.append(note);
}

function saved(){main.append(heading('把新词装进口袋','收藏遇见的词，记住它在故事中出现的那一刻。'));if(!state.saved.length){main.append(empty('词汇口袋还空着','点击混合文本中的英文词，查看释义并收藏。'));return}for(const source of state.saved){const e=getEntry(source)||{source,target:source,meaning:source};const card=el('article','expression'),d=el('div');d.append(el('h3','',e.target),el('p','',`${source} · ${state.mastered.includes(source)?'已掌握':'学习中'}`));const actions=el('div','book-actions');actions.append(button('查看词义',()=>openWord({text:e.target,source:e.source,meaning:e.meaning,pinyin:e.pinyin}),'text-button'),button('取消收藏',()=>{toggle('saved',source);render()},'text-button'));card.append(d,actions);main.append(card)}}
function progress(){main.append(heading('故事读过，进步留下','用喜欢的内容，把语言学习变成生活的一部分。'));const grid=el('div','progress-grid');for(const [title,value,note] of [['读完的故事',state.reads+' 篇','每篇首次标记读完计入一次，重复阅读不重复累计。'],['收藏词汇',state.saved.length+' 个','收藏保存在当前浏览器的词汇口袋中。'],['已经掌握',state.mastered.length+' 个','已掌握词不会再被替换，给新词留一点空间。'],['当前词典',getRange(state.rangeId).name,'切换词汇范围不会删除收藏或已掌握记录。']]){const box=el('section','progress-box');box.append(el('h3','',title),el('strong','',value),el('p','',note));grid.append(box)}main.append(grid);if(state.mastered.length){const box=el('section','progress-box');box.style.marginTop='18px';box.append(el('h3','','已掌握的词（点击可恢复学习）'));for(const source of state.mastered)box.append(button(source+' ↺',()=>{toggle('mastered',source);render()},'text-button'));main.append(box)}}
const shelfReady = typeof indexedDB === 'undefined' ? Promise.resolve() : listFiles().then(books => {
  files = books;
  if (books.length && (page === 'home' || page === 'library' || page === 'reader')) render();
}).catch(() => {});
render();

