import { normalizeRange } from './providers.js';
const KEY='lingoplay-reader-v1';
export const blank=()=>({books:[],active:null,saved:[],mastered:[],density:30,reads:0,immersive:false,turnMode:'paged',rangeId:normalizeRange()});
const strings=v=>Array.isArray(v)?[...new Set(v.filter(x=>typeof x==='string'&&x.length<=100))]:[];
function decode(raw){try{const v=JSON.parse(raw);if(!v||typeof v!=='object'||Array.isArray(v))return blank();const books=Array.isArray(v.books)?v.books.filter(b=>b&&typeof b.id==='string'&&typeof b.title==='string'&&typeof b.text==='string').slice(0,30).map(b=>({id:b.id,title:b.title.slice(0,100),text:b.text.slice(0,100000),completed:b.completed===true,page:Number.isSafeInteger(b.page)&&b.page>=0?b.page:0,addedAt:Number.isFinite(b.addedAt)?b.addedAt:0})):[];return {books,immersive:v.immersive===true,turnMode:v.turnMode==='scroll'?'scroll':'paged',active:typeof v.active==='string'?v.active:null,saved:strings(v.saved),mastered:strings(v.mastered),density:Number.isFinite(v.density)?Math.min(100,Math.max(0,v.density)):30,rangeId:normalizeRange(v.rangeId),reads:Number.isFinite(v.reads)&&v.reads>=0?Math.floor(v.reads):0}}catch{return blank()}}
export function load(){try{return decode(localStorage.getItem(KEY))}catch{return blank()}}
export function save(state){try{localStorage.setItem(KEY,JSON.stringify(state));return true}catch{return false}}


const settings=['active','density','immersive','turnMode','rangeId'];
function copyState(state) {
  return {...state,books:state.books.map(book=>({...book})),saved:[...state.saved],mastered:[...state.mastered]};
}
function mergeWords(baseline, changed, latest) {
  const before=new Set(baseline), after=new Set(changed);
  const removed=new Set(baseline.filter(word=>!after.has(word)));
  return [...new Set([...latest.filter(word=>!removed.has(word)),...changed.filter(word=>!before.has(word))])];
}

function mergeBooks(baseline, changed, latest) {
  const before=new Map(baseline.map(book=>[book.id,book]));
  const after=new Map(changed.map(book=>[book.id,book]));
  const additions=changed.filter(book=>!before.has(book.id));
  const added=new Set(additions.map(book=>book.id));
  const retained=latest.filter(book=>!added.has(book.id) && (!before.has(book.id) || after.has(book.id)));
  return [...additions,...retained.map(book=>{
    const old=before.get(book.id), next=after.get(book.id);
    if(!old||!next)return book;
    const updated={...book};
    for(const name of ['title','text','page','completed','addedAt']) {
      if(next[name]!==old[name]) updated[name]=next[name];
    }
    return updated;
  })];
}

/** Keep each open tab's baseline separate from its mutable view. Only write
 *  that tab's changes over the latest persisted data. Do not adopt the merged
 *  copy as the tab baseline; the on-screen reader still holds its own objects. */
export function createTabStore() {
  const state=load();
  let baseline=copyState(state);
  return {state,persist() {
    try {
      // A denied storage read must not be mistaken for an empty library.
      const raw=localStorage.getItem(KEY);
      const latest=decode(raw);
      const next={...latest};
      for(const name of settings) {
        if(state[name]!==baseline[name]) next[name]=state[name];
      }
      next.saved=mergeWords(baseline.saved,state.saved,latest.saved);
      next.mastered=mergeWords(baseline.mastered,state.mastered,latest.mastered);
      next.books=mergeBooks(baseline.books,state.books,latest.books);
      if(baseline.books.some(book=>book.id===next.active) && !next.books.some(book=>book.id===next.active)) next.active=null;
      if(state.reads!==baseline.reads) {
        // Avoid counting the same pasted story twice if two tabs complete it.
        const existing=new Map(latest.books.map(book=>[book.id,book]));
        const before=new Map(baseline.books.map(book=>[book.id,book]));
        const overlaps=state.books.filter(book=>book.completed && !before.get(book.id)?.completed && existing.get(book.id)?.completed).length;
        next.reads=latest.reads+Math.max(0,state.reads-baseline.reads-overlaps);
      }
      if(!save(next))return false;
      baseline=copyState(state);
      return true;
    } catch {return false;}
  }};
}
