// Exercise the pinned file classifier and Office entry, substituting only the
// native converter and PDF canvas (no personal documents or installed Office).
const assert = require('node:assert/strict')
const {pathToFileURL} = require('node:url')
const path = require('node:path')
const {JSDOM} = require(process.env.JSDOM)
const {window:w} = new JSDOM('<main></main>',{url:'https://example.invalid',pretendToBeVisual:true})
for (const k of ['window','document','localStorage','HTMLElement','Element','Node','SVGElement','MutationObserver','getComputedStyle','location','requestAnimationFrame','cancelAnimationFrame','self']) global[k]=w[k]
w.matchMedia=global.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}})
const load=name=>import(pathToFileURL(path.join(process.argv[2],name)).href)
async function until(fn) {
  for(let i=0;i<200;i++){ if(fn())return; await new Promise(r=>setTimeout(r,15)) }
  throw Error('timeout '+fn+' '+document.body.textContent.slice(0,100))
}
async function test(){
  const requests=[],cancelled=[]
  global.awWordPreview=w.awWordPreview={
    convert:(id,bytes,kind)=>new Promise(resolve=>requests.push({id,bytes,kind,resolve})),
    cancel:id=>cancelled.push(id)
  }
  const {l:kind}=await load('filePreview-CRPJcUtX.js')
  for(const mimeType of ['','application/msword','application/octet-stream','application/x-ole-storage','application/cdfv2']){
    assert.equal(kind({name:'报告.DOC',mimeType}),'doc')
  }
  for(const ext of ['docx','pptx','xlsx']) assert.equal(kind({name:'report.'+ext}),ext)
  assert.equal(kind({name:'doc.txt'}),null)
  const {gR,lR}=await load('diffRendering-DymrpUg7.js')
  const React=gR(),root=lR().createRoot(document.querySelector('main'))
  const {t:View}=await load('OfficeFilePreview-CnhARyvF.js')
  const open=ext=>root.render(React.createElement(View,{kind:ext,src:'data:application/octet-stream,'+ext,name:'test.'+ext}))
  open('doc')
  await until(()=>requests.length===1)
  open('docx')
  await until(()=>requests.length===2)
  assert.deepEqual(cancelled,[requests[0].id])
  requests[0].resolve(new Uint8Array([1]))
  assert.deepEqual(requests.map(r=>r.kind),['doc','docx'])
  requests[1].resolve({pdf:new Uint8Array([2]),engine:'wps',preferred:'wps'})
  await until(()=>document.querySelector('output'))
  assert.match(document.querySelector('[data-aw-word="wps"]').textContent,/WPS/)
  const url=document.querySelector('output').textContent
  assert.deepEqual([...new Uint8Array(await (await fetch(url)).arrayBuffer())],[2])
  assert.equal(Buffer.from(document.querySelector('[data-tdr-office]').tdrReviewBytes).toString(),'docx')
  open('doc')
  await until(()=>requests.length===3)
  await assert.rejects(fetch(url))
  requests[2].resolve(null)
  await until(()=>document.body.textContent.includes('无法预览 DOC'))
  root.unmount()
  console.log('PASS Word routing, superseded preview, PDF disposal, source review bytes and DOC error')
}
test().then(()=>process.exit(0),error=>{console.error(error);process.exit(1)})
