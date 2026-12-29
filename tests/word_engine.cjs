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
let desktop, licensed=true, mime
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
      setImmediate(cb,null,desktop)
    },
    spawn(file,args){
      assert.equal(file,'/usr/bin/bwrap')
      assert(args.includes('--unshare-all'))
      assert(!args.includes(desktop))
      const stdin=new PassThrough(),stdout=new PassThrough(),config=new PassThrough()
      const proc=Object.assign(new EventEmitter(),{stdin,stdout,stdio:[stdin,stdout,null,config]})
      calls.push({args,config})
      stdin.on('finish',()=>{
        stdout.end('%PDF-test')
        setImmediate(()=>proc.emit('close',0))
      })
      return proc
    }
  }
}
new Function('require','process',source)(name=>modules[name],{platform:'linux',resourcesPath:'/app',env})
const open = (kind='docx')=>handlers['aw-word-preview'](event,'test',Buffer.from('504b0304','hex'),kind)
async function test() {
  desktop='wps-office-wps.desktop'
  assert.equal((await open()).engine,'wps')
  assert.match(mime,/wordprocessingml/)
  assert(calls[0].args.includes('/worker.py'))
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
  assert.equal(event.sender.listenerCount('destroyed'),0)
  console.log('PASS Word association, isolation, license, fallback, cancellation and IPC scope')
}
test().catch(error=>{console.error(error);process.exitCode=1})
