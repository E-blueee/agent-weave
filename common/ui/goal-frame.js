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

// T3 restart continuations belong to the same goal round as their source run.
function lgRestartNext(runs,run){
 let next;
 for(const r of runs||[]){
  if(r?.restartContinuationOfRunId!==run?.id||r.status==='rolled_back')continue;
  if(!next||(r.ordinal??0)<(next.ordinal??0))next=r;
 }
 return next;
}
function lgRestartRoot(runs,run){
 const byId=new Map((runs||[]).map(r=>[r.id,r])),seen=new Set();
 let current=run;
 while(current?.restartContinuationOfRunId!=null){
  if(seen.has(current.id))return;
  seen.add(current.id);
  const previous=byId.get(current.restartContinuationOfRunId);
  if(!previous)return;
  current=previous;
 }
 return current;
}
function lgRestartMessage(message,run){
 return !!message&&message.id===run.userMessageId&&message.runId===run.id&&message.role==='user'&&
  message.createdBy==='agent'&&message.creationSource==='server'&&!message.attachments?.length&&!message.streaming;
}
function lgRestartChain(runs,messages,root){
 if(!root)return [];
 const chain=[root],seen=new Set([root.id]);
 for(let hops=0;hops<(runs?.length||0);hops++){
  const next=lgRestartNext(runs,chain.at(-1));
  if(!next||seen.has(next.id))break;
  const message=(messages||[]).find(m=>m.id===next.userMessageId&&m.runId===next.id);
  if(!lgRestartMessage(message,next)||
     (messages||[]).some(m=>m.runId===next.id&&m.role==='user'&&m.id!==message.id)||
     next.providerInstanceId!==root.providerInstanceId||next.providerThreadId!==root.providerThreadId||
     next.modelSelection?.instanceId!==root.modelSelection?.instanceId||
     next.modelSelection?.model!==root.modelSelection?.model)break;
  seen.add(next.id);chain.push(next);
 }
 return chain;
}
