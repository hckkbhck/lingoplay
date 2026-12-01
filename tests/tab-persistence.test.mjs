import test from 'node:test';
import assert from 'node:assert/strict';
import * as storage from '../dist/store.js';

function setup(run) {
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  const data=new Map();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:key=>data.get(key)??null,
    setItem:(key,val)=>data.set(key,val)
  }});
  try {
    const start=storage.blank();
    start.active='story';
    start.books=[{id:'story',title:'Fixture',text:'First page\n\nSecond page',page:0,completed:false,addedAt:1}];
    storage.save(start);
    const tab=storage.createTabStore ?? (()=>{const state=storage.load();return {state,persist:()=>storage.save(state)}});
    run(tab,start);
  } finally {
    if(descriptor)Object.defineProperty(globalThis,'localStorage',descriptor);
    else delete globalThis.localStorage;
  }
}

for(const reversed of [false,true]) test('stale tabs preserve independent favorite and page writes: '+(reversed?'page first':'favorite first'),()=>setup(tab=>{
  const a=tab(),b=tab();
  const favorite=()=>{a.state.saved.push('night');assert.equal(a.persist(),true)};
  const turn=()=>{b.state.books[0].page=1;assert.equal(b.persist(),true)};
  if(reversed){turn();favorite()}else{favorite();turn()}
  const fresh=storage.load();
  assert.deepEqual(fresh.saved,['night']);
  assert.equal(fresh.books[0].page,1);
}));

test('an explicit favorite removal survives stale navigation; independent inserts survive too',()=>setup((tab,start)=>{
  start.saved=['night'];
  storage.save(start);
  const a=tab(),b=tab(),c=tab();
  a.state.saved=[];a.persist();
  b.state.saved.push('moon');b.persist();
  c.state.books[0].page=1;c.persist();
  assert.deepEqual(storage.load().saved,['moon']);
  assert.equal(storage.load().books[0].page,1);
}));

test('turning pages in a removed book does not recreate it',()=>setup(tab=>{
  const a=tab(),b=tab();
  a.state.books=[];a.state.active=null;a.persist();
  b.state.books[0].page=1;b.persist();
  assert.deepEqual(storage.load().books,[]);
  assert.equal(storage.load().active,null);
}));

test('tabs changing different books, preferences, and mastery retain both changes',()=>setup((tab,start)=>{
  start.books.push({...start.books[0],id:'other'});
  storage.save(start);
  const a=tab(),b=tab();
  a.state.books[0].page=3;a.state.density=90;a.persist();
  b.state.books[1].page=2;b.state.mastered.push('night');b.persist();
  const fresh=storage.load();
  assert.deepEqual(fresh.books.map(book=>book.page),[3,2]);
  assert.equal(fresh.density,90);
  assert.deepEqual(fresh.mastered,['night']);
}));