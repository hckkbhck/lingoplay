import test from 'node:test';
import assert from 'node:assert/strict';
import {plainBook, pageWindow} from '../dist/book-pages.js';
import {importBook} from '../dist/book-import.js';

test('pagination retains the complete original and starts chapters on exact pages',()=>{
  const intro='  \r\n序章\r\n'+'朋友走过森林。'.repeat(550)+'\r\n';
  const ending='第二章 归来\r\n'+'🌙'.repeat(1200)+'\n ';
  const book=plainBook('长篇',intro+ending);
  assert.equal(book.pages.join(''),intro+ending);
  assert.deepEqual(book.toc.map(ch=>ch.title),['序章','第二章 归来']);
  assert.ok(book.pages[book.toc[1].page].startsWith('第二章'));
  assert.ok(book.pages.every(page=>page.isWellFormed() && page.length < 1200));
});

test('reading page 3 warms through 7, reuses overlapping pages and cancels old jumps',()=>{
  const pending=new Map(), visits=[];
  let id=0;
  const window=pageWindow(i=>{visits.push(i+1);return 'page '+(i+1)}, fn=>{pending.set(++id,fn);return id},key=>pending.delete(key));
  function flush(){while(pending.size){const [key,fn]=pending.entries().next().value;pending.delete(key);fn()}}
  assert.equal(window.show(0,40),'page 1');
  assert.deepEqual(visits,[1]);
  flush();
  window.show(2,40);flush();
  assert.deepEqual(visits,[1,2,3,4,5,6,7]);
  window.show(11,40);window.show(35,40);flush();
  assert.deepEqual(visits.slice(7),[12,36,37,38,39,40]);
  window.show(0,40);window.stop();flush();assert.equal(visits.at(-1),1);
});

test('plain file import handles BOMs, GBK text, markdown headings and empty files',async()=>{
  const file=(name,bytes)=>new File([bytes],name);
  const txt=await importBook(file('故事.txt',new Uint8Array([0xff,0xfe,0x66,0x4e])));
  assert.equal(txt.pages.join(''),'书');
  const gbk=await importBook(file('旧版.txt',new Uint8Array([0xd6,0xd0,0xce,0xc4])));
  assert.equal(gbk.pages.join(''),'中文');
  const md=await importBook(file('test.md','# 开始\n朋友\n## 结束\n书'));
  assert.deepEqual(md.toc,[{title:'开始',page:0},{title:'结束',page:1}]);
  await assert.rejects(importBook(file('empty.txt','\n ')),/没有可阅读/);
  await assert.rejects(importBook(file('broken.epub','bad')),/文件结构/);
});

