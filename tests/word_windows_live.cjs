// Optional integration test against an isolated Windows build and trusted
// synthetic documents. The IPC sender is simulated. Office and the renderer
// helper in resources/weave/services are real. Never log document data.
const assert = require('node:assert/strict')
const {EventEmitter,once} = require('node:events')
const {createHash} = require('node:crypto')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const wait = ms=>new Promise(ok=>setTimeout(ok,ms))
const hash = bytes=>createHash('sha256').update(bytes).digest('hex')

async function check(resourcesPath, files) {
  const ipcMain=new EventEmitter(), jobs=new Map(), running=[]
  ipcMain.handle=(key,fn)=>jobs.set(key,fn)
  const mainFrame={url:'t3code://app/'}
  const sender=Object.assign(new EventEmitter(),{id:1,mainFrame})
  const event={sender,senderFrame:mainFrame}
  const source=fs.readFileSync(path.join(__dirname,'../common/shared/word-preview.cjs'),'utf8')
  new Function('require','process',source)(name=>{
    if(name==='electron')return {ipcMain}
    if(name===resourcesPath+'/weave/services/word-preview.cjs'){
      const start=require(name)
      return (...args)=>{
        const worker=start(...args)
        running.push(once(worker,'close'))
        return worker
      }
    }
    return require(name)
  },{platform:process.platform,resourcesPath})
  const temp=fs.realpathSync.native(os.tmpdir())
  const scratch=fs.mkdtempSync(path.join(temp,'aw-preview-test-'))
  const old=process.env.TEMP
  process.env.TEMP=scratch
  const cancel=()=>ipcMain.emit('aw-word-cancel',event,'check')
  const read=n=>jobs.get('aw-word-page')(event,'check',n)
  let passed=false
  try {
    for(const file of files){
      const kind=path.extname(file).slice(1).toLowerCase()
      assert(['doc','docx'].includes(kind))
      const bytes=fs.readFileSync(file)
      const start=mode=>jobs.get('aw-word-preview')(event,'check',bytes,kind,mode)
      const view=await start('pages')
      assert(view?.pages?.length>0,'Native Word preview unavailable')
      assert(['wps','word'].includes(view.engine))
      const first=await read(1)
      assert(first?.length>0)
      const digest=hash(first)
      assert((await read(view.pages.length))?.length>0)
      assert.equal(hash(await read(1)),digest)
      cancel()
      const reopened=await start('pages')
      assert.equal(reopened?.engine,view.engine)
      assert.deepEqual(reopened.pages,view.pages)
      assert.equal(hash(await read(1)),digest)
      const pending=read(1)
      cancel()
      assert.equal(await pending,null)
      const fallback=await start('pdf')
      assert(fallback?.pdf?.length>0)
      assert.equal(fallback.engine,view.engine)
      const opening=start('pages')
      sender.emit('destroyed')
      assert.equal(await opening,null)
      assert.equal(hash(fs.readFileSync(file)),hash(bytes),'Fixture changed')
      console.log('PASS',kind,view.engine,'preferred',view.preferred,'pages',view.pages.length,
        'repeat, reopen, cancel, compatibility PDF and unchanged input')
    }
    passed=true
  } finally {
    cancel()
    await Promise.allSettled(running)
    if(old===undefined)delete process.env.TEMP
    else process.env.TEMP=old
    const clean=()=>!fs.readdirSync(scratch).some(name=>name.startsWith('aw-word-'))
    for(let i=0;i<100&&!clean();i++)await wait(100)
    const cleared=clean()
    assert(path.dirname(scratch)===temp&&path.basename(scratch).startsWith('aw-preview-test-'))
    fs.rmSync(scratch,{force:true,recursive:true,maxRetries:10,retryDelay:150})
    if(passed)assert(cleared,'Worker temporary files were not removed')
  }
  console.log('PASS worker exit and temporary document cleanup')
}
if(process.platform!=='win32'||process.argv.length<4) {
  console.error('Windows: node tests/word_windows_live.cjs <build-resources> <trusted-fixture.docx> [fixture.doc]')
  process.exitCode=2
}else check(path.resolve(process.argv[2]),process.argv.slice(3)).catch(error=>{
  console.error('Word integration check failed',error.name,error.code||'',error.stack?.split('\n').find(s=>s.includes('word_windows_live.cjs'))?.match(/:(\d+):\d+/)?.[1]||'')
  process.exitCode=1
})
