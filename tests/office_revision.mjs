// Run after the pinned Office worker and review-revision.js in a fresh Node process.
{
  const {strict:assert}=await import('node:assert')
  const {mock}=await import('node:test')
  const signal=new AbortController().signal
  mock.timers.enable({apis:['Date'],now:Date.UTC(2024,0,1)})
  for(const kind of ['docx','pptx']){
    async function source(text){
      const zip=new cd.default() // JSZip from the bundled worker
      zip.file('[Content_Types].xml','<Types/>')
      if(kind==='docx')zip.file('word/document.xml','<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>'+text+'</w:t></w:r></w:p></w:body></w:document>')
      else zip.file('ppt/presentation.xml','<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:custShowLst><p:custShow name="'+text+'" id="1"/></p:custShowLst></p:presentation>')
      return zip.generateAsync({type:'arraybuffer'})
    }
    async function open(bytes){
      const version=await tdrSourceRevision(bytes,signal)
      const output=await new Promise(resolve=>{
        self.postMessage=resolve
        self.onmessage({data:structuredClone({type:'open',kind,bytes},{transfer:[bytes]})})
      })
      assert.equal(output.type,kind)
      return {version,preview:await tdrSourceRevision(output.bytes,signal)}
    }
    // Make both revisions at the same time so only the content differs.
    const original=await source('A'),changed=await source('B')
    const a=await open(original.slice(0))
    mock.timers.tick(4000) // ZIP timestamps use two-second resolution.
    const b=await open(original.slice(0))
    assert.equal(typeof a.preview,'string')
    assert.equal(typeof b.preview,'string')
    assert.notEqual(a.preview,b.preview)
    assert.equal(a.version,b.version)
    const node={tdrCheckWordSource:()=>true}
    let current=original
    tdrBindWordSource(node,{kind,src:'test'},a.version,async (url,deadline,limit,opts)=>{
      deadline.throwIfAborted()
      assert.equal(url,'test')
      assert.equal(limit,4096)
      assert.equal(opts.cache,'no-store')
      if(!current)throw Error('unavailable')
      return current
    },()=>4096)
    if(kind==='docx'){
      assert(await node.tdrCheckWordSource(signal))
      current=changed
      assert.equal(await node.tdrCheckWordSource(signal),false)
      current=null
      await assert.rejects(node.tdrCheckWordSource(signal),/unavailable/)
      await assert.rejects(node.tdrCheckWordSource(AbortSignal.abort()),{name:'AbortError'})
    }else assert.equal(node.tdrCheckWordSource,undefined)
    assert.notEqual(a.version,(await open(changed)).version)
  }
  mock.timers.reset()
  console.log('PASS DOCX and PPTX stable original versions across worker repackaging and changed content rejection')
  const data=new Uint8Array(8*1024**2+1)
  const first=await tdrSourceRevision(data,signal)
  assert.equal(first,await tdrSourceRevision(data.buffer.slice(0),signal))
  data[data.length-1]=1
  assert.notEqual(first,await tdrSourceRevision(data,signal))
  console.log('PASS large document revision across loads and last block change')
}
