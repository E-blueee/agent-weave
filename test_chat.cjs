// Isolated IPC test. No Electron instance, browser, real profile or network.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const EventEmitter=require('node:events'), {randomUUID}=require('node:crypto');
const handlers={}, host=new EventEmitter(), win=new EventEmitter();
let answer=1, reads=0, wc, rows=[{role:'user',text:'test',mid:'1'},{role:'assistant',text:'done',mid:'2'}];
Object.assign(host,{getZoomFactor:()=>1,mainFrame:{url:'t3code://app/'},isDestroyed:()=>false,send(){}});
Object.assign(win,{webContents:host,isDestroyed:()=>false,getContentSize:()=>[900,800],
  contentView:{addChildView(){},removeChildView(){}}});
const electron={
  ipcMain:{handle:(k,v)=>handlers[k]=v,on:(k,v)=>handlers[k]=v},
  BrowserWindow:{fromWebContents:()=>win},dialog:{showMessageBox:async()=>({response:answer})},
  WebContentsView:class {
    constructor({webPreferences:p}){
      assert(p.sandbox&&p.contextIsolation&&!p.nodeIntegration&&!p.preload);
      this.webContents=wc=Object.assign(new EventEmitter(),{
        session:{setPermissionRequestHandler(){},setPermissionCheckHandler(){}},setWindowOpenHandler(){},
        getURL(){return this.url},async loadURL(url){this.url=url;this.emit('did-finish-load')},
        async executeJavaScriptInIsolatedWorld(id,[{code}]){
          assert(id>0);new vm.Script(code);reads++;return {messages:rows,title:'Example'};
        },close(){},isDestroyed:()=>false
      });
    }
    setBounds(){}
  }
};
vm.runInNewContext(fs.readFileSync(0,'utf8'),{
  require:k=>k==='electron'?electron:require(k),process,URL,Buffer,setTimeout,clearTimeout
});
const project=randomUUID(),token=randomUUID(),ev={sender:host,senderFrame:host.mainFrame};
const call=(op,opts={},event=ev)=>handlers['t3-project-chat-v1'](event,{op,project,token,...opts});
(async()=>{
  const opts={mode:'history',rect:{x:0,y:42,width:600,height:600},link:'https://chatgpt.com/c/test-session'};
  assert((await call('open',opts,{...ev,senderFrame:{url:'https://chatgpt.com/'}})).error);
  assert((await call('open',{...opts,link:'https://example.org/c/test-session'})).error);
  assert(!(await call('open',opts)).error);
  assert((await call('sync')).error);
  assert.equal(reads,0);
  answer=0;
  assert(!(await call('sync')).error);
  const [saved]=(await call('list')).rows;
  assert.equal(saved.count,2);
  assert.equal((await call('list',{project:randomUUID()})).rows.length,0);
  rows=[rows[1],{role:'user',text:'another',mid:'3'}];
  await call('sync');
  assert.equal((await call('list')).rows[0].count,3);
  rows=[{role:'user',text:'unrelated',mid:'4'}];
  await call('sync');
  assert.equal((await call('list')).rows[0].count,3);
  await wc.loadURL('https://chatgpt.com/c/other-test');
  await call('close');
  assert.equal(reads,3);
  answer=1;await call('forget',{id:saved.id});
  assert.equal((await call('list')).rows.length,1);
  answer=0;assert((await call('forget',{id:saved.id})).removed);
  assert.equal((await call('list')).rows.length,0);
  console.log('PASS project consent, origin, overlap, navigation, local removal');
})().catch(e=>{console.error(e);process.exit(1)});
