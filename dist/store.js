import { normalizeRange } from './providers.js';
const KEY='lingoplay-reader-v1';
export const blank=()=>({books:[],active:null,saved:[],mastered:[],density:30,reads:0,rangeId:normalizeRange()});
const strings=v=>Array.isArray(v)?[...new Set(v.filter(x=>typeof x==='string'&&x.length<=100))]:[];
export function load(){try{const v=JSON.parse(localStorage.getItem(KEY));if(!v||typeof v!=='object'||Array.isArray(v))return blank();const books=Array.isArray(v.books)?v.books.filter(b=>b&&typeof b.id==='string'&&typeof b.title==='string'&&typeof b.text==='string').slice(0,30).map(b=>({id:b.id,title:b.title.slice(0,100),text:b.text.slice(0,100000),completed:b.completed===true})):[];return {books,active:typeof v.active==='string'?v.active:null,saved:strings(v.saved),mastered:strings(v.mastered),density:Number.isFinite(v.density)?Math.min(100,Math.max(0,v.density)):30,rangeId:normalizeRange(v.rangeId),reads:Number.isFinite(v.reads)&&v.reads>=0?Math.floor(v.reads):0}}catch{return blank()}}
export function save(state){try{localStorage.setItem(KEY,JSON.stringify(state));return true}catch{return false}}
