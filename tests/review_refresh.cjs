// Drive the same renderer hook with deterministic effect, clock and acknowledgement ordering.
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const source=readFileSync(join(__dirname,'../common/ui/ThreadRouteView-30.js'),'utf8');
const code=source.slice(source.indexOf('const tdrUpdates='),source.indexOf('function RxTools('));
const events=[],timers=[];
let cleanup,now=1;
const hooks={useEffect(fn){cleanup?.();cleanup=fn()}};
const win=new EventTarget();
win.addEventListener('tdr-reload-preview',e=>events.push(e.detail));
const {tdrWatch:watch,tdrAccepted:accept}=new Function('Z','window','Date','setTimeout',
 code+'\nreturn {tdrWatch,tdrAccepted}')(hooks,win,{now:()=>now},fn=>timers.push(fn));
const flush=()=>{while(timers.length)timers.shift()()};
const thread={environmentId:'local',threadId:'topic'};
const key=JSON.stringify(['local','topic']);
const run=(userMessageId,status='completed',ordinal=1)=>({id:'run-'+userMessageId,userMessageId,status,ordinal});
const requested=(id,path='first.docx')=>accept({thread,path},id);
const refreshed=(...paths)=>assert.deepEqual(events.splice(0),paths.map(path=>({key,path})));

requested('one');
watch(thread,'running',[],[run('one','running')]);
flush();
for(const phase of ['disconnected','connecting','running'])watch(thread,phase,[],[run('one')]);
for(const status of ['preparing','queued','starting','running','waiting'])
 watch(thread,'ready',[],[run('one',status)]);
watch(thread,'ready',[],[run('another')]);
watch({...thread,environmentId:'remote'},'ready',[],[run('one')]);
watch({...thread,threadId:'other'},'ready',[],[run('one')]);
refreshed();
watch(thread,'ready',[],[run('one')]);
watch(thread,'ready',[],[run('one')]);
refreshed('first.docx');

// A short run can finish before dispatch resolves. Late receipts are still scoped.
watch(thread,'ready',[],[run('earlier'),run('last','completed',2)]);
requested('last','second.pdf');
requested('earlier');
flush();
refreshed('second.pdf');
for(const status of ['interrupted','failed','cancelled']){
 requested(status);
 watch(thread,'ready',[],[run(status,status)]);
 refreshed('first.docx');
}
requested('rolled');
watch(thread,'ready',[],[run('rolled','rolled_back')]);
watch(thread,'ready',[],[run('rolled')]);
requested('old');
now+=86400001;
watch(thread,'ready',[],[run('old')]);
flush();
refreshed();

// Three-argument callers must not count replies from a different user turn.
const user={role:'user',id:'legacy',runId:'run-L'};
const reply={role:'assistant',runId:'run-L',streaming:false};
requested(user.id);
watch(thread,'idle',[user,{...reply,streaming:true}]);
watch(thread,'idle',[user,{...reply,runId:'other'}]);
watch(thread,'disconnected',[user,reply]);
refreshed();
watch(thread,'ready',[user,reply]);
refreshed('first.docx');
requested('superseded');
watch(thread,'ready',[{role:'user',id:'superseded'},user,reply]);
cleanup();
flush();
refreshed();
console.log('PASS review refresh after reconnect, run identity, late receipts, expiry and thread isolation');
