// Render nearby pages in both directions. Keep the visible line stationary
// when inserting/removing content above it or resolving an IndexedDB read.
export function continuousReader({viewport, list, start, count, makePage, onActive, offset=0}) {
  let active=start, live=true, frame=0, busy=false;
  const mounted=new Map();
  const top=()=>viewport.getBoundingClientRect().top;
  function preserve(fn) {
    const anchor=mounted.get(active), before=anchor?.getBoundingClientRect().top;
    fn();
    if (anchor?.isConnected) viewport.scrollTop+=anchor.getBoundingClientRect().top-before;
  }
  function request() {
    if (live && !frame) frame=requestAnimationFrame(update);
  }
  async function add(index, prepend=false) {
    const section=await makePage(index);
    if (!live) return;
    preserve(()=>{
      if (prepend) list.prepend(section); else list.append(section);
    });
    mounted.set(index,section);
  }
  function track() {
    const line=top()+2;
    let next=Number(list.firstElementChild.dataset.index);
    for (const piece of list.children) {
      if (piece.getBoundingClientRect().top>line) break;
      next=Number(piece.dataset.index);
    }
    if (next!==active) { active=next; onActive(active); }
  }
  async function update() {
    frame=0;
    if (busy || !live || !list.firstElementChild) return;
    track();
    busy=true;
    try {
      preserve(()=>{
        for (const [i,section] of mounted) {
          if (i<active-2 || i>active+4) {section.remove(); mounted.delete(i);}
        }
      });
      const first=Number(list.firstElementChild.dataset.index);
      const last=Number(list.lastElementChild.dataset.index);
      const height=viewport.clientHeight;
      if (first>0 && first>active-2 && viewport.scrollTop<height*.8) {
        await add(first-1,true);
        request();
      } else if (last+1<count && last<active+4 &&
          list.lastElementChild.getBoundingClientRect().bottom-top()<height*2) {
        await add(last+1);
        request();
      }
    } finally {busy=false;}
  }
  viewport.addEventListener('scroll',request,{passive:true});
  window.addEventListener('resize',request);
  add(start).then(()=>{
    if (!live) return;
    viewport.scrollTop=offset;
    request();
  });
  return {
    offset() { const node=mounted.get(active); return node ? Math.max(0,top()-node.getBoundingClientRect().top) : 0; },
    stop() {
      live=false; cancelAnimationFrame(frame);
      viewport.removeEventListener('scroll',request);
      window.removeEventListener('resize',request);
    }
  };
}

