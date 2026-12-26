const {JSDOM}=require(process.argv[2]||'jsdom');
const fs=require('node:fs'),assert=require('node:assert/strict');
const source=fs.readFileSync("common/services/monitor-v6-c81bee4b.js","utf8");
assert.ok(source.includes('/*TP_DESKTOP_TOOLS*/') && !source.includes('function toc('));
const {window:w}=new JSDOM('<div id="rxDetached"></div>',{runScripts:'outside-only',pretendToBeVisual:true});
const d=w.document;
const rows=[0,1,2,3,4].map(i=>({title:'Demo '+i,family:'Group',short:i===3,unknown:i===4,star:false,seen:1720000000+i,record:String(i),sig:'ok',metrics:['loss','lr']}));
const settle=()=>new Promise(r=>setTimeout(r,25));
w.ResizeObserver=class{observe(){}disconnect(){}};
w.HTMLElement.prototype.scrollIntoView=()=>{};
Object.defineProperty(w.HTMLElement.prototype,'clientWidth',{get(){return 400}});
const series=[];
w.t3Research={call:async a=>{
 if(a.archive==='list')return {rows};
 if(a.archive==='star')return {ok:true};
 if(a.archive==='series'){
  series.push(a.metric);
  const x=Array.from({length:200},(_,i)=>i);
  return {x,y:x.map(n=>n*0.1),unit:'step',count:x.length,stride:1};
 }
 return {stamp:Date.now()/1000,items:{},layout:{},streams:{}};
}};
const errors=[];w.addEventListener('error',e=>errors.push(e.message));
const click=async t=>{const b=[...d.querySelectorAll('button')].find(b=>b.textContent===t);assert.ok(b,t);b.click();await settle()};
(async()=>{
 w.eval(source);await settle();await click('历史曲线');
 assert.equal(d.querySelectorAll('.rxArchivePick').length,2);
 await click('展开其余 1 条');assert.equal(d.querySelectorAll('.rxArchivePick').length,3);
 assert.deepEqual(series,[]);
 d.querySelector('.rxArchivePick').click();await settle();
 assert.ok(d.querySelector('.rxArchive svg'),d.querySelector('.rxArchive').textContent.slice(0,250));
 const sel=d.querySelector('select[aria-label="历史指标"]');sel.value="lr";sel.onchange();await settle();
 assert.deepEqual(series,["loss","lr"]);
 await click("☆");await click("收藏");assert.equal(d.querySelectorAll('.rxArchivePick').length,1);
 await click("全部");const q=d.querySelector('.rxArchiveSearch');q.value="Demo 3";q.oninput();
 assert.equal(d.querySelectorAll('.rxArchivePick').length,1);
 await click("实时监控");assert.ok(d.querySelector('.rxArchive').hidden);assert.deepEqual(errors,[]);
 console.log('PASS tabs, groups, filtering, lazy chart, metric switching, star, search, return');
})().catch(e=>{console.error(e,errors);process.exitCode=1}).finally(()=>w.close());
