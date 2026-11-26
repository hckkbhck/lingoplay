import test from 'node:test';
import assert from 'node:assert/strict';
import {tokenize} from '../dist/engine.js';
import {registerProvider,providers} from '../dist/providers.js';
import {load,save} from '../dist/store.js';
const dict=[{source:'图书馆',target:'library'},{source:'书',target:'book'},{source:'朋友',target:'friend'}];
const sourceText=result=>result.tokens.map(t=>t.type==='word'?t.source:t.text).join('');
test('longest match, single scan, and source preservation',()=>{
 const text='图书馆里，朋友读书。\n\n朋友说：<script>alert(1)</script>';
 const result=tokenize(text,dict,100);
 assert.equal(result.replaced,4);assert.equal(result.tokens.find(t=>t.type==='word').text,'library');assert.equal(sourceText(result),text);
 assert.equal(tokenize('书',[{source:'书',target:'朋友'},dict[2]],100).replaced,1);
});
test('density endpoints, deterministic output, and mastery suppression',()=>{
 const text='朋友'.repeat(100);
 assert.equal(tokenize(text,dict,0).replaced,0);assert.equal(tokenize(text,dict,100).replaced,100);
 assert.equal(tokenize(text,dict,30).replaced,30);assert.deepEqual(tokenize(text,dict,30),tokenize(text,dict,30));
 assert.equal(tokenize(text,dict,100,['朋友']).replaced,0);
 assert.deepEqual(tokenize('未命中',dict,100),{tokens:[{type:'text',text:'未命中'}],matched:0,replaced:0});
});
test('literal HTML and punctuation are retained as data',()=>{const text='<img src=x onerror=alert(1)>\n"书" & 朋友';assert.equal(sourceText(tokenize(text,dict,100)),text)});
test('dictionary provider registration has a callable contract',async()=>{const provider={id:'test',name:'test',async getDictionary(){return dict}};registerProvider(provider);assert.deepEqual(await providers.get('test').getDictionary(),dict);assert.throws(()=>registerProvider({id:'bad'}),TypeError);providers.delete('test')});
test('storage handles malformed and unavailable storage',()=>{
 for(const raw of ['null','[]','{','{"books":[null,{}],"density":500}']){globalThis.localStorage={getItem:()=>raw};assert.doesNotThrow(()=>load());assert.equal(load().books.length,0)}
 globalThis.localStorage={getItem(){throw Error('blocked')},setItem(){throw Error('full')}};assert.equal(load().density,30);assert.equal(save({}),false);
});
test('book completion is normalized and source whitespace survives roundtrip',()=>{
 const text='\n  图书馆\n\n';let stored='';
 globalThis.localStorage={getItem:()=>stored,setItem:(key,value)=>{stored=value}};
 save({books:[{id:'a',title:'Book',text,completed:'false'},{id:'b',title:'Read',text,completed:true}],saved:[],mastered:[],reads:1,density:30});
 const state=load();assert.equal(state.books[0].completed,false);assert.equal(state.books[1].completed,true);assert.equal(state.books[0].text,text);
});
