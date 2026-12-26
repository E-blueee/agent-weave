// Load the pinned desktop parser and React in a disposable DOM. No T3 profile.
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {JSDOM}=require(process.env.JSDOM);
const {window:w}=new JSDOM('<main></main><section></section>',{url:'https://example.invalid',pretendToBeVisual:true});
for(const key of ['window','document','localStorage','HTMLElement','Element','Node','SVGElement','MutationObserver','getComputedStyle','location','CustomEvent','AbortController','NodeFilter','requestAnimationFrame','cancelAnimationFrame','self'])global[key]=w[key];
global.ResizeObserver=class{observe(){}disconnect(){}};
w.matchMedia=global.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
w.awWorkspaceLanguage=()=> 'zh-CN';
const load=name=>import(pathToFileURL(path.join(process.argv[2],name)).href);
const select=s=>document.querySelector(s);
const until=async fn=>{
 for(let n=0;n<150;n++){if(fn())return;await new Promise(resolve=>setTimeout(resolve,15))}
 throw Error('timeout '+fn);
};
async function run(){
 const {Jm:at,km:gt,qm:bt,Qm:st}=await load('collapsible-DDFZ63O2.js');
 const {gR,lR}=await load('diffRendering-DymrpUg7.js');
 const X=gR(),app=lR().createRoot(select('main'));
 const fi={},ui={footnotes:'omit-seeded'},li={footnotes:'omit'};
 const awMdLabel=(zh,en)=>w.awWorkspaceLanguage()==='zh-CN'?zh:en;
 const [Outline,read]=eval(readFileSync('common/shared/outline.js','utf8')+'\n[TmOutline,tmOutlineRows]');
 const src='# 文档\n\n## **同名**\n\n~~~md\n# ignore\n~~~\n\n## 同名\n\n说明\n----\n\n### $x^2$\n\n'+
   'ordinary paragraph\n\n'.repeat(1600)+'###### [终点](https://example.invalid)';
 const md=at(src);
 const rows=md.chunks.flatMap((chunk,i)=>read(chunk,i,md.definitions,md.footnotes,true));
 assert.deepEqual(rows.map(r=>r.title),['文档','同名','同名','说明','x^2','终点']);
 assert.equal(rows.at(-1).level,6);
 assert.ok(rows.at(-1).index>0);
 assert.deepEqual(read({text:'# '+ 'x'.repeat(131072)},0,'',null,true),[]);
 let start=0,landed=-1;
 const root={current:select('section')};
 w.HTMLElement.prototype.scrollIntoView=function(){if(this.matches('h1,h2,h3,h4,h5,h6'))landed=Number(this.dataset.heading)};
 const list={current:{getState:()=>({start}),async scrollToIndex({index}){
   start=index;
   root.current.replaceChildren();
   const d=document.createElement('div');d.dataset.markdownFindRow=index;
   rows.forEach((row,i)=>{
    if(row.index!==index)return;
    const h=document.createElement('h'+row.level);h.dataset.heading=i;h.textContent=row.title;d.append(h)
   });
   root.current.append(d)
 }}};
 const render=value=>app.render(X.createElement(Outline,{root,list,...value,math:true}));
 render(md);
 await until(()=>select('.tm-contents'));
 select('.tm-contents').click();
 await until(()=>select('.tm-section'));
 const choices=Array.from(document.querySelectorAll('.tm-section'));
 assert.equal(choices.length,6);
 choices[2].click();
 await until(()=>landed===2&&!select('.tm-section'));
 select('.tm-contents').click();
 await until(()=>select('input'));
 const field=select('input');
 Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype,'value').set.call(field,'终点');
 field.dispatchEvent(new w.Event('input',{bubbles:true}));
 await until(()=>document.querySelectorAll('.tm-section').length===1);
 field.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
 await until(()=>landed===5&&select('[title="下一节"]').disabled);
 assert.equal(start,rows.at(-1).index);
 select('[title="上一节"]').click();
 await until(()=>landed===4);
 select('.tm-contents').click();
 await until(()=>select('input'));
 select('input').dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
 await until(()=>!select('input'));
 app.render(X.createElement(Outline,{root,list,...md,math:true,line:src.split('\n').length,request:77}));
 await until(()=>start===rows.at(-1).index);
 render(at('no headings'));
 await until(()=>!select('.tm-outline'));
 w.awWorkspaceLanguage=()=> 'en';
 render(at('# Changed'));
 await until(()=>select('[title="Previous section"]'));
 assert.equal(select('strong').textContent,'Contents');
 await require('./desktop_panels.cjs')(w,X,app);
 app.unmount();w.close();
 console.log('PASS rendered Markdown outline, duplicate headings, math, search, virtual navigation, edits and locale');
}
run().then(()=>process.exit(0),err=>{console.error(err.stack);process.exit(1)});
