import test from 'node:test';
import assert from 'node:assert/strict';
import {vocabularyRanges, getRange, getEntry, providers} from '../dist/providers.js';
import {tokenize} from '../dist/engine.js';
import {load,save,blank} from '../dist/store.js';
import {examVocabulary} from '../dist/data/exam-vocabulary.js';

const normalizeOriginal = result => result.tokens.map(t => t.source ?? t.text).join('');
const targets = (text, scope) => tokenize(text, getRange(scope).entries, 100)
  .tokens.filter(t => t.type === 'word').map(t => t.text);

test('four packs contain valid canonical mappings and match their registration counts', async () => {
  assert.equal(new Set(examVocabulary.map(r => r[0])).size, examVocabulary.length);
  for (const [source, target, mask, pinyin, alternatives] of examVocabulary) {
    assert.match(source, /^[\p{Script=Han}]{2,5}$/u);
    assert.match(target, /^[a-z][a-z-]+$/);
    assert.ok(Number.isInteger(mask) && mask >= 1 && mask <= 15 && pinyin && Array.isArray(alternatives));
    assert.equal(getEntry(source).target,target);
  }
  assert.equal(getEntry('火星'),undefined);
  assert.equal(vocabularyRanges.length,5);
  for (const pack of vocabularyRanges) {
    assert.equal(pack.entries, await providers.get(pack.id).getDictionary());
    assert.equal(pack.wordCount, new Set(pack.entries.map(e => e.target)).size);
    if (pack.bit) assert.ok(pack.wordCount >= 1000);
  }
});

test('range selection visibly changes eligible replacements without editing source', () => {
  const text = '博物馆里有一只蝴蝶。研究涉及光谱和胰腺。';
  assert.ok(!targets(text,'local-zh-en').includes('museum'));
  assert.ok(targets(text,'cet4').includes('museum'));
  assert.ok(!targets(text,'cet4').includes('spectrum'));
  assert.ok(targets(text,'cet6').includes('spectrum'));
  assert.ok(targets(text,'ielts').includes('butterfly'));
  assert.ok(targets(text,'toefl').includes('pancreas'));
  for (const pack of vocabularyRanges) {
    assert.equal(normalizeOriginal(tokenize(text, pack.entries, 100)), text);
    assert.equal(tokenize(text,pack.entries,0).replaced,0);
    assert.ok(!tokenize(text,pack.entries,100,['博物馆']).tokens.some(r=>r.source==='博物馆'));
  }
});

test('exam matching respects Chinese segment boundaries', () => {
  const entries = [{source:'海大',target:'mismatch',wholeWord:true},{source:'大学',target:'university',wholeWord:true}];
  const result = tokenize('上海大学',entries,100);
  assert.equal(normalizeOriginal(result),'上海大学');
  assert.ok(!result.tokens.some(r=>r.text==='mismatch'));
});

test('range persists while old and corrupted state fall back without losing existing data', () => {
  let stored = '';
  globalThis.localStorage = {getItem:()=>stored,setItem:(_key,value)=>{stored=value}};
  const original = {...blank(), rangeId:'ielts', density:50, saved:['博物馆'],
    mastered:['蝴蝶'],books:[{id:'book',title:'Example',text:'博物馆与蝴蝶。'}]};
  save(original);
  const restored = load();
  assert.equal(restored.rangeId,'ielts');
  assert.equal(restored.density,50);
  assert.equal(restored.books[0].text, original.books[0].text);
  assert.deepEqual(restored.saved, original.saved);
  assert.deepEqual(restored.mastered, original.mastered);
  for (const rangeId of ['unknown',undefined,null]) {
    stored = JSON.stringify({...original,rangeId});
    assert.equal(load().rangeId,'local-zh-en');
    assert.deepEqual(load().saved,original.saved);
  }
});
