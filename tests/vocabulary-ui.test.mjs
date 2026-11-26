import test from 'node:test';
import assert from 'node:assert/strict';

// Minimal DOM harness: tests event wiring without requiring a browser or packages.
class Node {
  constructor(tag='',text=''){this.tag=tag;this.textContent=text;this.children=[];this.dataset={};this.attrs={};this.classList={add(){},remove(){},toggle(){}}}
  append(...nodes){this.children.push(...nodes)}
  replaceChildren(...nodes){this.children=nodes}
  setAttribute(key,value){this.attrs[key]=value}
  focus(){}
}
const all=(node,predicate)=>[...(predicate(node)?[node]:[]),...node.children.flatMap(child=>all(child,predicate))];
test('selection page works from home and reader, preserves a draft and shows the persisted scope after refresh',async()=>{
  let stored;
  const selectors = Object.fromEntries(['#main','#word-dialog','#close-word','#saved-count','#toast','.brand']
    .map(s=>[s,new Node()]));
  selectors['#word-dialog'].addEventListener=()=>{};
  const main=selectors['#main'];
  const nav = ['home','library','vocabulary','saved','progress'].map(page=>Object.assign(new Node('button'),{dataset:{page}}));
  globalThis.window={scrollTo(){}};
  globalThis.document={
    querySelector(s){return selectors[s]??all(main,n=>n.className===s.slice(1))[0]},
    querySelectorAll(){return nav},
    createElement:tag=>new Node(tag),
    createTextNode:t=>new Node('',t)
  };
  globalThis.localStorage={getItem:()=>stored??null,setItem:(_k,v)=>{stored=v}};
  const timers = globalThis.setTimeout;
  globalThis.setTimeout=(fn)=>{const id=timers(fn,0);id.unref();return id};
  try {
    await import('../dist/app.js?fresh=1');
    const click=(pattern)=>{const node=all(main,n=>n.tag==='button'&&pattern.test(n.textContent))[0];assert.ok(node,String(pattern));node.onclick()};
    const draft=()=>all(main,n=>n.tag==='textarea')[0];
    draft().value='博物馆和胰腺。';draft().oninput();
    click(/词汇范围：故事基础/);
    assert.equal(all(main,n=>n.className?.startsWith('range-card')).length,5);
    click(/使用托福/);
    assert.equal(draft().value,'博物馆和胰腺。');
    click(/生成我的混合阅读/);
    assert.match(document.querySelector('.reader-status').textContent,/托福/);
    const slider=all(main,n=>n.type==='range')[0];slider.value='100';slider.oninput();slider.onchange();
    assert.ok(all(main,n=>n.className==='word'&&n.textContent==='pancreas').length);
    click(/词汇范围：托福/);
    click(/使用大学英语四级/);
    assert.match(document.querySelector('.reader-status').textContent,/四级/);
    assert.ok(all(main,n=>n.className==='word'&&n.textContent==='museum').length);
    assert.ok(!all(main,n=>n.className==='word'&&n.textContent==='pancreas').length);
    await import('../dist/app.js?fresh=2');
    click(/继续阅读/);
    assert.match(document.querySelector('.reader-status').textContent,/四级/);
    assert.equal(JSON.parse(stored).books[0].text,'博物馆和胰腺。');
  } finally {globalThis.setTimeout=timers}
});
