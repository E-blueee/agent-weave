// Offline UI and slide-lifetime regression tests. The Android smoke test uses real WASM.
const {JSDOM}=require(process.argv[2]||'jsdom');
const fs=require('node:fs'),assert=require('node:assert/strict');
const source=fs.readFileSync(__dirname+'/viewer.js','utf8');
const markup=fs.readFileSync(__dirname+'/viewer.html','utf8');
const tick=()=>new Promise(r=>setImmediate(r));
async function scene(status=200){
  const {window:w}=new JSDOM(markup,{runScripts:'outside-only',url:'https://test.invalid/viewer.html#zh'});
  const d=w.document;
  let track,stopped=false,closed=0;
  const slides=[0,1,2].map(i=>({width:1280,height:720,hidden:i===1,notes:i===0?'<img src=x>':''}));
  w.fetch=async url=>{assert.equal(url,'/slides.pptx');return {status,ok:status===200,arrayBuffer:async()=>new ArrayBuffer(5)}};
  w.Worker=class{
    constructor(name,options){ assert.equal(options.type,'module');assert(name.startsWith('/assets/')); }
    postMessage({id,method,input}){
      let value;
      if(method==='open')value=slides;
      else {
        assert.equal(method,'paint');assert(input.density<=2);
        value={kind:'painted',vectors:[],bitmap:{width:1480,height:800,close(){closed++}}};
      }
      queueMicrotask(()=>this.onmessage({data:{id,ok:true,value}}));
    }
    terminate(){stopped=true}
  };
  w.HTMLCanvasElement.prototype.getContext=()=>({drawImage(){}});
  w.HTMLElement.prototype.scrollIntoView=()=>{w.scrollY=220;};
  w.IntersectionObserver=class{
    constructor(notify){track=notify}
    observe(){}
  };
  w.eval(source);
  await tick();
  if(status!==200){
    assert(!d.querySelector('#reload').hidden);
    assert(d.querySelector('#status').textContent.includes(status===413?'64 MB':'PPTX'));
    assert(!d.querySelector('canvas'));w.close();return;
  }
  const figures=[...d.querySelectorAll('figure')];
  assert.equal(figures.length,3);
  const notify=(n,active)=>track([{target:figures[n],isIntersecting:active}]);
  notify(0,true);notify(1,true);await tick();
  assert.equal(closed,2);
  notify(0,false);assert(!figures[0].querySelector("canvas"));
  d.querySelector('#next').click();assert.equal(d.querySelector('#pages').textContent,'2 / 3');
  d.querySelector('#notes').click();
  assert.equal(d.querySelector('article').hidden,false);
  assert.equal(d.querySelector('article').textContent,'<img src=x>');assert(!d.querySelector('img'));
  d.querySelector('#next').click();assert(d.querySelector('#next').disabled);
  d.querySelector('#prev').click();assert.equal(d.querySelector('#pages').textContent,'2 / 3');
  w.dispatchEvent(new w.Event('pagehide'));assert(stopped);
  w.close();
}
(async()=>{for(const status of [200,404,413])await scene(status);
console.log('PASS lazy slides, jump, notes, cleanup, corrupt and oversized files')})().catch(e=>{console.error(e);process.exitCode=1});
