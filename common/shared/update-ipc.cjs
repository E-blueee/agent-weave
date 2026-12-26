;(()=>{
 const {ipcMain,dialog,BrowserWindow}=require('electron');
 const {execFile}=require('node:child_process');
 const {isAbsolute,dirname}=require('node:path');
 const {TP_UPDATE_ENTRY:entry,TP_PYTHON:python,TP_RUNNING_BUILD:running}=process.env;
 const reviewed=new WeakMap();
 let job=null;
 function invoke(action,expected){
  const args=['-B','-X','utf8',entry,'panel-'+action];
  if(expected)args.push('--expected',expected);
  return new Promise(resolve=>execFile(python,args,{cwd:dirname(entry),windowsHide:true,maxBuffer:65536,
   encoding:'utf8',env:{...process.env,GH_PROMPT_DISABLED:'1',GIT_TERMINAL_PROMPT:'0',GCM_INTERACTIVE:'Never'}},
   (err,data)=>{
    if(err)return resolve({error:'failed'});
    try{resolve({...JSON.parse(data),running})}catch{resolve({error:'failed'})}
   }))
 }
 ipcMain.handle('aw-personal-update',async(event,action,lang)=>{
  const {sender,senderFrame:frame}=event;
  if(!frame||frame!==sender.mainFrame||!/^t3code:\/\/app(?:\/|$)/.test(frame.url)||
     !['status','check','check-main','check-dev','install','rollback'].includes(action))return {error:'forbidden'};
  if(!entry||!python||!isAbsolute(entry)||!isAbsolute(python)||!running)return {error:'launcher'};
  if(job)return action==='status'?job:{error:'busy'};
  const previous=reviewed.get(sender);
  const task=async()=>{
   let expected;
   if(action==='install'||action==='rollback'){
    const install=action==='install';
    expected=install?previous?.available&&(previous.review||previous.tip):previous?.previous;
    const parent=BrowserWindow.fromWebContents(sender);
    if(!parent||!expected)return {error:'changed'};
    const zh=lang==='zh',tag=install?previous.version:expected;
    const switching=install&&previous.target&&previous.target!==previous.channel;
    const ok=switching?(zh?'切换渠道并安装':'Switch channel and install'):
     install?(zh?'下载并安装':'Download and install'):(zh?'回退版本':'Roll back');
    const channel=switching?(zh?'源码分支将从 '+previous.channel+' 切换到 '+previous.target+'。':
     'The checkout will switch from '+previous.channel+' to '+previous.target+'. '):'';
    const answer=await dialog.showMessageBox(parent,{type:'question',title:'Agent Weave',
     message:ok+' · '+tag,detail:channel+(zh?'下次启动 Agent Weave 时生效。不会自动退出，也不会回退聊天记录。':
     'Applies on next launch. Agent Weave stays open and chat data is unchanged.'),
     buttons:[zh?'取消':'Cancel',ok],cancelId:0,defaultId:0});
    if(answer.response!==1||sender.isDestroyed()||sender.mainFrame!==frame)return {cancelled:true};
   }
   const result=await invoke(action,expected);
   if(!result.error)reviewed.set(sender,result);
   return result
  };
  job=task().catch(()=>({error:'failed'})).finally(()=>{job=null});
  return job
 });
})();
