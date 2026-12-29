// Run the actual IPC handlers on either CI platform with a framed Office double.
// Do not depend on an Office license, a user's file associations or a desktop.
const assert = require('node:assert/strict')
const {EventEmitter} = require('node:events')
const {PassThrough} = require('node:stream')
const {readFileSync} = require('node:fs')
const handlers = {}, workers = []
const register = (key,fn)=>{ handlers[key]=fn }
const docx = Buffer.from('504b030401020304','hex'), doc = Buffer.from('d0cf11e0a1b11ae1','hex')
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRogAAAAASUVORK5CYII=','base64')
const pdf = Buffer.from('%PDF-1.4\n%%EOF\n')
const pages = [[595,842],[612,792]]
function worker(options,signal) {
  const child = Object.assign(new EventEmitter(),{
    stdin:new PassThrough(),stdout:new PassThrough(),options,signal,
    reply(value){
      const frame = Buffer.isBuffer(value)?value:Buffer.from(JSON.stringify(value))
      const size=Buffer.alloc(4)
      size.writeUInt32BE(frame.length)
      child.stdout.write(size.subarray(0,2))
      child.stdout.write(Buffer.concat([size.subarray(2),frame.subarray(0,3)]))
      child.stdout.write(frame.subarray(3))
    }
  })
  workers.push(child)
  return child
}
const source = readFileSync('common/shared/word-preview.cjs','utf8')
new Function('require','process',source)(name=>{
  if (name==='electron') return {ipcMain:{on:register,handle:register}}
  if (name==='/resources/weave/services/word-preview.cjs') return worker
  if (name==='node:child_process') return {} // no Linux commands on Windows
  return require(name)
},{platform:'win32',resourcesPath:'/resources'})
const event = id=>{
  const frame={url:'t3code://app/'}
  return {senderFrame:frame,sender:Object.assign(new EventEmitter(),{id,mainFrame:frame})}
}
const owner=event(7),other=event(8)
const open=(id='a',data=docx,kind='docx',mode='pages',who=owner)=>
  handlers['aw-word-preview'](who,id,data,kind,mode)
const read=(n,id='a',who=owner)=>handlers['aw-word-page'](who,id,n)
const cancel=(id='a',who=owner)=>handlers['aw-word-cancel'](who,id)
const last=()=>workers.at(-1)
async function run(){
  const outsider = event(9)
  outsider.senderFrame.url='https://example.invalid/'
  for (const args of [['a',docx,'docx','pages',outsider],
      ['a',docx,'docx','pages',{...owner,senderFrame:{...owner.senderFrame}}],
      ['a',docx,'txt'],['a',doc,'doc','unknown'],['a',Buffer.from('{\\rtf1')],['a',Buffer.alloc(3)]])
    assert.equal(await open(...args),null)
  assert.equal(workers.length,0)
  for (const [engine,preferred,data,kind] of [['word','word',docx,'docx'],['wps','wps',doc,'doc'],['word','wps',doc,'docx']]) {
    const ready=open('a',data,kind), child=last()
    assert.deepEqual(child.options,{ext:data===doc?'doc':'docx',kind,pdf:false})
    const input=child.stdin.read()
    assert.equal(input.readUInt32BE(0),data.length)
    assert.deepEqual(input.subarray(4),data)
    child.reply({engine,preferred,pages})
    assert.deepEqual(await ready,{engine,preferred,pages})
    assert.equal(await open(),null)
    assert.equal(await read(1,'a',other),null)
    cancel('a',other)
    for(const n of [0,-1,3,1.5,'1'])assert.equal(await read(n),null)
    const first=read(2),second=read(1)
    assert.equal(child.stdin.read().toString(),'2\n')
    child.reply(png)
    assert.deepEqual(await first,png)
    assert.equal(child.stdin.read().toString(),'1\n')
    child.reply(png)
    assert.deepEqual(await second,png)
    const stale=read(1)
    cancel()
    assert(child.signal.aborted)
    const next=open(), replacement=last()
    child.reply(png)
    child.emit('close',0)
    assert.equal(await stale,null)
    replacement.reply({engine,preferred:null,pages})
    assert.equal((await next).engine,engine)
    owner.sender.emit('did-navigate')
    assert(replacement.signal.aborted)
    assert.equal(await read(1),null)
  }
  for (const meta of [{engine:'wps',preferred:'other',pages},{engine:'word',preferred:'word',pages:[[8000,2]]},
      {engine:'other',preferred:null,pages},Buffer.from('not json')]) {
    const result=open()
    last().reply(meta)
    assert.equal(await result,null)
    assert(last().signal.aborted)
  }
  for (const bytes of [pdf,Buffer.from('%PDF-1.4'),png]) {
    const result=open('a',doc,'doc','pdf'), child=last()
    assert.equal(child.options.pdf,true)
    child.stdin.read()
    child.reply({engine:'word',preferred:'word'})
    await new Promise(setImmediate)
    assert.equal(child.stdin.read().toString(),'pdf\n')
    child.reply(bytes)
    assert.deepEqual(await result,bytes===pdf?{pdf,engine:'word',preferred:'word'}:null)
    assert(child.signal.aborted)
  }
  for (const bad of [pdf,Buffer.alloc(4),null]) {
    const ready=open(), child=last()
    child.reply({engine:'word',preferred:'word',pages})
    await ready
    const pending=read(1)
    if (bad) child.reply(bad)
    else child.emit('close',1)
    assert.equal(await pending,null)
    assert(child.signal.aborted)
  }
  const all=['x','y','z'].map(id=>open(id))
  assert.equal(await open('overflow'),null)
  owner.sender.emit('render-process-gone')
  assert.deepEqual(await Promise.all(all),[null,null,null])
  assert.equal(owner.sender.listenerCount('destroyed'),0)
  console.log('PASS Windows Word bridge: DOC/DOCX, isolated IDs, writer choice, framed pages, cancellation, fallback PDF and limits')
}
run().catch(e=>{console.error(e);process.exit(1)})
