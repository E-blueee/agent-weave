// Exercise the packaged composer and send handler at their async barriers.
// No renderer window, microphone, profile, network or provider is involved.
const assert=require('node:assert/strict');
const vm=require('node:vm');
const source=require('node:fs').readFileSync(0,'utf8');
function part(start,end) {
  const a=source.indexOf(start),b=source.indexOf(end,a);
  assert(a!==-1&&b>a,start);
  return source.slice(a,b);
}
const handler=part('at=async(t,s,le,de,fe,tdrPin)=>',',t[23]=ke').slice(3);
const helpers=part('function tdrCheckAttachment(','function RxTools(');
const sender=new vm.Script(helpers+'\n('+handler+')');
const composer=new vm.Script(helpers+'\n('+part('Ol=(e,t,n,i)=>{',',kl=Y(Ol)').slice(3)+')');

async function send({initial=1,editing=false,change,shot=0,images=1,files=0,cancel=false,voice}={}){
  const sent=[],errors=[],sessions=new Map();
  const key=JSON.stringify(['here','thread']);
  const doc=(path,notes)=>({
    path,thread:{threadId:'thread',environmentId:'here'},generation:1,notes,busy:false,
    status(){return this},claim(){this.busy=true;return true},release(){this.busy=false},
    async prepare(){return {summary:'note '+path,snapshot:[path],img:shot?{size:shot}:null}},
    complete(snapshot){assert.equal(snapshot[0],path);this.notes=0},notice(msg){errors.push(msg)}
  });
  const a=doc('A',initial),b=doc('B',1);
  a.draft=editing;
  const open=current=>sessions.set(key,new Map(current?[[current.path,current]]:[]));
  open(a);
  let ready;
  const imports=new Promise(resolve=>{ready=resolve});
  const attachments=n=>Array.from({length:n},(_,i)=>({id:String(i)}));
  const draft={prompt:'edit',images:attachments(images),files:attachments(files),terminalContexts:[],
    previewAnnotations:[],reviewComments:[],threadContexts:[],environmentContexts:[],
    selectedModelSelection:{model:'model',instanceId:'provider'},selectedProvider:'provider',selectedModel:'model',
    providerAvailable:true,multipleModelSelections:null,shownPendingApprovalIds:[]};
  const api={getSendContext:()=>draft,validateProviderInput:()=>true,resetCursorState(){},
    hasPendingAttachments:()=>false,attachmentLimitFor:()=>({maxBytes:128})};
  const noop=()=>{},yes=()=>true,id=x=>x;
  // The minified variables below belong to the pinned upstream send closure.
  // Delay ry (attachment import) and record Be (dispatch) instead of sending.
  const scope={setTimeout,window:{t3DocReview:{sessions}},ry:()=>imports,
    n:'here',l:{id:'thread',environmentId:'here'},r:'k',i:{current:'k'},b:'idle',
    j:{current:draft.prompt},k:{current:api},Dt:{getState:()=>({getComposerDraft:()=>draft})},
    A:'target',L:{isEditing:false},Xr:()=>null,he:yes,e:{},Re:true,ue:()=>null,I:{current:new Set()},
    Qe:{current:false},je:null,tt:{current:[]},ml:id,Zx:id,Ce:()=>[],Fe:[],f:{id:'project'},
    gh:x=>({trimmedPrompt:x.prompt,sendableTerminalContexts:[],hasSendableContent:true}),
    Bm:x=>({...x,attachments:[...x.images,...x.files],messageText:x.prompt,draftText:x.prompt}),
    Y0:(x,y)=>x!==y,y:true,bh:()=>({}),h:1,g:true,S:'local',Nx:noop,re:null,Yi:noop,c5:id,
    Zo:()=>String(Math.random()),Xu:x=>x.text,q8:()=>[],O:[],Xx:()=>({fileBlockReason:null}),
    $e:{current:0},Yx:()=>({}),Vp:()=>false,u:'k',_e:noop,K:noop,J8:async x=>x.attachments,
    Zl:()=>[],Oe:noop,Rn:id,$n:id,we:{track:noop},Se:noop,Ee:(_,msg)=>{if(msg)errors.push(msg)},
    Je:noop,rf:noop,hc:noop,Ne:async()=>({_tag:'Success'}),x:null,is:null,
    ta:async fn=>({_tag:'Success',value:await fn()}),jp:id,pf:()=>[],M2:()=>false,De:noop,
    G:noop,ke:noop,G1:noop,xe:noop,DE:id,Be:async x=>{sent.push(x.input.message);return {_tag:'Success'}}};
  for(const flag of 'ae pe R z V H se B Ae ne d p te U _ E'.split(' '))scope[flag]=false;
  scope.Vt={add:({title})=>errors.push(title)};
  const dispatch=sender.runInNewContext(scope);
  let pending;
  if(voice){
    let finish;
    const route={...scope,S:scope.l,c:scope.n,x:scope.l.id,localGoalRef:{current:null},
      mn:'target',s:'target',nl:'provider-turn',vn:{current:true},hn:{current:'target'},
      $c:true,$t:null,Ce:scope.j,we:scope.k,el:cb=>{finish=cb},Dl:{},rl:false,qn:false,
      Uw:new Set(),R_:()=>0,ie:id,_s:false,Ua:{},Vw:({onSend})=>({didDispatch:onSend()}),
      At:noop,ja:noop,El:()=>false,Fe:()=>()=>{sent.push({detached:true})},
      Me:(...args)=>{voice.refresh?.(open,a,b);pending=dispatch(...args)}};
    const submit=composer.runInNewContext(route);
    route.Dl.current=(...args)=>submit(undefined,...args);
    submit(undefined,'auto','foreground');
    assert.equal(typeof finish,'function');
    assert.equal(pending,undefined);
    voice.wait?.(open,a,b);
    if(voice.detach)route.hn.current='other';
    // The speech service saves the transcript before its queued callback.
    scope.j.current=draft.prompt='transcribed';
    finish(draft.prompt);
  }else pending=dispatch();
  change?.(open,a,b);
  ready({status:cancel?'cancelled':'ready'});
  await pending;
  assert(!a.busy&&!b.busy);
  assert.equal(b.notes,1);
  if(!sent.length)assert.equal(scope.j.current,voice?'transcribed':'edit');
  return {sent,errors,left:a.notes};
}

(async()=>{
  for(const change of [(open,a,b)=>open(b),open=>open(null),(open,a)=>a.generation++,
                       (open,a)=>open({...a})]){
    for(const when of [{change},{voice:{wait:change}},{voice:{refresh:change}}]){
      const result=await send(when);
      assert.equal(result.sent.length,0);
      assert.equal(result.left,1);
      assert.match(result.errors[0],/文档或批注已变化/);
    }
  }
  const detached=await send({voice:{detach:true}});
  assert.equal(detached.sent.length,0);
  assert.equal(detached.left,1);
  assert.match(detached.errors[0],/文档或批注已变化/);
  assert.equal((await send({initial:0,voice:{detach:true}})).sent[0].detached,true);
  const noNotes=await send({initial:0,voice:{wait:(open,a,b)=>open(b)}});
  assert.equal(noNotes.sent[0].text,'transcribed');
  const dictation=await send({voice:{}});
  assert.equal(dictation.sent.length,1);
  assert.equal(dictation.sent[0].text,'transcribed\n\nnote A');
  assert.equal(dictation.left,0);
  console.log('PASS dictation preserves original review scope across transcription, refresh and detached sends');
  const cancelled=await send({cancel:true});
  assert.equal(cancelled.sent.length,0);
  assert.equal(cancelled.left,1);
  const plain=await send({initial:0,change:(open,a,b)=>open(b)});
  assert.equal(plain.sent[0].text,'edit');
  assert.equal((await send({initial:0,editing:true})).sent[0].text,'edit');
  for(const [opts,warning] of [[{shot:129},/截图超限/],[{shot:128,images:95,files:5},/附件已满/]]){
    const result=await send(opts);
    assert.equal(result.sent.length,0);
    assert.equal(result.left,1);
    assert.match(result.errors[0],warning);
  }
  const ok=await send({shot:128,images:94,files:5});
  assert.equal(ok.sent.length,1);
  assert.equal(ok.sent[0].text,'edit\n\nnote A');
  assert.equal(ok.sent[0].attachments.length,100);
  assert.equal(ok.left,0);
  console.log('PASS review batch bound before attachment imports, changes, cancellation, ordinary messages and screenshot limits');
})().catch(err=>{console.error(err);process.exitCode=1});
