import test from 'node:test';
import assert from 'node:assert/strict';
import {routeFromHash,isDesktopReader,readingKeys} from '../dist/dual-ui.js';
test('reading links keep a known screen after reload without accepting unknown pages',()=>{
  assert.equal(routeFromHash('#reader'),'reader');
  assert.equal(routeFromHash('#saved'),'saved');
  assert.equal(routeFromHash('#missing'),'home');
  assert.equal(routeFromHash(undefined),'home');
});
test('the three-pane workspace is wide-only and does not replace immersive reading',()=>{
  assert.equal(isDesktopReader('reader',false,true),true);
  assert.equal(isDesktopReader('reader',false,false),false);
  assert.equal(isDesktopReader('reader',true,true),false);
  assert.equal(isDesktopReader('library',false,true),false);
});
test('reading shortcuts do not capture focus controls, modal shortcuts, or scroll mode',()=>{
  const keys=(event,ctx={})=>readingKeys(event,ctx);
  assert.equal(keys({key:'ArrowRight'}),'next');
  assert.equal(keys({key:'ArrowLeft'}),'previous');
  assert.equal(keys({key:'ArrowRight',target:{closest:()=>({})}}),null);
  assert.equal(keys({key:'ArrowRight',shiftKey:true}),null);
  assert.equal(keys({key:'ArrowRight'},{overlay:true}),null);
  assert.equal(keys({key:'ArrowLeft'},{scrolling:true}),null);
});