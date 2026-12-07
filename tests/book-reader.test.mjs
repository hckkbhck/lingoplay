import test from 'node:test';
import assert from 'node:assert/strict';
import {plainBook, pageWindow} from '../dist/book-pages.js';
import {importBook} from '../dist/book-import.js';
import {upgradePages} from '../dist/chapters.js';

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


test('front contents are removed while the real preface, body and chapter boundaries survive',()=>{
  const body='序章\n她翻开了旧书。\n第一章 入城\n朋友，欢迎。\n第二章 归航\n海边的风。';
  const raw='目 录\n序章 …… 1\n第一章 入城 …… 3\n第二章 归航 …… 8\n'+body;
  const b=plainBook('长篇',raw);
  assert.equal(b.pages.join(''),body);
  assert.deepEqual(b.toc.map(x=>x.title),['序章','第一章 入城','第二章 归航']);
  assert.equal(plainBook('独立标题','目录\n').pages.join(''),'目录\n');
  const prose='序言\n我在目录里读到了这个名字。\n第一章 入城\n这是第一段正文。';
  assert.equal(plainBook('故事',prose).pages.join(''),prose);
});

test('legacy cached book removes contents pages and maps the prior bookmark to the same text',async()=>{
  const {upgradePages}=await import('../dist/chapters.js');
  const pages=['目录\n','第一章 风\n','第二章 雨\n','第一章 风\n风来了。\n','第二章 雨\n下雨了。'];
  const result=upgradePages(pages,pages.map((p,page)=>({title:p.split('\n')[0],page})));
  assert.deepEqual(result.pages,pages.slice(3));
  assert.deepEqual(result.pageMap,[0,0,0,0,1]);
  assert.deepEqual(result.toc,[{title:'第一章 风',page:0},{title:'第二章 雨',page:1}]);
  assert.equal(upgradePages(result.pages,result.toc),null);
});

test('ambiguous contents markers preserve every line in fresh imports and legacy caches',async()=>{
  const {upgradePages}=await import('../dist/chapters.js');
  const preface='自序\n甲。\n\n目录\n收下旧纸\n把它交还邻居\n我转身出了门。\n\n';
  const chapter='第一章 起身\n就这样出发了。';
  const text=preface+chapter;
  for (const ext of ['txt','md']) {
    const book=await importBook(new File([text],'测试.'+ext));
    assert.equal(book.pages.join(''),text);
    assert.ok(book.toc.some(item=>item.title==='第一章 起身'));
  }
  const pages=[preface,chapter];
  const toc=[{title:'目录',page:0},{title:'第一章 起身',page:1}];
  assert.equal(upgradePages(pages,toc),null);
  const misleading='目录\n返乡\n旧桥\n返乡\n这是完整正文。';
  assert.equal(plainBook('重复开头',misleading).pages.join(''),misleading);
});

test('printed contents stop before the first unnumbered line, including short prose',()=>{
  const body='返乡\r\n抬头看见远山\r\n\r\n第一章 起身\r\n有风。\r\n第二章 回家\r\n下雨了。';
  const printed='目录\r\n第一章 起身 …… 3\r\n第二章 回家 …… 8\r\n';
  assert.equal(plainBook('有题头',printed+body).pages.join(''),body);
  const noHeader=printed.slice('目录\r\n'.length);
  assert.equal(plainBook('无题头',noHeader+body).pages.join(''),body);
  const noBody=printed.trimEnd();
  assert.equal(plainBook('无正文证据',noBody).pages.join(''),noBody);
});

test('manual review is optional, previews whole lines, and preserves CRLF outside selection',async()=>{
  const text='序言\r\n目录\r\n归家\r\n柳树\r\n我推开门。\r\n第一章 开始\r\n正文。';
  const file=new File([text],'测试.txt');
  let seen=0;
  const kept=await importBook(file,{reviewContents:review=>{seen++;return null}});
  assert.equal(seen,1);
  assert.equal(kept.pages.join(''),text);
  const skipped=await importBook(file,{reviewContents:review=>{
    assert.ok(!review.preview.includes('\r'));
    assert.equal(review.select(0,review.preview.length),null);
    const range=review.select(review.preview.indexOf('目录')+1,review.preview.indexOf('柳树')+1);
    assert.equal(range.selected,'目录\r\n归家\r\n柳树\r\n');
    return range;
  }});
  assert.equal(skipped.pages.join(''),'序言\r\n我推开门。\r\n第一章 开始\r\n正文。');
  const indexedText='目录\n第一章 开始 …… 1\n第二章 结束 …… 3\n正文。';
  const flagged=await importBook(new File([indexedText],'目录.txt'),{reviewContents:review=>{
    assert.match(review.preview,/第二章 结束/);
    return null;
  }});
  assert.equal(flagged.pages.join(''),indexedText);
});

test('headerless dotted prose opens optional review and is retained unless confirmed',async()=>{
  const head='序章\r\n';
  const clues='门牌号……17\r\n信箱号……28\r\n';
  const body='她看着纸条，不知道是谁塞进了门缝。\r\n';
  const text=head+clues+body;
  const bytes=Buffer.concat([Buffer.from([0xff,0xfe]),Buffer.from(text,'utf16le')]);
  for (const ext of ['txt','md']) {
    const file=new File([bytes],`线索.${ext}`);
    let seen=0;
    const kept=await importBook(file,{reviewContents:review=>{
      seen++;
      assert.match(review.preview,/信箱号……28/);
      return null;
    }});
    assert.equal(seen,1);
    assert.equal(kept.pages.join(''),text);
    const confirmed=await importBook(file,{reviewContents:review=>{
      const selected=review.select(review.preview.indexOf('门牌号')+1,review.preview.indexOf('……28')+3);
      assert.equal(selected.selected,clues);
      return selected;
    }});
    assert.equal(confirmed.pages.join(''),head+body);
  }
  const oldPages=[text,'第2章 续读\n书签所在的正文。'];
  assert.equal(upgradePages(oldPages,[{title:'序章',page:0},{title:'第2章 续读',page:1}]),null);
});

test('an unlabelled mixed printed-looking run is not a confirmed index',()=>{
  const text='第1章 起点……1\n信箱号……28\n她捡起纸条。';
  assert.equal(plainBook('混合内容',text).pages.join(''),text);
});

test('clear printed contents still skip without manual review',async()=>{
  for (const index of ['第1章 起点……1\n第2章 归来……2\n','目录\n起点……1\n归来……2\n']) {
    const body='第1章 起点\n她捡起纸条。\n第2章 归来\n她回了家。';
    const file=new File([index+body],'目录.txt');
    const book=await importBook(file,{reviewContents:()=>assert.fail('clear printed index should not prompt')});
    assert.equal(book.pages.join(''),body);
  }
});

test('a genuine headed printed index does not absorb an adjacent printed-looking prose line',async()=>{
  const head='序章\r\n';
  const index='目录\r\n第一章 来信……1\r\n第二章 夜路……12\r\n';
  const body='钟楼停摆前的门牌号……17\r\n她拾起纸条。\r\n第一章 来信\r\n来了信。\r\n第二章 夜路\r\n她回了家。';
  const text=head+index+body;
  for (const ext of ['txt','md']) {
    const file=new File([text],'混合目录.'+ext);
    let asked=0;
    const kept=await importBook(file,{reviewContents:()=>{asked++;return null;}});
    assert.equal(asked,1);
    assert.equal(kept.pages.join(''),text);
    const skipped=await importBook(file,{reviewContents:review=>{
      const range=review.select(review.preview.indexOf('目录')+1,review.preview.indexOf('……12')+3);
      assert.equal(range.selected,index);
      return range;
    }});
    assert.equal(skipped.pages.join(''),head+body);
  }
  assert.equal(upgradePages([text,'第三章 续读\n这里是书签。'],[{title:'序章',page:0},{title:'第三章 续读',page:1}]),null);
});

test('an explicit contents label is not enough to skip uncorroborated custom dotted titles',async()=>{
  const text='序章\n目录\n门牌号……17\n信箱号……28\n她拾到纸条。\n第一章 来信\n她坐了下来。';
  const kept=await importBook(new File([text],'调查笔记.txt'),{reviewContents:review=>{
    assert.ok(review.preview.includes('门牌号……17'));
    return null;
  }});
  assert.equal(kept.pages.join(''),text);
  assert.equal(upgradePages([text],[]),null);
});

test('a printed index with custom titles corroborated by headings is still automatic',async()=>{
  const index='目录\n雨夜……1\n信箱……2\n';
  const body='# 雨夜\n正文在这里。\n# 信箱\n她拾起纸条。';
  const book=await importBook(new File([index+body],'已确认.md'),{reviewContents:()=>assert.fail('corroborated index should not prompt')});
  assert.equal(book.pages.join(''),body);
});

test('printed-looking preface headings survive after genuine chapter entries',async()=>{
  const entries='第一章 银灯……7\r\n第二章 北桥……12\r\n';
  const preface='前言：钥匙牌上的号码……17\r\n我把那串钥匙放回原处。\r\n';
  const chapters='第一章 银灯\r\n掌柜把钥匙收回袖中。\r\n第二章 北桥\r\n钟声在河岸响起。';
  for (const header of ['目录\r\n','']) {
    const index=header+entries;
    const text=index+preface+chapters;
    assert.equal(plainBook('粘贴',text).pages.join(''),text);
    for (const ext of ['txt','md']) {
      const file=new File([text],'序章.'+ext);
      let asked=0;
      const kept=await importBook(file,{reviewContents:()=>{asked++;return null;}});
      assert.equal(asked,1);
      assert.equal(kept.pages.join(''),text);
      const skipped=await importBook(file,{reviewContents:review=>{
        const selection=review.select(1,review.preview.indexOf('……12')+3);
        assert.equal(selection.selected,index);
        return selection;
      }});
      assert.equal(skipped.pages.join(''),preface+chapters);
    }
    assert.equal(upgradePages([text,'第三章 续读\n这里是书签。'],[{title:'第三章 续读',page:1}]),null);
    const positive=await importBook(new File([index+chapters],'对照.txt'),{reviewContents:()=>assert.fail('confirmed contents should skip automatically')});
    assert.equal(positive.pages.join(''),chapters);
  }
});

test('fenced examples are neither contents nor evidence for removal across text-reading paths',async()=>{
  const index='目录\n第一章 山路……3\n第二章 河岸……9\n';
  const body='第一章 山路\n样例第一段。\n第二章 河岸\n样例第二段。\n';
  const lead='# 导入说明\n下面是一段示例。\n';
  const rest='以上内容仅用于演示。\n';
  const backticks='`'.repeat(3), longer='`'.repeat(4);
  const fence=(code,delimiter='~~~')=>delimiter+'text\n'+code+delimiter+'\n';
  const cases=[
    {text:lead+fence(index+body,backticks)+rest,asks:0},
    {text:(lead+fence(index+body)+rest).replaceAll('\n','\r\n'),asks:0},
    {text:lead+backticks+'text\n'+index+body,asks:0},
    {text:lead+fence(backticks+'\n    '+longer+'\n'+index+body,longer)+rest,asks:0},
    {text:index+'序言\n先看看本书的排版示例。\n'+fence(body)+rest,asks:1},
    {text:'目录\n第一章 山路……3\n'+fence(body)+'第二章 河岸……9\n'+body,asks:1},
    {text:index+fence(body)+body+rest,expected:fence(body)+body+rest,asks:0},
  ];
  for (const {text,asks,expected=text} of cases) {
    for (const ext of ['txt','md']) {
      let asked=0;
      const book=await importBook(new File([text],'围栏样例.'+ext),{reviewContents:()=>{asked++;return null;}});
      assert.equal(book.pages.join(''),expected);
      assert.equal(asked,asks);
    }
    assert.equal(plainBook('粘贴示例',text).pages.join(''),expected);
    const split=text.indexOf('第一章 山路');
    const updated=upgradePages([text.slice(0,split),text.slice(split)],[{title:'正文',page:0}]);
    if (expected===text) assert.equal(updated,null);
    else assert.equal(updated.pages.join(''),expected);
  }
});

test('Markdown indentation protects literal examples, including legacy caches, without changing TXT',async()=>{
  const indexLines=['目录','第一章 观潮……10','第二章 石桥……20'];
  const body='# 第一章 观潮\n海浪越过了堤坝。\n# 第二章 石桥\n河水涨起来了。\n';
  for (const {prefix,ext,newline} of [
    {prefix:'    ',ext:'md',newline:'\n'},
    {prefix:'\t',ext:'markdown',newline:'\n'},
    {prefix:'  \t',ext:'md',newline:'\r\n'},
  ]) {
    const index=indexLines.map(line=>prefix+line+newline).join('');
    const plainIndex=indexLines.join(newline)+newline;
    const liveBody=body.replaceAll('\n',newline);
    const codeHeadings=liveBody.trimEnd().split(newline).map(line=>prefix+line).join(newline)+newline;
    for (const [text,asks,expected=text] of [
      [index+newline+liveBody,0],
      [plainIndex+newline+codeHeadings,1],
      [plainIndex+newline+codeHeadings+newline+liveBody,0,newline+codeHeadings+newline+liveBody],
    ]) {
      let asked=0;
      const file=new File([text],'缩进示例.'+ext);
      const book=await importBook(file,{reviewContents:()=>{asked++;return null;}});
      assert.equal(asked,asks);
      assert.equal(book.pages.join(''),expected);
      assert.equal((await importBook(file)).pages.join(''),expected);
      const pages=[text.slice(0,20),text.slice(20)];
      const result=upgradePages(pages,[{title:'正文',page:0}],book.format);
      if (expected===text) assert.equal(result,null);
      else assert.equal(result.pages.join(''),expected);
    }
    const txt=await importBook(new File([index+newline+liveBody],'缩进目录.txt'),{
      reviewContents:()=>assert.fail('A corroborated TXT directory should not require review')
    });
    assert.equal(txt.pages.join(''),newline+liveBody);
  }
});

test('unnumbered directory text needs actual headings rather than repeated prose',async()=>{
  const prefix='目录\r\n带上旧纸\r\n记得回家\r\n\r\n';
  const prose='带上旧纸\r\n有人从门外催我。\r\n记得回家\r\n母亲又嘱咐了一遍。\r\n';
  for (const ext of ['txt','md']) {
    const firstHeading=prose.replace('带上旧纸','# 带上旧纸');
    for(const body of [prose,firstHeading]) {
      const text=prefix+body, file=new File([text],'开头.'+ext);
      let asked=0;
      const keep=await importBook(file,{reviewContents:()=>{asked++;return null;}});
      assert.equal(keep.pages.join(''),text);
      assert.equal(asked,1);
      assert.equal((await importBook(file)).pages.join(''),text);
      assert.equal(upgradePages([prefix,body],[{title:'正文',page:1}],keep.format),null);
      const selected=await importBook(file,{reviewContents:review=>{
        const range=review.select(1,review.preview.indexOf('记得回家')+2);
        assert.equal(range.selected,prefix.slice(0,-2));
        return range;
      }});
      assert.equal(selected.pages.join(''),'\r\n'+body);
    }
    const proven=firstHeading.replace('记得回家','# 记得回家');
    const book=await importBook(new File([prefix+proven],'诗集.'+ext),{
      reviewContents:()=>assert.fail('Real ordered headings should still allow skipping')
    });
    assert.equal(book.pages.join(''),proven);
    assert.deepEqual(book.toc.map(ch=>ch.title),['带上旧纸','记得回家']);
  }
  const verse='目录\n雨夜\n晴天\n雨夜\n他轻声说。\n晴天\n清晨。';
  let asked=0;
  const book=await importBook(new File([verse],'诗集.txt'),{reviewContents:()=>{asked++;return null;}});
  assert.equal(asked,1);
  assert.equal(book.pages.join(''),verse);
});
