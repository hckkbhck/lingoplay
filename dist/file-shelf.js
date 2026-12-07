import {upgradePages} from './chapters.js';

let connection;
function database() {
  if (!connection) connection = new Promise((resolve, reject) => {
    const request = indexedDB.open('lingoplay-file-shelf', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('books', {keyPath:'id'});
      request.result.createObjectStore('pages');
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); connection = null; };
      resolve(db);
    };
    request.onerror = () => reject(request.error);
  }).catch(error => { connection = null; throw error; });
  return connection;
}

async function transaction(stores, mode, action) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, mode);
    let result;
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(tx.error || new Error('本机书库操作中断。'));
    try { action(tx, value => { result = value; }); }
    catch (error) { tx.abort(); reject(error); }
  });
}

export function listFiles() {
  return transaction(['books'],'readonly',(tx, done) => {
    tx.objectStore('books').getAll().onsuccess = event => done(event.target.result);
  });
}

export function saveFile(book, pages) {
  return transaction(['books','pages'],'readwrite',tx => {
    tx.objectStore('books').add(book);
    const store = tx.objectStore('pages');
    pages.forEach((text, index) => store.add(text,[book.id,index]));
  });
}

export function readFilePage(id, index) {
  return transaction(['pages'],'readonly',(tx, done) => {
    tx.objectStore('pages').get([id,index]).onsuccess = event => done(event.target.result);
  }).then(text => {
    if (typeof text !== 'string') throw new Error('找不到这一页，请重新导入文件。');
    return text;
  });
}

export function updateFile(id, changes) {
  return transaction(['books'],'readwrite',tx => {
    const store = tx.objectStore('books');
    store.get(id).onsuccess = event => {
      if (event.target.result) store.put({...event.target.result, ...changes});
    };
  });
}

export function removeFile(id) {
  return transaction(['books','pages'],'readwrite',tx => {
    tx.objectStore('books').delete(id);
    tx.objectStore('pages').delete(IDBKeyRange.bound([id,0],[id,Number.MAX_SAFE_INTEGER]));
  });
}

// Only upgrade a legacy book when it is opened. Content, TOC and the translated
// bookmark change together, including when a second tab opens the same book.
export function upgradeFile(id) {
  return transaction(['books','pages'],'readwrite',(tx, done)=>{
    const books=tx.objectStore('books'), pages=tx.objectStore('pages');
    books.get(id).onsuccess=event=>{
      const meta=event.target.result;
      if (!meta || meta.readerLayout===2) { done(meta); return; }
      const keys=IDBKeyRange.bound([id,0],[id,Number.MAX_SAFE_INTEGER]);
      pages.getAll(keys).onsuccess=event=>{
        const result=upgradePages(event.target.result,meta.toc,meta.format);
        if (result) {
          pages.delete(keys);
          result.pages.forEach((text,i)=>pages.put(text,[id,i]));
          meta.toc=result.toc;
          meta.pageCount=result.pages.length;
          meta.page=Math.min(result.pageMap[meta.page] ?? 0,meta.pageCount-1);
          meta.charCount=result.pages.reduce((sum,text)=>sum+text.length,0);
        }
        meta.readerLayout=2;
        books.put(meta);
        done(meta);
      };
    };
  });
}

