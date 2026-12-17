const lgCodex=ri==='codex',lgSingle=_===null;
const [lgManaged,lgClear]=useLocalGoal(e.goalData,Gi?.instanceId,c,x,lgSingle&&m!=='draft'&&!(lgCodex&&S?.goal));
const lgNative=lgCodex&&!lgManaged;
const goalView=m==='draft'?null:lgNative?S?.goal??null:lgManaged;
const goalWorking=D==='running'||D==='connecting'||!!S?.runtime?.activeRunId||!!e.goalWorking;
const lgWait=goalView?.status==='waiting';
const lgCanStop=O&&(lgNative||goalView?.status==='active'&&(!S?.runtime?.activeRunId||goalView.runId===S.runtime.activeRunId));
const goalReason=!l?'当前连接为只读。':!lgSingle?'请先选择一个模型。':
 goalView&&lgNative&&re?.instanceId&&Gi?.instanceId!==re.instanceId?'请切回设置目标时的 Codex 账号。':
 lgWait?'等待系统确认下一轮。':
 Rt||I||L?.length?'请先处理对话中的待确认事项。':
 k||j||N||Ut||$c||qn?'请等待当前操作结束。':
 !te||li||F!=null||Di||E?'请先确认项目、模型和连接状态。':
 m==='draft'&&(!Du||Eu!==null)?'新目标只支持文字，请先处理输入框中的附件和引用。':'';
const goalSend=async(command,action,limit,managed,answer)=>{
 const ctx=we.current?.getSendContext();
 if(goalReason||!ctx?.providerAvailable||ctx.selectedProvider!==ri||ctx.multipleModelSelections!=null||
    ctx.selectedModelSelection?.instanceId!==Gi?.instanceId||ctx.selectedModelSelection?.model!==Gi?.model||!he(c,'orchestration:operate'))return false;
 if(goalWorking){
   if(action!=='pause'||!lgCanStop||goalView?.status!=='active')return false;
   return await Re();
 }
 const input=command;
 if(goalView&&managed===lgNative||!managed&&!lgCodex)return false;
 if(managed){
  if(action==='clear')return lgClear();
  if(!['create','replace','resume'].includes(action)||!lgRoundOptions().includes(limit))return false;
  const objective=action==='resume'?goalView?.objective:command.slice(6);
  if(!objective?.trim())return false;
  const body=action==='resume'&&answer?objective+lgAnswerSep+answer:objective;
  if(Array.from(body).length>4000)throw Error('目标和补充答复合计超过 4,000 字，请缩短答复。');
  command=lgFrame(body,lgId(),1,limit);
 }
 if(m!=='draft')return await e.onGoalCommand(command,'目标操作失败，请检查当前连接。');
 if(action!=='create'||rl||Uw.has(mn)||R_(mn)>0)return false;
 const before=Ce.current,body=before.trim();
 if(body&&body!=='/goal'&&body!=='/goal edit'&&body!==input&&'/goal '+body!==input)
    throw Error('输入框已有其他草稿，请先暂存或使用输入框内容。');
 Ce.current=command;Cr(s,command);
 try{
   if(kl())return true;
 }catch(err){
   if(Ce.current===command){Ce.current=before;Cr(s,before)}
   throw err;
 }
 if(Ce.current===command){Ce.current=before;Cr(s,before)}
 return false;
};
const goalPanel=lgSingle?Z.createElement(LocalGoalPanel,{key:JSON.stringify([c,x,g,Gi?.instanceId,Gi?.model]),managed:!lgNative,codex:lgCodex,model:Gi?.model,goal:goalView,control:localGoalRef,prompt:Sn,busy:goalWorking,reason:goalReason,canStop:lgCanStop,send:goalSend}):null;
let vp;return n[1194]!==rs||n[1195]!==Tu||n[1196]!==os||n[1197]!==ts||n[1198]!==lu?(vp=lu?(0,$.jsx)(`div`,{className:`h-8`,children:(0,$.jsx)(`div`,{ref:ts,className:`absolute bottom-2 inset-x-4 min-w-0`,children:(0,$.jsx)(`div`,{ref:rs,"data-chat-composer-resting-controls":`true`,"aria-hidden":!os||void 0,inert:!os||void 0,className:t(`relative flex w-max min-w-0 max-w-full items-center gap-1 text-muted-foreground/70 [&_button]:text-xs!`,!os&&`invisible`),children:Tu})})}):null,n[1194]=rs,n[1195]=Tu,n[1196]=os,n[1197]=ts,n[1198]=lu,n[1199]=vp):vp=n[1199],(0,$.jsxs)(`form`,{ref:Ba,onSubmit:kl,onKeyDown:xf,onFocusCapture:Sf,onBlurCapture:Cf,onDragEnterCapture:wf,onDragOverCapture:Tf,onDragLeaveCapture:Ef,onDropCapture:Df,className:`mx-auto w-full min-w-0 max-w-(--chat-content-max-width)`,"data-chat-composer-form":`true`,...Of,children:[Ff,If,goalPanel
