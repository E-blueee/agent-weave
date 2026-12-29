// Run the actual Word page view and selection bar with the pinned React.
// Stub only native layout, paint and page loading. No real profile or file.
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const {JSDOM}=require(process.env.JSDOM)
const {window:w}=new JSDOM('<main></main>',{url:'https://example.invalid',pretendToBeVisual:true})
for(const k of ['window','document','localStorage','HTMLElement','Element','Node','SVGElement','MutationObserver','getComputedStyle','location','CustomEvent','AbortController','NodeFilter','requestAnimationFrame','cancelAnimationFrame','self'])global[k]=w[k]
w.matchMedia=global.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}})
const q=s=>document.querySelector(s)
const wait=ms=>new Promise(ok=>setTimeout(ok,ms))
async function until(fn){
  for(let i=0;i<150;i++){if(fn())return;await wait(12)}
  throw Error('timeout '+fn)
}
global.ResizeObserver=class {observe(){}disconnect(){}}
const screen=()=>q('[data-tdr-pdf]')
const page=i=>q('[data-t3-page="'+i+'"]')
const canvas=i=>page(i)?.querySelector('canvas')
const box=(top,width,height)=>({left:0,right:width,top,bottom:top+height,width,height})
Object.defineProperties(w.HTMLElement.prototype,{
  clientHeight:{get:()=>840},clientWidth:{get:()=>528},scrollWidth:{get:()=>528},scrollHeight:{get:()=>20000}
})
Object.assign(w.HTMLElement.prototype,{
  setPointerCapture(){},hasPointerCapture(){return false},
  getBoundingClientRect(){
    if(this.classList.contains('tdr-bar'))return box(0,528,40)
    if(this.hasAttribute('data-tdr-pdf'))return box(40,528,840)
    if(this.dataset.t3Page){
      const height=parseFloat(this.style.height)
      return box(48+(height+12)*(this.dataset.t3Page-1)-screen().scrollTop,parseFloat(this.style.width),height)
    }
    return box(0,528,880)
  }
})
w.HTMLCanvasElement.prototype.getContext=()=>({drawImage(){},fillRect(){}})
let closed=0
global.createImageBitmap=async blob=>{
  assert.equal(blob.type,'image/png')
  return {width:1200,height:1440,close(){closed++}}
}
async function run(){
  const engine=process.argv[3]||'wps'
  const {gR,lR}=await import(pathToFileURL(path.join(process.argv[2],'diffRendering-DymrpUg7.js')))
  const X=gR(),l=X,h=X.createElement,app=lR().createRoot(q('main'))
  const composer={current:null},tt=()=>composer
  const Pages=eval(readFileSync('common/ui/word-pages.js','utf8')+'\nAwWordPages')
  const Bar=eval(readFileSync('common/ui/FilePreviewPanel-8.js','utf8')+'\nT3DocBar')
  const requests=[],thread={threadId:'sample',environmentId:'here'}
  const session=()=>[...w.t3DocReview.sessions.get('["here","sample"]').values()][0]
  let pending=0,failures=0,changed=0
  const loadPage=async n=>{
    requests.push(n)
    assert.equal(++pending,1)
    await wait(2)
    pending--
    return Uint8Array.of(n,n===changed?2:1)
  }
  const mount=async(key,load=loadPage)=>{
    const old=screen()
    const pages=Array.from({length:20},()=>[500,600])
    const source=Uint8Array.of(80,75,0,3).buffer
    app.render(h('div',{key,id:'review'},h(Bar,{path:'sample.docx',thread}),
      h('div',{'data-aw-word':engine,'data-tdr-office':'',ref:el=>{if(el)el.tdrReviewBytes=source}},
        h(Pages,{engine,pages,loadPage:load,onFailure:()=>failures++,tools:h('span',null,engine)}))))
    await until(()=>screen()?.tdrPdfVersion&&screen()!==old)
  }
  await mount('a')
  await until(()=>canvas(3))
  assert.deepEqual(requests,[1,2,3])
  const first=canvas(1),stamp=first.tdrWordSnapshot(),revision=screen().tdrPdfVersion
  assert.equal(first.tdrPdfVersion,revision)
  assert.equal(stamp.format,engine+'-png')
  assert.equal(await screen().tdrCheckWordPage({...stamp,format:engine==='word'?'wps-png':'word-png'}),false)
  assert.equal(await screen().tdrCheckWordPage(stamp),true)
  assert.equal(await screen().tdrCheckWordPage({page:1,pages:20,pixels:'pdf'}),false)
  assert.equal(await screen().tdrCheckWordPage({...stamp,pages:21}),false)
  const pointer=(el,type,x,y)=>el.dispatchEvent(new w.PointerEvent('pointer'+type,{
    isPrimary:true,button:0,pointerId:8,bubbles:true,cancelable:true,clientX:x,clientY:y}))
  q('.tdr-mode').click()
  pointer(first,'down',50,360);pointer(q('#review'),'up',300,740)
  assert(!q('.tdr-editor').hidden)
  q('.tdr-input').value='两页意见'
  q('.tdr-input').dispatchEvent(new w.Event('input'))
  q('.tdr-save').click()
  q('.tdr-count').click()
  q('.tdr-check input').click()
  q('.tdr-count').click()
  const summary=(await session().prepare(()=>true)).summary
  assert.match(summary,/两页意见/)
  assert.match(summary,/第 1–2 页/)
  assert.match(summary,/"页码":2/)
  q('[aria-label="放大"]').click()
  await until(()=>parseFloat(page(1).style.width)>500)
  assert.equal(first.tdrWordSnapshot(),stamp)
  q('[aria-label="适合宽度"]').click()
  const input=q('input[aria-label="页码"]')
  input.focus();input.value='18'
  input.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Enter',bubbles:true}))
  await until(()=>canvas(18))
  assert.equal(first.width,0)
  assert(!first.tdrPdfVersion)
  assert(!canvas(1))
  assert(!requests.includes(10))
  const old=screen()
  await mount('b')
  await until(()=>canvas(3))
  assert(!old.tdrCheckWordPage)
  assert.notEqual(screen().tdrPdfVersion,revision)
  assert.equal((await session().prepare(()=>true)).summary,summary)
  if(engine==='word'){
    const view=q('[data-aw-word]')
    view.tdrCheckWordSource=async()=>false
    await assert.rejects(session().prepare(()=>true),/原文已变化/)
    view.tdrCheckWordSource=async()=>{throw Error('offline')}
    await assert.rejects(session().prepare(()=>true),/无法重新读取/)
    assert.equal(session().status().notes,1)
    view.tdrCheckWordSource=async()=>true
    assert.equal((await session().prepare(()=>true)).summary,summary)
  }
  changed=2
  await mount('c')
  screen().scrollTop=6100;screen().dispatchEvent(new w.Event('scroll'))
  await until(()=>canvas(11))
  await assert.rejects(session().prepare(()=>true),/排版已变化/)
  assert(!canvas(1))
  assert.equal(failures,0)
  assert.equal(session().status().notes,1)
  changed=0
  await mount('restored')
  await until(()=>canvas(3))
  const accepted=await session().prepare(()=>true)
  assert.equal(accepted.summary,summary)
  session().complete(accepted.snapshot)
  assert.equal(session().status().notes,0)
  await mount('bad',async()=>{throw Error('converter stopped')})
  await until(()=>failures===1)
  let finish
  await mount('late',()=>new Promise(resolve=>{finish=resolve}))
  await until(()=>finish)
  const count=closed
  app.unmount()
  finish(Uint8Array.of(1));await wait(30)
  assert.equal(closed,count)
  assert.equal(failures,1)
  console.log('PASS '+engine+' pages, lazy load, scroll, zoom, jump, two-page review, offscreen recheck, stale revision, cleanup and fallback')
}
run().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
