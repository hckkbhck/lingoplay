import {contentsReview} from './contents-review.js';
import {openArchive} from './book-archive.js';
import {appendSection, headingLabel, lineHeadings, newBook, plainBook} from './book-pages.js';

export const acceptedFiles = '.txt,.epub,.md,.markdown,.html,.htm,.docx';
const elements = (node, tag) => Array.from(node?.getElementsByTagNameNS('*', tag) ?? []);
const first = (node, tag) => node?.getElementsByTagNameNS('*', tag)[0];
const clean = text => (text ?? '').trim().replace(/\s+/g, ' ').slice(0, 160);

function decode(bytes, plain = false) {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  try { return new TextDecoder('utf-8', {fatal:true}).decode(bytes); }
  catch {
    if (plain) return new TextDecoder('gb18030').decode(bytes);
    throw new Error('书籍内的文本编码无法识别，请导出为 UTF-8。');
  }
}

function xml(bytes) {
  const doc = new DOMParser().parseFromString(decode(bytes).replace(/&nbsp;/g,'&#160;'), 'application/xml');
  if (first(doc, 'parsererror')) throw new Error('书籍内部文档格式有误，或正文受加密保护。');
  return doc;
}

// Parse HTML inside a disconnected template. Imported nodes never enter the live page.
function htmlBody(text) {
  const doc = document.implementation.createHTMLDocument('');
  const template = doc.createElement('template');
  template.innerHTML = text;
  return template.content;
}

const omit = new Set(['script','style','head','title','template','iframe','object','embed','svg','math','noscript','nav','link','rt','rp']);
const blocks = new Set(['p','div','section','article','header','footer','li','blockquote','pre','tr','dt','dd','h1','h2','h3','h4','h5','h6']);

function extractBody(root, anchors = new Map(), contentsIds = new Set()) {
  const parts = [], headings = [], targets = [];
  let length = 0;
  function add(value) {
    if (!value) return;
    parts.push(value);
    length += value.length;
  }
  function newline() {
    if (length && !parts.at(-1).endsWith('\n')) add('\n');
  }
  function visit(node, pre = false) {
    if (node.nodeType === 3 || node.nodeType === 4) {
      let value = node.nodeValue;
      if (!pre) {
        value = value.replace(/[\t\r\n ]+/g, ' ');
        if (!length || /[\n ]$/.test(parts.at(-1))) value = value.replace(/^ /,'');
      }
      add(value);
      return;
    }
    const tag = node.localName?.toLowerCase();
    if (omit.has(tag) || node.hasAttribute?.('hidden') || node.getAttribute?.('aria-hidden') === 'true') return;
    const kind=node.getAttribute?.('epub:type') || node.getAttributeNS?.('http://www.idpf.org/2007/ops','type') || '';
    if (kind.split(/\s+/).includes('toc') || node.getAttribute?.('role')==='doc-toc') return;
    const id = node.getAttribute?.('id') || node.getAttribute?.('name');
    if (contentsIds.has(id) && /^(section|div|ol|ul|article)$/.test(tag)) return;
    if (blocks.has(tag)) newline();
    if (id && anchors.has(id)) targets.push({offset:length, title:anchors.get(id)});
    if (/^h[1-6]$/.test(tag)) {
      const title = clean(node.textContent);
      if (title) headings.push({offset:length, title});
    }
    if (tag === 'br') add('\n');
    for (const child of node.childNodes) visit(child, pre || tag === 'pre');
    if (blocks.has(tag)) newline();
  }
  visit(root);
  return {text:parts.join(''), headings, targets};
}

function linkedContents(root) {
  const links=Array.from(root.querySelectorAll('a[href]'));
  if (links.length<2) return false;
  const content=root.cloneNode(true);
  for (const node of content.querySelectorAll('a,nav,script,style,head,title')) node.remove();
  const residue=content.textContent.replace(/(?:目录|目次|table of contents|contents)/gi,'').replace(/[\s\d.·…．、-]+/g,'');
  return residue.length===0;
}

function localTarget(base, ref) {
  if (!ref || /^(?:[a-z][\w+.-]*:|\/\/)/i.test(ref)) return null;
  try {
    const basePath = base.split('/').map(encodeURIComponent).join('/');
    const url = new URL(ref, 'https://book.invalid/' + basePath);
    if (url.origin !== 'https://book.invalid') return null;
    return {path:decodeURIComponent(url.pathname.slice(1)), id:decodeURIComponent(url.hash.slice(1))};
  } catch { return null; }
}

async function epubBook(archive, title) {
  const container = xml(await archive.read('META-INF/container.xml'));
  const packagePath = first(container, 'rootfile')?.getAttribute('full-path');
  const doc = xml(await archive.read(packagePath));
  const book = newBook(clean(first(first(doc, 'metadata'), 'title')?.textContent) || title, 'EPUB');
  const manifest = new Map();
  for (const item of elements(first(doc, 'manifest'), 'item')) {
    const target = localTarget(packagePath, item.getAttribute('href'));
    if (target) manifest.set(item.getAttribute('id'), {path:target.path, type:item.getAttribute('media-type'),
      nav:(item.getAttribute('properties') || '').split(/\s+/).includes('nav')});
  }
  const spine = first(doc, 'spine');
  const toc = new Map();
  function link(base, ref, label) {
    const target = localTarget(base, ref);
    if (!target || !label) return;
    if (!toc.has(target.path)) toc.set(target.path, new Map());
    const anchors = toc.get(target.path);
    if (!anchors.has(target.id)) anchors.set(target.id, label);
  }
  const nav = [...manifest.values()].find(item => item.nav);
  const ncx = manifest.get(spine?.getAttribute('toc')) || [...manifest.values()].find(i => i.type === 'application/x-dtbncx+xml');
  if (nav && archive.has(nav.path)) {
    const navDoc = xml(await archive.read(nav.path));
    const contents = elements(navDoc, 'nav').find(n => (n.getAttribute('epub:type') || n.getAttributeNS('http://www.idpf.org/2007/ops','type') || '').split(/\s+/).includes('toc') || n.getAttribute('role') === 'doc-toc');
    for (const a of elements(contents, 'a')) link(nav.path, a.getAttribute('href'), clean(a.textContent));
  }
  if (!toc.size && ncx && archive.has(ncx.path)) {
    const ncxDoc = xml(await archive.read(ncx.path));
    for (const point of elements(ncxDoc, 'navPoint')) {
      link(ncx.path, first(point,'content')?.getAttribute('src'), clean(first(point,'navLabel')?.textContent));
    }
  }
  const contentsRefs = elements(first(doc,'guide'),'reference')
    .filter(ref=>(ref.getAttribute('type') || '').toLowerCase()==='toc')
    .map(ref=>localTarget(packagePath,ref.getAttribute('href'))).filter(Boolean);
  const items = elements(spine, 'itemref');
  for (const ref of items) {
    const item = manifest.get(ref.getAttribute('idref'));
    if (!item || !['application/xhtml+xml','text/html'].includes(item.type)) continue;
    const refs = contentsRefs.filter(ref=>ref.path===item.path);
    const anchors = toc.get(item.path);
    if (refs.some(ref=>!ref.id) && ![...(anchors?.keys() || [])].some(Boolean)) continue;
    const bytes = await archive.read(item.path);
    const root = item.type === 'text/html' ? htmlBody(decode(bytes)) : first(xml(bytes), 'body');
    if (!root) continue;
    const contentsCandidate=!book.pages.length || refs.length || /(?:toc|contents|目录)/i.test(item.path) ||
      /^(?:目\s*录|Contents|Table of Contents)$/i.test(clean(root.querySelector('h1,h2,h3')?.textContent));
    if (contentsCandidate && linkedContents(root)) continue;
    const {text, headings, targets} = extractBody(root, anchors, new Set(refs.map(ref=>ref.id)));
    const title = anchors?.get('') || headings[0]?.title || '第 ' + (book.toc.length + 1) + ' 节';
    if (anchors?.has('') && (!targets.length || text.slice(0,targets[0].offset).trim())) targets.unshift({offset:0,title});
    const markers=targets.length ? targets : headings.length ? headings : lineHeadings(text);
    appendSection(book, text, markers, title);
  }
  return book;
}

async function wordBook(archive, title) {
  const doc = xml(await archive.read('word/document.xml'));
  const styles=new Map();
  if (archive.has('word/styles.xml')) {
    for (const style of elements(xml(await archive.read('word/styles.xml')),'style')) {
      const id=style.getAttribute('w:styleId');
      const name=first(style,'name')?.getAttribute('w:val') || id;
      const level=Number(first(style,'outlineLvl')?.getAttribute('w:val') ?? 9);
      styles.set(id,{name,heading:level>=0 && level<9});
    }
  }
  const lines = [], headings = [];
  let offset = 0;
  let fieldDepth = 0, tocDepth = 0;
  for (const p of elements(doc,'p')) {
    const style = first(p,'pStyle')?.getAttribute('w:val') || '';
    const namedStyle=styles.get(style);
    const name=namedStyle?.name || style;
    let inToc = tocDepth > 0 || /^(?:toc|目录)\s*(?:[1-9]|heading|标题)?$/i.test(name);
    for (let node=p.parentElement; node && !inToc; node=node.parentElement) {
      if (node.localName==='sdt') inToc=/table of contents|目录/i.test(first(first(node,'sdtPr'),'docPartGallery')?.getAttribute('w:val') || '');
    }
    const parts = [];
    for (const node of p.getElementsByTagName('*')) {
      if (node.localName==='fldChar') {
        const type=node.getAttribute('w:fldCharType');
        if (type==='begin') fieldDepth++;
        if (type==='end') {
          if (fieldDepth===tocDepth) tocDepth=0;
          fieldDepth=Math.max(0,fieldDepth-1);
        }
      }
      if ((node.localName==='instrText' && /^\s*TOC\b/i.test(node.textContent)) ||
          (node.localName==='fldSimple' && /^\s*TOC\b/i.test(node.getAttribute('w:instr') || ''))) {
        inToc=true;
        if (node.localName==='instrText') tocDepth=fieldDepth;
      }
      if (node.localName === 't') parts.push(node.textContent);
      else if (node.localName === 'tab') parts.push('\t');
      else if (node.localName === 'br' || node.localName === 'cr') parts.push('\n');
    }
    if (inToc) continue;
    const line = parts.join('');
    const level=Number(first(p,'outlineLvl')?.getAttribute('w:val') ?? 9);
    const heading=/^(heading|标题)\s*[1-9]$/i.test(name) || namedStyle?.heading || (level>=0 && level<9);
    const label = heading ? clean(line) : headingLabel(line);
    if (label) headings.push({offset, title:label});
    lines.push(line);
    offset += line.length + 1;
  }
  const book = newBook(title, 'DOCX');
  appendSection(book, lines.join('\n'), headings);
  return book;
}

export async function importBook(file, {reviewContents}={}) {
  const ext = file.name.split('.').pop().toLowerCase();
  if (!acceptedFiles.split(',').includes('.'+ext)) throw new Error('请选择 TXT、EPUB、Markdown、HTML 或 DOCX 文件。');
  if (!file.size) throw new Error('文件是空的，请选择含有正文的文件。');
  if (file.size > 32 * 1024 * 1024) throw new Error('单个文件最大 32 MB，请分册导入。');
  const title = file.name.replace(/\.[^.]+$/, '').slice(0,100) || '未命名故事';
  const buffer = await file.arrayBuffer();
  let book;
  if (ext === 'epub' || ext === 'docx') {
    const archive = openArchive(buffer);
    book = ext === 'epub' ? await epubBook(archive,title) : await wordBook(archive,title);
  } else {
    const source = decode(new Uint8Array(buffer), true);
    if (source.includes('\0')) throw new Error('无法识别为文本，请检查文件格式或另存为 UTF-8。');
    if (ext === 'html' || ext === 'htm') {
      const {text, headings} = extractBody(htmlBody(source));
      book = newBook(title, 'HTML');
      appendSection(book,text,headings.length ? headings : lineHeadings(text));
    } else {
      const format=ext==='txt'?'TXT':'Markdown';
      const review=reviewContents && contentsReview(source,format);
      const selection=review ? await reviewContents(review) : null;
      const text=selection ? source.slice(0,selection.start)+source.slice(selection.end) : source;
      book=plainBook(title,text,format,Boolean(review));
    }
  }
  if (!book.pages.length) throw new Error('没有可阅读的文字，请选择含有文字正文的文件。');
  return book;
}

