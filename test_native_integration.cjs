// Run in the repository root. No T3 profiles, accounts, network or model calls.
const {JSDOM}=require(process.argv[2]||"jsdom");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {execFileSync}=require("node:child_process");
const read=name=>fs.readFileSync(name,'utf8');
const ui=execFileSync(process.env.PYTHON||"python3",["-B","-c",
  "from common.bundle import research_ui; print(research_ui())"],{encoding:"utf8"});
const hooks=JSON.parse(read("common/ui/hooks.json"));
const find=(name,pos)=>Object.entries(hooks).find(([k])=>k.startsWith(name+'-'))[1].edits.find(([n])=>n===pos)[2];
const {window:w}=new JSDOM(`<form data-chat-composer-form="true"><span data-rx-tid="t"></span></form>
<div data-rx-file="paper.md" data-rx-thread="t"><p>selected</p></div><div data-item-path="item.md"></div>`,
  {runScripts:"outside-only",pretendToBeVisual:true});
const d=w.document;
w.ResizeObserver=class{observe(){}disconnect(){}};
const calls=[];
w.t3Research={call:async req=>{calls.push(req.op);return {error:"仅支持本机项目"}}};
w.eval(ui);
const thread={tid:"t",env:"other",model:"example",ctx:{usedPercentage:37},compactable:true};
w.rxApp.bind(thread);
let draft="";
w.rxApp.editor("t",{current:{canEdit:true,text:()=>draft,insert:x=>{draft+=x;}}});
const mention="application/x-t3code-composer-mention";
function event(node,type,types=[]){
 const e=new w.Event(type,{bubbles:true,cancelable:true,composed:true});
 Object.defineProperty(e,"dataTransfer",{value:{types}});
 node.dispatchEvent(e);
 return e;
}
(async()=>{
 try {
   let delivered=0;
   const form=d.querySelector("form");
   form.addEventListener('drop',()=>delivered++);
   for(const path of ["item.md","folder/"]){
     const file=d.querySelector("[data-item-path]");
     file.dataset.itemPath=path;
     event(file,"dragstart");
     assert.equal(event(form,"drop",[mention]).defaultPrevented,false);
   }
   const p=d.querySelector("p"), sel=w.getSelection();
   sel.selectAllChildren(p);
   event(p,"dragstart");
   assert.equal(event(form,"drop",[mention]).defaultPrevented,false);
   assert.equal(delivered,3);
   assert.equal(draft,"");
   event(p,"dragstart");
   assert.equal(event(form,"drop",["text/plain"]).defaultPrevented,true);
   assert.equal(draft,"【引用 paper.md】\n> selected");
   assert.equal(delivered,3);
   await w.rxApp.toc(thread);
   assert.match(d.querySelector(".rx main").textContent,/对话查找/);
   await w.rxApp.stats(thread);
   const panel=d.querySelector(".rx main");
   assert.match(panel.textContent,/37%/);
   assert.ok([...panel.querySelectorAll("button")].some(b=>b.textContent==="手动压缩"&&!b.disabled));
   assert.doesNotMatch(panel.textContent,/生成交接/);
   w.rxApp.review(thread);
   await new Promise(resolve=>setImmediate(resolve));
   assert.match(d.querySelector(".rx main").textContent,/只支持本机/);
   assert.deepEqual(calls,["toc","stats","results"]);
   const asked=[],selected={citation:{text:"hello",messageId:"1"}};
   const control={current:{show:item=>{asked.push(["popup",item.text]);return false}}};
   const ask=new Function("quickControl","u_","yg","return "+find("ThreadRouteView",921065)+"void u_.openDraft(yg(e))")(
     control,{openDraft:item=>asked.push(["side",item.text])},e=>e);
   let dismissed=0;
   const click=new Function("a","s","g","v","window","let x;"+find("ReadOnlyThreadTimeline",77841)+";return x")(
     ask,selected,false,()=>dismissed++,{getSelection:()=>null});
   click({});
   assert.equal(dismissed,0);
   click({shiftKey:true});
   control.current=null;
   click({});
   assert.deepEqual(asked,[["popup","hello"],["side","hello"],["side","hello"]]);
   assert.equal(dismissed,2);
   console.log("PASS native drops, selected text, remote fallback, side-chat routing and draft guard");
 }finally{w.rxApp.close();w.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

// No paid calls. Managed goal continuation must yield to native goals and survive T3 restart continuations.
{
 const frame=read("common/ui/goal-frame.js");
 const runtime=read("common/ui/continuation.mjs").replace("/*TP_GOAL_FRAME*/\n",frame);
 const runChecks=new Function(runtime.slice(runtime.indexOf("function lgMillis("),runtime.indexOf("function lgEvents("))+
   ";return {lgFrame,lgContinuation,lgRead,lgRoundOptions,lgRestartChain}");
 const {lgFrame,lgContinuation,lgRead,lgRoundOptions,lgRestartChain}=runChecks();
 const lgEvents=new Function(frame+";"+runtime.slice(runtime.indexOf("function lgEvents("),runtime.indexOf("function lgInstallWorker("))+
   ";return lgEvents")();
 const threadSource=read("common/ui/ThreadRouteView-30.js");
 const lgView=new Function(frame+";"+threadSource.slice(threadSource.indexOf("function lgDismissKey"),threadSource.indexOf("function useLocalGoal"))+
   ";return lgView")();
 assert.deepEqual(lgRoundOptions(),[5,10,20,40]);
 const modelSelection={instanceId:"test",model:"test"};
 const user={id:"user",text:lgFrame("unit test","abcdef1234567890",1,5),role:"user",createdBy:"user",creationSource:"web",runId:"run"};
 const snapshot={thread:{id:"thread",activeProviderThreadId:"session",modelSelection},
   runs:[{id:"run",status:"completed",completedAt:new Date().toISOString(),threadId:"thread",providerThreadId:"session",
     modelSelection,providerInstanceId:"test",ordinal:1,userMessageId:user.id}],
   messages:[user,{runId:"run",role:"assistant",text:"[T3:NEXT]"}]};
 const next=()=>lgContinuation(snapshot,"run",lgRead(user));
 assert.match(next().text,/2\/5/);
 for(const status of ["active","paused","blocked","complete"]){
   snapshot.providerThreads=[{id:"session",driver:"codex",goal:{status}}];
   assert.equal(next(),undefined);
 }
 snapshot.providerThreads=[];
 snapshot.runtimeRequests=[{status:"pending"}];
 assert.equal(next(),undefined);
 snapshot.runtimeRequests=[];
 snapshot.messages[1].text="[T3:DONE]";
 assert.equal(next(),undefined);

 const now=Date.now(),thread={id:"thread",activeProviderThreadId:"session",modelSelection};
 const goalUser={id:"goal-user",runId:"root-run",role:"user",createdBy:"user",creationSource:"web",
   text:lgFrame("继续研究","abcdef1234567891",1,5),attachments:[],streaming:false};
 const rootRun={id:"root-run",status:"cancelled",startedAt:new Date(now-3000000).toISOString(),
   completedAt:new Date(now-2400000).toISOString(),threadId:"thread",providerThreadId:"session",
   modelSelection,providerInstanceId:"test",ordinal:1,userMessageId:goalUser.id};
 const restartUser=(runId,id)=>({id,runId,role:"user",createdBy:"agent",creationSource:"server",
   text:"Continue where you left off.",attachments:[],streaming:false,notification:{source:{kind:"system"}}});
 const continuationRun={id:"cont-run",status:"completed",startedAt:new Date(now-2399000).toISOString(),
   completedAt:new Date(now-1000).toISOString(),threadId:"thread",providerThreadId:"session",
   modelSelection,providerInstanceId:"test",ordinal:2,userMessageId:"restart:root-run",restartContinuationOfRunId:rootRun.id};
 const contUser=restartUser(continuationRun.id,"restart:root-run");
 const answer="## 本轮进展\n\n补齐实验。\n\n待确认：nuScenes 原图挂载是否有办法恢复？\n\n[T3:NEXT]";
 const restartSnapshot={thread,runs:[rootRun,continuationRun],
   messages:[goalUser,contUser,{runId:continuationRun.id,role:"assistant",text:answer,streaming:false}],
   providerThreads:[],runtimeRequests:[]};
 const resumed=lgContinuation(restartSnapshot,continuationRun.id,null);
 assert.match(resumed.text,/2\/5/);
 assert.equal(resumed.commandId,"command:t3goal-abcdef1234567891-2:"+continuationRun.id);
 assert.equal(resumed.messageId,"t3goal-abcdef1234567891-2");
 assert.ok(lgRestartChain(restartSnapshot.runs,restartSnapshot.messages,rootRun).length===2);
 assert.match(lgContinuation(restartSnapshot,continuationRun.id,lgRead(goalUser)).text,/2\/5/);
 const midUser=restartUser("mid-run","restart:root-run"),tailUser=restartUser("tail-run","restart:mid-run");
 const midRun={...continuationRun,id:"mid-run",ordinal:3,status:"cancelled",completedAt:new Date(now-50000).toISOString(),
   userMessageId:midUser.id,restartContinuationOfRunId:rootRun.id};
 const tailRun={...continuationRun,id:"tail-run",ordinal:4,status:"completed",userMessageId:tailUser.id,
   restartContinuationOfRunId:midRun.id};
 const multiSnapshot={thread,runs:[rootRun,midRun,tailRun],
   messages:[goalUser,midUser,tailUser,{runId:tailRun.id,role:"assistant",text:"[T3:NEXT]",streaming:false}],
   providerThreads:[],runtimeRequests:[]};
 assert.equal(lgRestartChain(multiSnapshot.runs,multiSnapshot.messages,rootRun).length,3);
 const resumedMulti=lgContinuation(multiSnapshot,tailRun.id,null);
 assert.match(resumedMulti.text,/2\/5/);
 assert.equal(resumedMulti.commandId,"command:t3goal-abcdef1234567891-2:"+tailRun.id);
 restartSnapshot.messages[2].text="[T3:DONE]";
 assert.equal(lgContinuation(restartSnapshot,continuationRun.id,null),undefined);
 restartSnapshot.messages[2].text="[T3:NEXT]";
 restartSnapshot.messages.push({id:"side",runId:continuationRun.id,role:"user",createdBy:"user",
   creationSource:"web",text:"side request",attachments:[]});
 assert.equal(lgContinuation(restartSnapshot,continuationRun.id,null),undefined);
 restartSnapshot.messages.pop();
 restartSnapshot.messages[1]={...contUser,createdBy:"user"};
 assert.equal(lgContinuation(restartSnapshot,continuationRun.id,null),undefined);
 restartSnapshot.messages[1]=contUser;
 const missingUser={...restartSnapshot,thread:thread,messages:[goalUser,restartSnapshot.messages[2]]};
 assert.equal(lgContinuation(missingUser,continuationRun.id,null),undefined);
 const ordinary={...restartSnapshot,messages:[{...goalUser,text:"ordinary request"},contUser,restartSnapshot.messages[2]]};
 assert.equal(lgContinuation(ordinary,continuationRun.id,null),undefined);

 const events=lgEvents();
 events({type:"message.updated",threadId:"thread",payload:goalUser});
 let trigger=events({type:"run.updated",threadId:"thread",payload:{id:rootRun.id,status:"completed"}});
 assert.equal(trigger.frame.id,"abcdef1234567891");
 events({type:"message.updated",threadId:"thread",payload:goalUser});
 assert.equal(events({type:"run.updated",threadId:"thread",payload:{id:rootRun.id,status:"cancelled"}}),undefined);
 assert.equal(events({type:"run.updated",threadId:"thread",payload:{id:rootRun.id,status:"completed"}}),undefined);
 trigger=events({type:"run.updated",threadId:"thread",payload:{id:continuationRun.id,status:"completed",
   restartContinuationOfRunId:rootRun.id}});
 assert.equal(trigger.restart,true);
 assert.equal(trigger.runId,continuationRun.id);
 assert.equal(trigger.frame,null);
 assert.equal(events({type:"run.updated",threadId:"thread",payload:{id:continuationRun.id,status:"failed",
   restartContinuationOfRunId:rootRun.id}}),undefined);

 const viewData=(tail,patch={})=>({runs:[rootRun,tail],
   messages:[goalUser,contUser,{runId:tail.id,role:"assistant",text:answer,streaming:false}],
   attempts:[],providerTurns:[],...patch});
 let view=lgView(viewData(continuationRun),"test",null,now);
 assert.equal(view.status,"waiting");
 assert.equal(view.step,1);
 assert.equal(view.runId,continuationRun.id);
 assert.equal(view.model,"test");
 assert.equal(view.completedMs,2998000);
 assert.equal(view.question,"nuScenes 原图挂载是否有办法恢复？");
 assert.match(view.note,/其他工作继续中/);
 assert.equal(lgView(viewData(continuationRun),"test","abcdef1234567891",now),null);
 view=lgView(viewData({...continuationRun,completedAt:new Date(now-20000).toISOString()}),"test",null,now);
 assert.equal(view.status,"paused");
 assert.match(view.note,/未启动下一轮/);
 assert.equal(view.question,"nuScenes 原图挂载是否有办法恢复？");
 view=lgView(viewData({...continuationRun,status:"running",completedAt:null},
   {messages:[goalUser,contUser,{runId:continuationRun.id,role:"assistant",text:"working",streaming:true}]}),"test",null,now);
 assert.equal(view.status,"active");
 assert.equal(view.startedAt,continuationRun.startedAt);
 assert.equal(view.completedMs,600000);
 view=lgView(viewData({...continuationRun,status:"completed"},
   {messages:[goalUser,contUser,{runId:continuationRun.id,role:"assistant",text:"待确认：需要授权？\n[T3:BLOCKED]",streaming:false}]}),"test",null,now);
 assert.equal(view.status,"blocked");
 assert.equal(view.needsAnswer,true);
 assert.equal(view.question,"需要授权？");
 assert.equal(view.note,"待确认：需要授权？");
 view=lgView(viewData({...continuationRun,status:"completed"},
   {messages:[goalUser,contUser,{runId:continuationRun.id,role:"assistant",text:"[T3:DONE]",streaming:false}]}),"test",null,now);
 assert.equal(view.status,"complete");
 const secondUser=restartUser("mid-run","restart:root-run"),thirdUser=restartUser("tail-run","restart:mid-run");
 const secondRun={...continuationRun,id:"mid-run",ordinal:2,status:"cancelled",completedAt:new Date(now-10000).toISOString(),
   userMessageId:secondUser.id,restartContinuationOfRunId:rootRun.id};
 const thirdRun={...continuationRun,id:"tail-run",ordinal:3,status:"completed",userMessageId:thirdUser.id,
   restartContinuationOfRunId:secondRun.id};
 view=lgView({runs:[rootRun,secondRun,thirdRun],
   messages:[goalUser,secondUser,thirdUser,{runId:thirdRun.id,role:"assistant",text:"[T3:NEXT]",streaming:false}],
   attempts:[],providerTurns:[]},"test",null,now);
 assert.equal(view.status,"waiting");
 assert.equal(view.runId,thirdRun.id);
 const elapsed=r=>Date.parse(r.completedAt)-Date.parse(r.startedAt);
 assert.equal(view.completedMs,elapsed(rootRun)+elapsed(secondRun)+elapsed(thirdRun));
 console.log("PASS managed goal continues only without native Codex goals, pending requests or completion; restart continuations keep round state");
}
