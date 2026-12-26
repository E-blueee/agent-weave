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

// This instruction contains no retrieved data and does not grant filesystem access.
function localMemoryFilePolicy(q) {
  if (!/记住|记一下|记下|记忆|记到|牢记|以后默认|帮我记录|\bremember\b|\bproject memory\b|(?:agents|memory)\.md/i.test(q)) return '';
  return /[\u3400-\u9fff]/.test(q)
    ? '【T3 记忆】记忆请求交由 T3 记忆管理按设置处理。除非用户明确要求写文件，不得为记忆新建或修改 AGENTS.md、MEMORY.md 等文件。继续遵守已有项目指令。不要直接写数据库或在未确认时声称已保存。'
    : '[T3 memory] Leave memory requests to T3 Memory according to its settings. Unless the user explicitly requests a file edit, never create or update AGENTS.md, MEMORY.md or other files to store memory. Respect existing project instructions. Do not write directly to the database or claim an unconfirmed save.';
}

async function localProjectMemoryTurn(input) {
  let policy='';
  try{
    const q=input.message.text;
    if (!q.trim() || q.trimStart().startsWith('/') || input.restartContinuationOfRunId) return '';
    policy=localMemoryFilePolicy(q);
    if(await localCtxModeFile(input.threadId)!=='team')return policy;
    const result=await localProjectMemoryCall({op:'context',handoff:!!input.handoff,q:q.slice(0,1400),tid:input.threadId,run:input.runId,agent:input.modelSelection.instanceId||input.providerThread.providerInstanceId,native:input.providerThread.nativeThreadRef?.nativeId||'',fresh:input.nativeThreadHasTurns===false},900);
    const notes=typeof result?.text==='string' && result.text.length<=5000 ? result.text.trimEnd() : '';
    return [notes,policy].filter(Boolean).join('\n');
  }catch{return policy}
}

function localMemoryEffect(input){return $f(()=>localProjectMemoryTurn(input))}


;function lgMillis(stamp){
 if(Number.isFinite(stamp?.epochMilliseconds))return stamp.epochMilliseconds;
 return typeof stamp==='string'?Date.parse(stamp):NaN;
}
/*TP_GOAL_FRAME*/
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
 const root=lgRestartRoot(runs,run),chain=root?lgRestartChain(runs,messages,root):[];
 if(chain.at(-1)?.id!==run.id)return;
 const original=messages.find(x=>x.id===root.userMessageId&&x.runId===root.id),item=lgRead(original);
 if(!item||frame&&(item.id!==frame.id||item.step!==frame.step||item.limit!==frame.limit||item.objective!==frame.objective)||
    item.step>=item.limit||messages.some(x=>x.runId===root.id&&x.role==='user'&&x.id!==original.id)||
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
  if(event.type!=='run.updated')return;
  const r=event.payload,watch=r&&pending.get(r.id);
  if(r?.restartContinuationOfRunId&&r.status==='completed'){
   if(watch)pending.delete(r.id);
   return {frame:watch?.frame||null,threadId:event.threadId,runId:r.id,restart:true};
  }
  if(!pending.size||!watch||!['completed','failed','interrupted','rolled_back','cancelled','canceled'].includes(r.status))return;
  pending.delete(r.id);
  if(r.status==='completed'&&watch.threadId===event.threadId)return {frame:watch.frame,threadId:event.threadId,runId:r.id};
 };
}
function lgInstallWorker(store,manager){
 const onEvent=lgEvents();
 return Xi(Bp(store.streamDomainEvents,event=>{
  if(event.type!=='message.updated'&&event.type!=='run.updated')return K;
  return W(function*(){
   const trigger=onEvent(event);if(!trigger)return;
   const id=trigger.runId;
   let snapshot=yield*store.getThreadRecords(event.threadId,['runs','messages','providerThreads','runtimeRequests'],{messageRunIds:[id]});
   if(trigger.restart){
    const runs=snapshot.runs||[],ids=[id],seen=new Set(ids),tail=runs.find(r=>r.id===id);
    for(let current=tail;current?.restartContinuationOfRunId;){
     const previous=runs.find(r=>r.id===current.restartContinuationOfRunId);
     if(!previous||seen.has(previous.id))break;
     seen.add(previous.id);ids.push(previous.id);current=previous;
    }
    if(ids.length>1){
     const records=yield*store.getThreadRecords(event.threadId,['messages'],{messageRunIds:ids});
     snapshot={...snapshot,messages:records.messages};
    }
   }
   const command=lgContinuation(snapshot,id,trigger.frame);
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
