(()=>{
const {BrowserWindow,ipcMain,dialog}=require('electron'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const base=path.join(process.resourcesPath,'weave','services')
function localId(){try{return fs.readFileSync(path.join(process.env.T3CODE_HOME,'userdata','environment-id'),'utf8').trim()}catch{return null}}
let win,owner,reviewing=false;
let unlink=()=>{};
function bindMonitor(parent,popup){
 unlink()
 owner=parent.webContents
 const close=()=>{if(!popup.isDestroyed())popup.destroy()}
 parent.once('closed',close)
 unlink=()=>{parent.removeListener('closed',close);owner=null;unlink=()=>{}}
}
function exec(a){
 return new Promise(resolve=>{
 const p=cp.execFile(process.env.TP_PYTHON,['-B','-X','utf8',path.join(base,'backend.py')],{windowsHide:true,timeout:75000,maxBuffer:10*1024*1024,env:{...process.env,NO_PROXY:'127.0.0.1,localhost',no_proxy:'127.0.0.1,localhost'}},(err,out)=>{
 try{if(err)throw err;resolve(JSON.parse(out))}catch{resolve({error:'无法读取研究工具数据'})}
 });p.stdin.on('error',()=>{});p.stdin.end(JSON.stringify(a))
 })
}
ipcMain.handle('t3-research',async(e,a)=>{
 try{
 const detached=win&&!win.isDestroyed()&&e.sender===win.webContents;
 if(!e.senderFrame||e.senderFrame!==e.sender.mainFrame||!a||typeof a.op!=='string')throw Error();
 if(detached){
  if(!['monitor','focus'].includes(a.op))throw Error()
 }else if(!/^t3code:\/\/app(?:\/|$)/.test(e.senderFrame.url)||(!['monitor','window'].includes(a.op)&&(!a.env||a.env!==localId())))return {error:'仅支持本机项目'};
 if(a.op==='window'){
  const parent=BrowserWindow.fromWebContents(e.sender)
  if(!parent||parent.isDestroyed())throw Error()
  if(!win||win.isDestroyed()){
   win=new BrowserWindow({title:'实验监控 · Agent Weave',width:650,height:840,minWidth:380,minHeight:430,autoHideMenuBar:true,webPreferences:{preload:path.join(base,'pop.cjs'),sandbox:true,webSecurity:true,contextIsolation:true,nodeIntegration:false}})
   win.setMenu(null);win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',ev=>ev.preventDefault())
   const popup=win
   bindMonitor(parent,popup)
   popup.once('closed',()=>{if(win===popup){unlink();win=null}})
   try{await popup.loadFile(path.join(base,'pop.html'))}
   catch(error){if(!popup.isDestroyed())popup.destroy();throw error}
   if(win!==popup||popup.isDestroyed())return {}
  }else{
   bindMonitor(parent,win)
  }
  if(win){win.restore();win.show();win.focus()}return {}
 }
 if(a.op==='focus'&&detached&&owner&&!owner.isDestroyed()){
  owner.send('t3-research-open',a.tid);const parent=BrowserWindow.fromWebContents(owner);parent?.show();parent?.focus();return {}
 }
 if(!['monitor','stats','toc','attach','detach','brief','review','results','summary'].includes(a.op))throw Error()
 if(a.op==='review'||a.op==='summary'){
  if(reviewing)return {error:'已有评审请求正在提交'}
  reviewing=true
  try{
   const q=await dialog.showMessageBox(BrowserWindow.fromWebContents(e.sender),{type:'question',title:'确认使用模型额度',message:'新建 '+a.models.length+' 个独立会话并发送'+(a.op==='summary'?'各份评审结果':'材料')+'？',detail:a.models.map(m=>m.instanceId+' · '+m.model).join('\n')+'\n\n'+(a.history?'附最近 12 条对话摘录。':'不附对话历史。')+'采用需审批模式，模型可能额外请求工具。',buttons:['取消','确认发送'],cancelId:0,defaultId:0})
   if(q.response!==1)return {error:'已取消'}
   return await exec(a)
  }finally{reviewing=false}
 }
 return await exec(a)
 }catch{return {error:'操作不可用，请在本机 Agent Weave 主窗口重试'}}
})
})();/* EndT3ResearchIPC */

;/*T3 Research V2*/
