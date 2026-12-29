// Exercise the pinned file classifier and Office entry, substituting only the
// native converter and PDF canvas (no personal documents or installed Office).
const assert = require('node:assert/strict')
const {pathToFileURL} = require('node:url')
const path = require('node:path')
const {JSDOM} = require(process.env.JSDOM)
const {window:w} = new JSDOM('<main></main>',{url:'https://example.invalid',pretendToBeVisual:true})
for (const k of ['window','document','localStorage','HTMLElement','Element','Node','SVGElement','MutationObserver','getComputedStyle','location','requestAnimationFrame','cancelAnimationFrame','self']) global[k]=w[k]
w.matchMedia=global.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}})
const load=(name,query='')=>import(pathToFileURL(path.join(process.argv[2],name)).href+query)
async function until(fn) {
  for(let i=0;i<200;i++){ if(fn())return; await new Promise(r=>setTimeout(r,15)) }
  throw Error('timeout '+fn+' '+document.body.textContent.slice(0,100))
}
async function test(){
  // The classifier builds its extension map on import. Load a separate instance
  // before exposing the Linux bridge so the two environments cannot share it.
  const classifier='filePreview-CRPJcUtX.js'
  const {l:withoutBridge}=await load(classifier,'?withoutBridge')
  const docAliases=['application/wps-office.doc','application/vnd.ms-word','application/x-msword']
  const docxAlias='application/wps-office.docx'
  const docxMime='application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  for(const mimeType of ['','application/msword',...docAliases])
    assert.equal(withoutBridge({name:'报告.DOC',mimeType}),null,mimeType)
  assert.equal(withoutBridge({name:'报告.DOCX',mimeType:docxAlias}),null)
  assert.equal(withoutBridge({name:'报告.DOCX',mimeType:docxMime}),'docx')
  const requests=[],cancelled=[]
  global.awWordPreview=w.awWordPreview={
    convert:(id,bytes,kind,mode)=>new Promise(resolve=>requests.push({id,bytes,kind,mode,resolve})),
    cancel:id=>cancelled.push(id)
  }
  const {l:kind}=await load(classifier)
  for(const mimeType of ['','application/msword','application/octet-stream','application/x-ole-storage','application/cdfv2',...docAliases]){
    assert.equal(kind({name:'报告.DOC',mimeType}),'doc',mimeType)
  }
  for(const [ext,mime] of [...docAliases.map(m=>['doc',m]),['docx',docxAlias]]){
    const mimeType='  '+mime.toUpperCase()+' ; charset=UTF-8'
    assert.equal(kind({name:'报告.'+ext.toUpperCase(),mimeType}),ext,mimeType)
    for(const name of ['报告.'+ext+'.txt', '报告.'+(ext==='doc'?'docx':'doc'), '报告.xlsx'])
      assert.equal(kind({name,mimeType}),null,name+' '+mimeType)
  }
  assert.equal(kind({name:'报告.docx',mimeType:docxAlias}),'docx')
  assert.equal(kind({name:'报告.docx',mimeType:docxMime}),'docx')
  for(const ext of ['docx','pptx','xlsx']) assert.equal(kind({name:'report.'+ext}),ext)
  assert.equal(kind({name:'doc.txt'}),null)
  const {gR,lR}=await load('diffRendering-DymrpUg7.js')
  const React=gR(),root=lR().createRoot(document.querySelector('main'))
  const {t:View}=await load('OfficeFilePreview-CnhARyvF.js')
  const open=ext=>root.render(React.createElement(View,{kind:ext,src:'data:application/octet-stream,'+ext,name:'test.'+ext}))
  async function verifySource(original){
    const recheck=document.querySelector('[data-aw-word]').tdrCheckWordSource
    const ac=new AbortController()
    assert(await recheck(ac.signal))
    const fetchFile=global.fetch
    try {
      global.fetch=async (url,options)=>{
        assert.equal(options.cache,'no-store')
        return new Response(original.toUpperCase()) // same length, different contents
      }
      assert.equal(await recheck(ac.signal),false)
      global.fetch=async ()=>new Response('doc',{status:404})
      await assert.rejects(recheck(ac.signal))
    } finally {global.fetch=fetchFile}
  }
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
  await verifySource('docx')
  const url=document.querySelector('output').textContent
  assert.deepEqual([...new Uint8Array(await (await fetch(url)).arrayBuffer())],[2])
  assert.equal(Buffer.from(document.querySelector('[data-tdr-office]').tdrReviewBytes).toString(),'docx')
  open('doc')
  await until(()=>requests.length===3)
  await assert.rejects(fetch(url))
  requests[2].resolve(null)
  await until(()=>document.body.textContent.includes('无法预览 DOC'))
  global.ResizeObserver=class {observe(){} disconnect(){}}
  w.awWordPreview.page=async()=>null
  open('docx')
  await until(()=>requests.length===4)
  assert.equal(requests[3].mode,'pages')
  requests[3].resolve({engine:'wps',pages:[[595,841]]})
  await until(()=>document.querySelector('[data-t3-page="1"]'))
  assert.match(document.body.textContent,/WPS 原生/)
  await verifySource('docx')
  assert.equal(document.querySelector('output'),null)
  assert.equal(Buffer.from(document.querySelector('[data-tdr-office]').tdrReviewBytes).toString(),'docx')
  document.querySelector('button[title*="PDF"]').click()
  await until(()=>requests.length===5)
  assert(cancelled.includes(requests[3].id))
  assert.equal(requests[4].mode,'pdf')
  requests[4].resolve({pdf:new Uint8Array([1]),engine:'wps',preferred:'wps'})
  await until(()=>document.querySelector('output'))
  assert.match(document.querySelector('button').textContent,/WPS 原生/)
  document.querySelector('button').click()
  await until(()=>requests.length===6)
  assert.equal(requests[5].mode,'pages')
  requests[5].resolve(null)
  await until(()=>requests.length===7)
  assert.equal(requests[6].mode,'pdf')
  requests[6].resolve({pdf:new Uint8Array([2]),engine:'wps',preferred:'wps'})
  await until(()=>document.querySelector('output'))
  assert.match(document.body.textContent,/原生预览不可用/)
  await verifySource('docx')
  w.awWordPreview.windows=true
  open('doc')
  await until(()=>requests.length===8)
  assert.equal(requests[7].mode,'pages')
  requests[7].resolve({engine:'word',preferred:'word',pages:[[595,842],[595,842]]})
  await until(()=>document.querySelector('[data-aw-word="word"] [data-t3-page="2"]'))
  assert.match(document.body.textContent,/Microsoft Word 原生/)
  assert.doesNotMatch(document.body.textContent,/WPS|备用引擎/)
  await verifySource('doc')
  assert.equal(document.querySelector('output'),null)
  document.querySelector('button[title*="PDF"]').click()
  await until(()=>requests.length===9)
  assert.equal(requests[8].mode,'pdf')
  assert(cancelled.includes(requests[7].id))
  requests[8].resolve({pdf:new Uint8Array([3]),engine:'word',preferred:'word'})
  await until(()=>document.querySelector('output'))
  assert.match(document.body.textContent,/兼容预览 · Microsoft Word/)
  assert.equal(Buffer.from(document.querySelector('[data-tdr-office]').tdrReviewBytes).toString(),'doc')
  document.querySelector('button').click()
  await until(()=>requests.length===10)
  requests[9].resolve({engine:'wps',preferred:'word',pages:[[595,842]]})
  await until(()=>document.querySelector('[data-aw-word="wps"] [data-t3-page]'))
  assert.match(document.body.textContent,/WPS 原生 · 备用引擎/)
  open('docx')
  await until(()=>requests.length===11)
  requests[10].resolve({engine:'other',pages:[[595,842]]})
  await until(()=>requests.length===12)
  assert(cancelled.includes(requests[10].id))
  assert.equal(requests[11].mode,'pdf')
  requests[11].resolve({pdf:new Uint8Array([4]),engine:'word',preferred:'word'})
  await until(()=>document.querySelector('output'))
  assert.match(document.body.textContent,/原生预览不可用 · 兼容预览 · Microsoft Word/)
  open('doc')
  await until(()=>requests.length===13)
  requests[12].resolve(null)
  await until(()=>requests.length===14)
  requests[13].resolve(null)
  await until(()=>document.body.textContent.includes('无法预览 DOC'))
  assert.match(document.body.textContent,/Microsoft Word 或 WPS 文字/)
  assert.doesNotMatch(document.body.textContent,/bubblewrap/)
  root.unmount()
  console.log('PASS Word routing, superseded preview, PDF disposal, source review bytes and DOC error')
}
test().then(()=>process.exit(0),error=>{console.error(error);process.exit(1)})
