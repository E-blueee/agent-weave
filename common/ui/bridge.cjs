// Child stdio never opens a port. Stop the service when Electron exits.
const tpMemory = (() => {
  const {spawn}=require('node:child_process');
  const path=require('node:path');
  const {app}=require('electron');
  let proc=null, waiting=[], quitting=false;
  function start(){
    if (quitting || proc) return;
    const p=proc=spawn(process.env.TP_PYTHON,['-B','-X','utf8',path.join(process.resourcesPath,'weave','services','worker.py')],{
      stdio:['pipe','pipe','ignore'],windowsHide:true
    });
    const stop=()=>{
      if(proc!==p)return;
      proc=null;
      for(const complete of waiting.splice(0))complete({error:'Service unavailable'});
      p.kill();
    };
    p.on('error',stop);p.on('close',stop);p.stdin.on('error',stop);
    let buffer='';
    p.stdout.setEncoding('utf8');
    p.stdout.on('data',part=>{
      if(p!==proc)return;
      buffer+=part;
      if(buffer.length>24000000)return stop();
      let i;
      while((i=buffer.indexOf('\n'))>=0){
        const raw=buffer.slice(0,i);
        buffer=buffer.slice(i+1);
        try{const parsed=JSON.parse(raw);waiting.shift()?.(parsed)}catch{return stop()}
      }
    });
  }
  app.whenReady().then(start);
  app.on('will-quit',()=>{quitting=true;proc?.stdin.end()});
  return (arg,ms)=>new Promise(resolve=>{
    if(!proc)start();
    if(!proc || waiting.length>=40)return resolve({error:'Service busy'});
    const timer=setTimeout(()=>resolve({error:'Service timeout'}),ms);
    waiting.push(x=>{clearTimeout(timer);resolve(x)});
    proc.stdin.write(JSON.stringify(arg)+'\n');
  });
})();
function localProjectMemoryCall(arg,ms){return tpMemory(arg,ms)}
