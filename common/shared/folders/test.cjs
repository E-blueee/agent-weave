// Offline tests. Fake project IDs and picker results; no calls to user projects.
const assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm')
const load=name=>fs.readFileSync(require('node:path').join(__dirname,name),'utf8')
const adapter=(os,name)=>load('../../../'+os+'/'+name)
const {mfLocal,mfAppend,mfChange,mfRows}=Function(adapter('windows','folders.js')+load('model.js')+
  ';return {mfLocal,mfAppend,mfChange,mfRows}')()
const p={id:'sample',environmentId:'local',workspaceRoot:'D:\\Lab\\main',trackedFolders:[
  {path:'D:\\Lab\\main\\repo',name:'repo',discovered:true},{path:'C:\\old',name:'old'}]}
assert.deepEqual(mfLocal([p,{...p,environmentId:'remote'},{...p,isScratch:true},{...p,workspaceRoot:'/home/test'}],'local'),[p])
assert.equal(mfChange(p,mfRows(p)),null)
let first=mfAppend(p,mfRows(p),['C:\\doc 1','C:\\资料','C:/OLD/','d:\\lab','D:/LAB/MAIN/','D:\\Lab\\main\\repo'])
assert.equal(first.rows.length,3)
let {rows}=mfAppend(p,first.rows,['D:\\example','C:/资料','D:\\other','/tmp'])
assert.equal(rows.length,5)
assert.deepEqual(mfChange(p,rows.slice(1)),{environmentId:'local',input:{projectId:'sample',
 trackFolders:[{path:'C:\\doc 1',name:'doc 1'},{path:'C:\\资料',name:'资料'},
               {path:'D:\\example',name:'example'},{path:'D:\\other',name:'other'}],untrackFolders:['C:\\old']}})
assert.equal(mfAppend(p,[],Array.from({length:140},(_,i)=>'D:\\other'+i)).rows.length,128)
assert.equal(mfAppend({...p,workspaceRoot:'D:\\'},[],['C:\\docs','D:\\docs']).rows.length,2)
assert.equal(mfChange(p,mfAppend(p,[],['C:\\OLD']).rows),null)
assert.equal(p.trackedFolders.length,2)
console.log('PASS local only, cross-drive batches, duplicates, non-ASCII, roots, removal, discovery, limit, no-op')
;(async()=>{
 let pick, options, cancelled=false
 const frame={url:'t3code://app/#/draft/test'}, event={sender:{mainFrame:frame},senderFrame:frame}
 const electron={ipcMain:{handle:(name,fn)=>{assert.equal(name,'personal:pick-project-folders');pick=fn}},
  BrowserWindow:{fromWebContents:()=>({isDestroyed:()=>false})},
  dialog:{showOpenDialog:async(w,o)=>{options=o;return {canceled:cancelled,filePaths:['C:\\a','C:\\b']}}}}
 const native=os=>load('picker.cjs').replace('/*NATIVE_OPTIONS*/',adapter(os,'native.js'))
 vm.runInNewContext(native('windows'),{require:()=>electron})
 await assert.rejects(pick({...event,senderFrame:{...frame}},'C'))
 await assert.rejects(pick(event,'other'))
 frame.url='https://example.invalid/'
 await assert.rejects(pick(event,'D'))
 frame.url='t3code://app/'
 assert.deepEqual(await pick(event,'C'),['C:\\a','C:\\b'])
 assert.equal(options.defaultPath,'C:\\')
 assert.ok(options.properties.includes('openDirectory')&&options.properties.includes('multiSelections'))
 cancelled=true
 assert.equal((await pick(event,'D')).length,0)
 assert.equal(options.defaultPath,'D:\\')
 vm.runInNewContext(native('linux'),{require:()=>electron})
 await assert.rejects(pick(event,'C'))
 await pick(event,'')
 assert.equal(options.defaultPath,undefined)
 assert.ok(options.properties.includes('multiSelections'))
 console.log('PASS native picker: C/D, multi-select, cancellation, frame and origin checks')
})().catch(e=>{console.error(e);process.exitCode=1})
