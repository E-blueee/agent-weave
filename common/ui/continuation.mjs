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

async function localProjectMemoryTurn(input) {
  try{
    const q=input.message.text;
    if (!q.trim() || q.trimStart().startsWith('/') || input.restartContinuationOfRunId) return '';
    if(await localCtxModeFile(input.threadId)!=='team')return '';
    const result=await localProjectMemoryCall({op:'context',handoff:!!input.handoff,q:q.slice(0,1400),tid:input.threadId,run:input.runId,agent:input.modelSelection.instanceId||input.providerThread.providerInstanceId,native:input.providerThread.nativeThreadRef?.nativeId||'',fresh:input.nativeThreadHasTurns===false},900);
    if(!result?.text || typeof result.text!=='string' || result.text.length>5000)return '';
    return result.text.trimEnd();
  }catch{return ''}
}

function localMemoryEffect(input){return $f(()=>localProjectMemoryTurn(input))}


;function lgMillis(stamp){
 if(Number.isFinite(stamp?.epochMilliseconds))return stamp.epochMilliseconds;
 return typeof stamp==='string'?Date.parse(stamp):NaN;
}
// Same strict frame in the renderer and runtime. No evaluation of generated commands.
function lgRoundOptions(){return [5,10,20,40]}
function lgMaxRounds(){return lgRoundOptions().at(-1)}
// T3GoalWorkFirstV1
function lgFrame(objective,id,step,limit){
 return '【T3 持续目标 · '+step+'/'+limit+' · '+id+'】\n'+objective+
  '\n\n【本轮要求】先核对已有成果，在原目标和已授权范围内继续。某一步受阻时，暂存该项，先做其他可独立完成的工作或验证可行替代方案。不得代替用户授权、改变验收标准或重复失败操作。用户要求暂停时立即停。'+
  '回复末行只写一个标记。已核验达标写 [T3:DONE]。仍有具体可推进的工作，说明进展和下一步，写 [T3:NEXT]。只有剩余工作都依赖用户决定、授权或缺少必要条件时才写 [T3:BLOCKED]。有未决事项时，在标记上一行写「待确认：」和具体问题，即使其他工作还能继续。不要为凑轮次空转。';
}
function lgLegacyFrame(objective,id,step,limit){
 return '【T3 持续目标 · '+step+'/'+limit+' · '+id+'】\n'+objective+
  '\n\n【本轮要求】在当前权限和用户要求内推进目标，先核对已有成果，不重复执行。回复末行单独写一个标记：已核验完成写 [T3:DONE]；需要用户决定、授权或遇到阻塞写 [T3:BLOCKED]；有明确进展且仍可自主推进写 [T3:NEXT]。禁止仅为延长工作而继续。';
}
function lgRead(msg){
 if(msg?.role!=='user'||msg.attachments?.length||!msg.text?.startsWith('【T3 持续目标 · ')||msg.text.length>8600)return;
 const match=/^【T3 持续目标 · ([1-9]\d?)\/([1-9]\d?) · ([0-9a-f]{16})】\n([\s\S]+)\n\n【本轮要求】/.exec(msg.text);
 if(!match)return;
 const [,a,b,id,objective]=match,step=Number(a),limit=Number(b);
 if(step>limit||!lgRoundOptions().includes(limit)||!objective.trim()||Array.from(objective).length>4000||(msg.text!==lgFrame(objective,id,step,limit)&&msg.text!==lgLegacyFrame(objective,id,step,limit)))return;
 if(step===1?(msg.createdBy!=='user'||!['web','mobile'].includes(msg.creationSource)):
   (msg.createdBy!=='agent'||msg.creationSource!=='server'||msg.id!=='t3goal-'+id+'-'+step))return;
 return {objective,id,step,limit};
}
function lgResult(messages,runId){
 const last=messages.findLast(m=>m.runId===runId&&m.role==='assistant'&&m.text?.trim());
 if(!last||last.streaming)return '';
 return /^\[T3:(DONE|NEXT|BLOCKED)\]$/.exec(last.text.trim().split('\n').at(-1).trim())?.[1]||'';
}
// A run can continue once, only on an explicit final marker. Never sweep historical chats.
function lgContinuation(snapshot,runId,frame){
 const {thread,runs,messages}=snapshot;
 const run=runs.find(x=>x.id===runId);
 if(!run||run.status!=='completed'||!run.completedAt||!(Math.abs(Date.now()-lgMillis(run.completedAt))<10000)||run.threadId!==thread.id||
    thread.deletedAt||thread.archivedAt||thread.settledOverride==='settled'||thread.snoozedUntil||
    run.providerThreadId!==thread.activeProviderThreadId||run.outputSchema!=null||
    thread.interactionMode==='plan'||run.modelSelection?.instanceId!==thread.modelSelection?.instanceId||
    !run.modelSelection?.model||run.modelSelection.model!==thread.modelSelection?.model||
    run.providerInstanceId!==run.modelSelection.instanceId||
    runs.some(x=>x.ordinal>run.ordinal||['queued','preparing','starting','running'].includes(x.status))||
    snapshot.runtimeRequests?.some(x=>x.status==='pending')||
    snapshot.providerThreads?.some(x=>x.id===run.providerThreadId&&(x.driver==='codex'&&x.goal!=null||x.goal?.status==='active'||x.pendingBackgroundTasks?.length)))return;
 const original=messages.find(x=>x.id===run.userMessageId&&x.runId===runId),item=lgRead(original);
 if(!item||item.id!==frame.id||item.step!==frame.step||item.limit!==frame.limit||item.objective!==frame.objective||
    item.step>=item.limit||messages.some(x=>x.runId===runId&&x.role==='user'&&x.id!==original.id)||
    lgResult(messages,runId)!=='NEXT')return;
 const next=item.step+1,key='t3goal-'+item.id+'-'+next;
 return {type:'message.dispatch',commandId:'command:'+key+':'+runId,messageId:key,threadId:thread.id,
   text:lgFrame(item.objective,item.id,next,item.limit),attachments:[],modelSelection:run.modelSelection,
   dispatchMode:{type:'start_immediately'},createdBy:'agent',creationSource:'server'};
}
function lgEvents(){
 const pending=new Map();
 return event=>{
  if(event.type==='message.updated'&&event.payload?.role==='user'){
   const frame=lgRead(event.payload);
   if(frame&&frame.step<frame.limit&&event.payload.runId){
    if(pending.size>=512)pending.delete(pending.keys().next().value);
    pending.set(event.payload.runId,{frame,threadId:event.threadId});
   }
   return;
  }
  if(event.type!=='run.updated'||!pending.size)return;
  const r=event.payload,watch=pending.get(r.id);
  if(!watch||!['completed','failed','interrupted','rolled_back','cancelled','canceled'].includes(r.status))return;
  pending.delete(r.id);
  if(r.status==='completed'&&watch.threadId===event.threadId)return watch.frame;
 };
}
function lgInstallWorker(store,manager){
 const onEvent=lgEvents();
 return Xi(Bp(store.streamDomainEvents,event=>{
  if(event.type!=='message.updated'&&event.type!=='run.updated')return K;
  return W(function*(){
   const frame=onEvent(event);if(!frame)return;
   const id=event.payload.id;
   const snapshot=yield*store.getThreadRecords(event.threadId,['runs','messages','providerThreads','runtimeRequests'],{messageRunIds:[id]});
   const command=lgContinuation(snapshot,id,frame);
   if(command)yield*manager.dispatch(command);
  }).pipe(vc(()=>iu('t3.goal.continuation.skipped',{runId:event.runId})));
 }));
}
// Re-check inside T3's per-thread dispatch lock. A newer user turn always wins.
function lgAccept(data,cmd){
 const last=data.runs.reduce((a,x)=>!a||a.ordinal<x.ordinal?x:a,null);
 if(!last||last.status!=='completed'||!(Math.abs(Date.now()-lgMillis(last.completedAt))<10000)||last.providerThreadId!==data.thread.activeProviderThreadId||
    last.modelSelection.instanceId!==cmd.modelSelection.instanceId||last.modelSelection.model!==cmd.modelSelection.model||
    data.thread.modelSelection.instanceId!==cmd.modelSelection.instanceId||data.thread.modelSelection.model!==cmd.modelSelection.model||
    data.thread.archivedAt||data.thread.deletedAt||data.thread.interactionMode==='plan'||data.thread.settledOverride==='settled')return false;
 return cmd.commandId==='command:'+cmd.messageId+':'+last.id;
}
