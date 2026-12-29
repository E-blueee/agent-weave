// Exercise the main-process adapter without starting a desktop session.
const assert = require('node:assert/strict')
const {EventEmitter} = require('node:events')
const {PassThrough} = require('node:stream')
const {readFileSync} = require('node:fs')
const source = readFileSync('common/shared/word-preview.cjs','utf8')
const handlers = {}, calls = []
const register = (key,fn)=>{handlers[key]=fn}
const frame = {url:'t3code://app/'}
const event = {senderFrame:frame,sender:Object.assign(new EventEmitter(),{id:1,mainFrame:frame})}
let desktop, licensed=true, mime, holdLookup=false, holdConversion=false
const queries=[]
const vendor='wps-office-prometheus.desktop'
const prefix = 'wps\\Application%20Settings\\'
const allowed = ['ApplyFarEastFontsToAscii=1','PrintHiddenText=0','ConvertHighAnsiToFarEast=true',
  'OfficialModeFontReplaceFangSongFont=\\x4eff\\x5b8b','OfficialModeFontReplaceHeiTiFont=黑体',
  'OfficialModeFontReplaceLatinFont=GWZT-EN'].map(x=>prefix+x)
const env = {LANG:'en_US.UTF-8'}
const modules = {
  electron:{ipcMain:{on:register,handle:register}},
  'node:os':{homedir:()=>'/home/test'},
  'node:fs':{
    existsSync:()=>true,
    realpathSync:p=>p.endsWith('/.fonts')?'/home/test':p,
    statSync:p=>({isFile:()=>p.endsWith('.conf'),isDirectory:()=>!p.endsWith('.conf')}),
    readFileSync:()=> ['[6.0]','common\\AcceptedEULA='+licensed,...allowed,'private=do-not-copy',
      prefix+'UpdateLinksAtPrint=1',prefix+'PrintDraft=9',prefix+'OfficialModeFontReplaceKaiTiFont=/private',
      prefix+'OfficialModeFontReplacePageNumberFont=foo\\nprivate=true',
      '[other]','common\\AcceptedEULA=true',prefix+'MapPaperSize=0'].join('\r\n')
  },
  'node:child_process':{
    execFile(file,args,options,cb){
      assert.equal(file,'/usr/bin/xdg-mime')
      assert.deepEqual(args.slice(0,2),['query','default'])
      mime=args[2]
      assert.equal(options.killSignal,'SIGKILL')
      queries.push({signal:options.signal,cb})
      if (!holdLookup) setImmediate(cb,null,mime.startsWith('application/wps-office.')?vendor:desktop)
    },
    spawn(file,args,options){
      assert.equal(file,'/usr/bin/bwrap')
      assert(args.includes('--unshare-all'))
      assert(!args.includes(desktop))
      const stdin=new PassThrough(),stdout=new PassThrough(),config=new PassThrough()
      const proc=Object.assign(new EventEmitter(),{stdin,stdout,stdio:[stdin,stdout,null,config,new PassThrough()]})
      assert.equal(options.killSignal,'SIGKILL')
      calls.push({args,config,proc,signal:options.signal})
      if (holdConversion || args.includes('--pages')) return proc
      stdin.on('finish',()=>{
        stdout.end('%PDF-test')
        setImmediate(()=>proc.emit('close',0))
      })
      return proc
    }
  }
}
new Function('require','process',source)(name=>modules[name],{platform:'linux',resourcesPath:'/app',env})
const open = (kind='docx',id='test')=>handlers['aw-word-preview'](event,id,Buffer.from('504b0304','hex'),kind)
const cancel = id=>handlers['aw-word-cancel'](event,id)
const tick = ()=>new Promise(resolve=>setImmediate(resolve))
async function testCancellation() {
  holdLookup=true
  const before=calls.length
  const previous=['a','b','c'].map(id=>open('doc',id))
  const blocked=open('doc','overflow')
  const old=queries.slice(-3)
  for (const id of ['a','b','c']) cancel(id)
  assert(old.every(q=>q.signal.aborted))
  const next=open('doc','a')
  const replacement=queries.at(-1)
  assert(!replacement.signal.aborted)
  // Delayed callbacks must not spawn a converter, query the alternate MIME,
  // or delete a new request using a previous id.
  old[0].cb(null,desktop)
  old[1].cb(null,'')
  old[2].cb(Error('aborted'))
  assert.equal(await blocked,null)
  assert.deepEqual(await Promise.all(previous),[null,null,null])
  assert.equal(calls.length,before)
  assert.equal(queries.at(-1),replacement)
  const duplicate=open('doc','a')
  assert.equal(queries.at(-1),replacement)
  assert.equal(await duplicate,null)
  replacement.cb(null,desktop)
  assert.equal((await next).engine,'wps')
  holdLookup=false

  holdConversion=true
  const pending=open()
  await tick()
  const stale=calls.at(-1)
  cancel('test')
  assert(stale.signal.aborted)
  const current=open()
  stale.proc.stdout.end('%PDF-late')
  stale.proc.emit('close',0)
  assert.equal(await pending,null)
  await tick()
  const live=calls.at(-1)
  assert(!live.signal.aborted)
  event.sender.emit('destroyed')
  assert(live.signal.aborted)
  live.proc.emit('error',Error('aborted'))
  live.proc.emit('close',1)
  assert.equal(await current,null)
  holdConversion=false
  assert.equal((await open()).engine,'wps')
}
async function testPages() {
  const input=Buffer.from('504b0304','hex')
  const start=()=>handlers['aw-word-preview'](event,'book',input,'docx','pages')
  const read=(n,e=event)=>handlers['aw-word-page'](e,'book',n)
  const frame=payload=>{
    const size=Buffer.alloc(4)
    size.writeUInt32BE(payload.length)
    return Buffer.concat([size,payload])
  }
  const png=Buffer.alloc(52)
  Buffer.from('89504e470d0a1a0a0000000d49484452','hex').copy(png)
  png.writeUInt32BE(1190,16);png.writeUInt32BE(1683,20)
  const info={pages:[[595,841],[841,595]]}
  const header=frame(Buffer.from(JSON.stringify(info)))
  async function begin(){
    const pending=start()
    await tick()
    const {proc,args}=calls.at(-1)
    assert(args.includes('--pages'))
    assert(!args.some(a=>a.includes('input.pdf')))
    assert.deepEqual(proc.stdio[4].read(),input)
    proc.stdout.write(header.subarray(0,2))
    proc.stdout.write(header.subarray(2))
    assert.deepEqual(await pending,{...info,engine:'wps',preferred:'wps'})
    return proc
  }
  const first=await begin()
  for(const n of [0,3,1.5,'1'])assert.equal(await read(n),null)
  assert.equal(await read(1,{...event,senderFrame:{url:'t3code://app/'}}),null)
  assert.equal(await read(1,{...event,sender:{id:99,mainFrame:event.senderFrame}}),null)
  const a=read(2),b=read(1)
  assert.equal(first.stdin.read().toString(),'2\n')
  const bytes=frame(png)
  first.stdout.write(bytes.subarray(0,12));first.stdout.write(bytes.subarray(12))
  assert.deepEqual(await a,png)
  assert.equal(first.stdin.read().toString(),'1\n')
  cancel('book');assert.equal(await b,null)
  const next=await begin()
  first.emit('close',1)
  const waiting=read(1)
  next.stdout.write(Buffer.from([2,0,0,0]))
  assert.equal(await waiting,null)
  assert(calls.at(-1).signal.aborted)
  for(const reason of ['destroyed','render-process-gone','did-navigate']){
    await begin()
    const pending=read(1)
    event.sender.emit(reason)
    assert.equal(await pending,null)
    assert(calls.at(-1).signal.aborted)
    assert.equal(event.sender.listenerCount('destroyed'),0)
  }
  const malformed=start()
  await tick()
  calls.at(-1).proc.stdout.write(frame(Buffer.from('{"pages":[[-2,4]]}')))
  assert.equal(await malformed,null)
  assert(calls.at(-1).signal.aborted)
  console.log('PASS WPS live page framing, serialization, ownership, cancellation and view teardown')
}
async function test() {
  desktop='wps-office-wps.desktop'
  assert.equal((await open()).engine,'wps')
  assert.match(mime,/wordprocessingml/)
  assert(calls[0].args.includes('/worker.py'))
  assert(calls[0].args.includes('--unshare-all') && calls[0].args.includes('--as-pid-1'))
  assert(calls[0].args.some(s=>s.includes('&& exec cat input.pdf')))
  assert(calls[0].args.some(s=>s.includes('</dev/null')))
  assert.equal(calls[0].config.read().toString(),['[6.0]','common\\AcceptedEULA=true',...allowed,''].join('\n'))
  assert(calls[0].args.includes(env.LANG))
  assert(calls[0].args.includes('/tmp/home/.config/fontconfig/fonts.conf'))
  assert(calls[0].args.includes('/tmp/home/.local/share/fonts'))
  assert(!calls[0].args.includes('/home/test/.fonts'))
  assert(!calls[0].args.some(arg=>arg.includes('Kingsoft') || arg.includes('FONTCONFIG_FILE')))
  const worker = readFileSync('linux/wps_preview.py','utf8')
  assert.doesNotMatch(worker,/FONTCONFIG_FILE|FZSSK\.TTF/)
  assert.match(worker,/msoAutomationSecurityForceDisable/)
  assert.match(worker,/UpdateLinksAtPrint=0/)
  desktop='libreoffice-writer.desktop'
  assert.equal((await open('doc')).engine,'libreoffice')
  assert.equal(mime,'application/msword')
  assert(!calls[1].args.includes('/worker.py'))
  assert(!calls[1].args.includes('--as-pid-1'))
  desktop='unexpected.desktop'
  assert.equal((await open()).preferred,null)
  desktop='wps-office-wps.desktop'
  licensed=false
  assert.equal((await open()).engine,'libreoffice')
  const waiting = open()
  handlers['aw-word-cancel'](event,'test')
  assert.equal(await waiting,null)
  frame.url='https://example.invalid/'
  assert.equal(await open(),null)
  assert.equal(calls.length,4)
  frame.url='t3code://app/'
  licensed=true
  desktop=vendor
  assert.equal((await open()).engine,'wps')
  assert.match(mime,/wordprocessingml/)
  desktop=''
  for (const kind of ['doc','docx']) {
    assert.equal((await open(kind)).engine,'wps')
    assert.equal(mime,'application/wps-office.'+kind)
  }
  desktop='wps-office-wps.desktop'
  await testCancellation()
  await testPages()
  assert.equal(event.sender.listenerCount('destroyed'),0)
  console.log('PASS Word association, isolation, license, fallback, cancellation and IPC scope')
}
const deadline=setTimeout(()=>{throw Error('Word adapter did not finish')},5000)
test().catch(error=>{console.error(error);process.exitCode=1}).finally(()=>clearTimeout(deadline))
