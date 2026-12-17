async function localCtxModeFile(tid,write){
 if(typeof tid!=='string'||!tid.trim()||tid.length>1024)throw Error('无效的会话');
 const [fs,path,os,crypto]=await Promise.all([import('node:fs/promises'),import('node:path'),import('node:os'),import('node:crypto')]);
 const dir=path.join(os.homedir(),'.agent-weave-desktop/context');
 const file=path.join(dir,crypto.createHash('sha256').update(tid).digest('hex')+'.json');
 if(write===undefined){
  let data;
  try{data=await fs.readFile(file,'utf8')}catch(err){if(err.code==='ENOENT')return 'team';throw err}
  const mode=JSON.parse(data).mode;
  if(!['team','native','review'].includes(mode))throw Error('上下文设置损坏');
  return mode
 }
 if(!['team','native','review'].includes(write))throw Error('无效的模式');
 await fs.mkdir(dir,{recursive:true,mode:0o700});
 const tmp=file+'.'+crypto.randomUUID();
 await fs.writeFile(tmp,JSON.stringify({mode:write}),{mode:0o600,flag:'wx'});
 try{await fs.rename(tmp,file)}finally{await fs.unlink(tmp).catch(()=>{})}
 return write
}
;require('electron').ipcMain.handle('local-ctx-mode-v1',async(event,arg)=>{
 const frame=event.senderFrame;
 if(!frame||frame!==event.sender.mainFrame||!/^t3code:\/\/app(?:\/|$)/.test(frame.url))return {error:'仅本机桌面可用'};
 try{
  const fs=require('node:fs/promises'),path=require('node:path');
  const env=(await fs.readFile(path.join(process.env.T3CODE_HOME||path.join(require('os').homedir(),'.t3'),'userdata/environment-id'),'utf8')).trim();
  if(arg?.env!==env)return {remote:true};
  if(arg.op==='read'||arg.op==='save'){
   const mode=await localCtxModeFile(arg.tid,arg.op==='save'?arg.mode:undefined);
   if(arg.op==='save')for(const w of require('electron').BrowserWindow.getAllWindows()){
    if(!w.isDestroyed()&&/^t3code:\/\/app(?:\/|$)/.test(w.webContents.getURL()))w.webContents.send('local-ctx-changed-v1',arg.tid,mode)
   }
   return {mode}
  }
  if(!['preview','pick'].includes(arg.op)||!arg.project)return {error:'尚未关联本机项目'};
  const v=await localProjectMemoryCall({op:'view',thread:arg.tid},3000);
  if(v.error)return {error:v.error};
  const project=v.projects.find(p=>p.t3===arg.project&&p.state==='正常');
  if(!project||v.activeProject&&v.activeProject!==arg.project)return {error:'项目尚未关联或已更改'};
  if(arg.op==='preview')return await localProjectMemoryCall({op:'preview',pid:project.id,q:String(arg.q||'').slice(0,1400)},2500);
  return {notes:v.notes.filter(n=>n.state==='有效'&&(n.pid===project.id||n.pid==='')).map(n=>({kind:n.kind,body:n.body,global:!n.pid}))};
 }catch{return {error:'无法读取或保存上下文设置'}}
});
